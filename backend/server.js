const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

// Database setup
const db = new sqlite3.Database('./attendance.db');

// Create tables
db.serialize(() => {
  // Users table (students and faculty)
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'faculty')),
      student_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Courses table
  db.run(`
    CREATE TABLE IF NOT EXISTS courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      faculty_id INTEGER NOT NULL,
      semester TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (faculty_id) REFERENCES users(id)
    )
  `);

  // Course enrollments
  db.run(`
    CREATE TABLE IF NOT EXISTS enrollments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      course_id INTEGER NOT NULL,
      enrolled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES users(id),
      FOREIGN KEY (course_id) REFERENCES courses(id),
      UNIQUE(student_id, course_id)
    )
  `);

  // Classes/Sessions table
  db.run(`
    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      course_id INTEGER NOT NULL,
      date DATE NOT NULL,
      start_time TIME NOT NULL,
      end_time TIME NOT NULL,
      qr_code TEXT,
      qr_valid_until DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (course_id) REFERENCES courses(id)
    )
  `);

  // Attendance records
  db.run(`
    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      marked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'present' CHECK(status IN ('present', 'absent', 'late')),
      FOREIGN KEY (class_id) REFERENCES classes(id),
      FOREIGN KEY (student_id) REFERENCES users(id),
      UNIQUE(class_id, student_id)
    )
  `);
});

// Middleware for authentication
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// Routes

// Register
app.post('/api/auth/register', async (req, res) => {
  const { email, password, name, role, studentId } = req.body;

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    
    db.run(
      `INSERT INTO users (email, password, name, role, student_id) VALUES (?, ?, ?, ?, ?)`,
      [email, hashedPassword, name, role, studentId],
      function(err) {
        if (err) {
          if (err.message.includes('UNIQUE')) {
            return res.status(400).json({ error: 'Email already exists' });
          }
          return res.status(500).json({ error: err.message });
        }
        
        const token = jwt.sign(
          { id: this.lastID, email, role },
          process.env.JWT_SECRET,
          { expiresIn: '7d' }
        );
        
        res.json({ 
          token, 
          user: { id: this.lastID, email, name, role } 
        });
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  db.get(
    `SELECT * FROM users WHERE email = ?`,
    [email],
    async (err, user) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      
      if (!user) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const validPassword = await bcrypt.compare(password, user.password);
      
      if (!validPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const token = jwt.sign(
        { id: user.id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: '7d' }
      );

      res.json({ 
        token, 
        user: { 
          id: user.id, 
          email: user.email, 
          name: user.name, 
          role: user.role 
        } 
      });
    }
  );
});

// Get user profile
app.get('/api/user/profile', authenticateToken, (req, res) => {
  db.get(
    `SELECT id, email, name, role, student_id FROM users WHERE id = ?`,
    [req.user.id],
    (err, user) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(user);
    }
  );
});

// Create course (Faculty only)
app.post('/api/courses', authenticateToken, (req, res) => {
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Only faculty can create courses' });
  }

  const { code, name, semester } = req.body;

  db.run(
    `INSERT INTO courses (code, name, faculty_id, semester) VALUES (?, ?, ?, ?)`,
    [code, name, req.user.id, semester],
    function(err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json({ 
        id: this.lastID, 
        code, 
        name, 
        semester,
        faculty_id: req.user.id 
      });
    }
  );
});

// Get courses
app.get('/api/courses', authenticateToken, (req, res) => {
  let query;
  let params;

  if (req.user.role === 'faculty') {
    query = `
      SELECT c.*, u.name as faculty_name 
      FROM courses c 
      JOIN users u ON c.faculty_id = u.id 
      WHERE c.faculty_id = ?
    `;
    params = [req.user.id];
  } else {
    query = `
      SELECT c.*, u.name as faculty_name 
      FROM courses c 
      JOIN users u ON c.faculty_id = u.id 
      JOIN enrollments e ON c.id = e.course_id 
      WHERE e.student_id = ?
    `;
    params = [req.user.id];
  }

  db.all(query, params, (err, courses) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(courses);
  });
});

// Enroll in course (Student only)
app.post('/api/courses/:courseId/enroll', authenticateToken, (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can enroll' });
  }

  const { courseId } = req.params;

  db.run(
    `INSERT INTO enrollments (student_id, course_id) VALUES (?, ?)`,
    [req.user.id, courseId],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE')) {
          return res.status(400).json({ error: 'Already enrolled' });
        }
        return res.status(500).json({ error: err.message });
      }
      res.json({ message: 'Enrolled successfully' });
    }
  );
});

// Create class session with QR code (Faculty only)
app.post('/api/classes', authenticateToken, async (req, res) => {
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Only faculty can create classes' });
  }

  const { courseId, date, startTime, endTime } = req.body;
  
  // Generate unique QR code data
  const qrData = JSON.stringify({
    courseId,
    date,
    timestamp: Date.now(),
    random: Math.random().toString(36).substring(7)
  });

  try {
    const qrCodeDataUrl = await QRCode.toDataURL(qrData);
    
    // QR valid for 15 minutes from class start
    const validUntil = new Date(date + ' ' + startTime);
    validUntil.setMinutes(validUntil.getMinutes() + 15);

    db.run(
      `INSERT INTO classes (course_id, date, start_time, end_time, qr_code, qr_valid_until) 
       VALUES (?, ?, ?, ?, ?, ?)`,
      [courseId, date, startTime, endTime, qrData, validUntil.toISOString()],
      function(err) {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json({ 
          id: this.lastID,
          courseId,
          date,
          startTime,
          endTime,
          qrCode: qrCodeDataUrl,
          qrData
        });
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get class sessions
app.get('/api/courses/:courseId/classes', authenticateToken, (req, res) => {
  const { courseId } = req.params;

  db.all(
    `SELECT * FROM classes WHERE course_id = ? ORDER BY date DESC, start_time DESC`,
    [courseId],
    async (err, classes) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      // Generate QR codes for display
      const classesWithQR = await Promise.all(
        classes.map(async (cls) => {
          if (cls.qr_code) {
            try {
              const qrCodeDataUrl = await QRCode.toDataURL(cls.qr_code);
              return { ...cls, qrCodeImage: qrCodeDataUrl };
            } catch (e) {
              return cls;
            }
          }
          return cls;
        })
      );

      res.json(classesWithQR);
    }
  );
});

// Mark attendance (Student only)
app.post('/api/attendance/mark', authenticateToken, (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can mark attendance' });
  }

  const { qrData } = req.body;

  // Verify QR code and find the class
  db.get(
    `SELECT * FROM classes WHERE qr_code = ? AND datetime('now') <= datetime(qr_valid_until)`,
    [qrData],
    (err, classSession) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (!classSession) {
        return res.status(400).json({ error: 'Invalid or expired QR code' });
      }

      // Check if student is enrolled in the course
      db.get(
        `SELECT * FROM enrollments WHERE student_id = ? AND course_id = ?`,
        [req.user.id, classSession.course_id],
        (err, enrollment) => {
          if (err) {
            return res.status(500).json({ error: err.message });
          }

          if (!enrollment) {
            return res.status(403).json({ error: 'Not enrolled in this course' });
          }

          // Mark attendance
          db.run(
            `INSERT OR REPLACE INTO attendance (class_id, student_id, status) VALUES (?, ?, ?)`,
            [classSession.id, req.user.id, 'present'],
            function(err) {
              if (err) {
                return res.status(500).json({ error: err.message });
              }
              res.json({ message: 'Attendance marked successfully' });
            }
          );
        }
      );
    }
  );
});

// Get attendance records
app.get('/api/attendance/course/:courseId', authenticateToken, (req, res) => {
  const { courseId } = req.params;

  let query;
  let params;

  if (req.user.role === 'faculty') {
    query = `
      SELECT 
        a.*,
        u.name as student_name,
        u.student_id as student_id,
        c.date,
        c.start_time
      FROM attendance a
      JOIN users u ON a.student_id = u.id
      JOIN classes c ON a.class_id = c.id
      WHERE c.course_id = ?
      ORDER BY c.date DESC, u.name
    `;
    params = [courseId];
  } else {
    query = `
      SELECT 
        a.*,
        c.date,
        c.start_time
      FROM attendance a
      JOIN classes c ON a.class_id = c.id
      WHERE c.course_id = ? AND a.student_id = ?
      ORDER BY c.date DESC
    `;
    params = [courseId, req.user.id];
  }

  db.all(query, params, (err, records) => {
    if (err) {
      return res.status(500).json({ error: err.message });
    }
    res.json(records);
  });
});

// Get attendance analytics
app.get('/api/analytics/attendance/:courseId', authenticateToken, (req, res) => {
  const { courseId } = req.params;

  // Get total classes
  db.get(
    `SELECT COUNT(*) as total_classes FROM classes WHERE course_id = ?`,
    [courseId],
    (err, totalClasses) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      if (req.user.role === 'faculty') {
        // Faculty sees all students' attendance
        db.all(
          `
          SELECT 
            u.id,
            u.name,
            u.student_id,
            COUNT(a.id) as classes_attended,
            ROUND(COUNT(a.id) * 100.0 / ?, 2) as attendance_percentage
          FROM users u
          JOIN enrollments e ON u.id = e.student_id
          LEFT JOIN attendance a ON u.id = a.student_id
          LEFT JOIN classes c ON a.class_id = c.id AND c.course_id = ?
          WHERE e.course_id = ?
          GROUP BY u.id
          ORDER BY attendance_percentage DESC
          `,
          [totalClasses.total_classes, courseId, courseId],
          (err, studentStats) => {
            if (err) {
              return res.status(500).json({ error: err.message });
            }
            res.json({
              totalClasses: totalClasses.total_classes,
              studentStats
            });
          }
        );
      } else {
        // Student sees only their attendance
        db.get(
          `
          SELECT 
            COUNT(a.id) as classes_attended,
            ROUND(COUNT(a.id) * 100.0 / ?, 2) as attendance_percentage
          FROM classes c
          LEFT JOIN attendance a ON c.id = a.class_id AND a.student_id = ?
          WHERE c.course_id = ?
          `,
          [totalClasses.total_classes, req.user.id, courseId],
          (err, stats) => {
            if (err) {
              return res.status(500).json({ error: err.message });
            }
            res.json({
              totalClasses: totalClasses.total_classes,
              classesAttended: stats.classes_attended,
              attendancePercentage: stats.attendance_percentage
            });
          }
        );
      }
    }
  );
});

// Seed some demo data
app.post('/api/seed', async (req, res) => {
  try {
    // Create demo users
    const facultyPassword = await bcrypt.hash('faculty123', 10);
    const studentPassword = await bcrypt.hash('student123', 10);

    db.serialize(() => {
      // Add faculty
      db.run(
        `INSERT OR IGNORE INTO users (email, password, name, role) VALUES (?, ?, ?, ?)`,
        ['faculty@college.edu', facultyPassword, 'Dr. Smith', 'faculty']
      );

      // Add students
      db.run(
        `INSERT OR IGNORE INTO users (email, password, name, role, student_id) VALUES (?, ?, ?, ?, ?)`,
        ['student1@college.edu', studentPassword, 'John Doe', 'student', 'STU001']
      );
      
      db.run(
        `INSERT OR IGNORE INTO users (email, password, name, role, student_id) VALUES (?, ?, ?, ?, ?)`,
        ['student2@college.edu', studentPassword, 'Jane Smith', 'student', 'STU002']
      );

      res.json({ 
        message: 'Demo data seeded successfully',
        credentials: {
          faculty: { email: 'faculty@college.edu', password: 'faculty123' },
          student1: { email: 'student1@college.edu', password: 'student123' },
          student2: { email: 'student2@college.edu', password: 'student123' }
        }
      });
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
