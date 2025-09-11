const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// PostgreSQL connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/attendance',
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

// Create tables if they don't exist
async function initDatabase() {
  try {
    // Users table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL CHECK(role IN ('student', 'faculty')),
        student_id VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Courses table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS courses (
        id SERIAL PRIMARY KEY,
        code VARCHAR(50) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        faculty_id INTEGER NOT NULL REFERENCES users(id),
        semester VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Enrollments table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS enrollments (
        id SERIAL PRIMARY KEY,
        student_id INTEGER NOT NULL REFERENCES users(id),
        course_id INTEGER NOT NULL REFERENCES courses(id),
        enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(student_id, course_id)
      )
    `);

    // Classes table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS classes (
        id SERIAL PRIMARY KEY,
        course_id INTEGER NOT NULL REFERENCES courses(id),
        date DATE NOT NULL,
        start_time TIME NOT NULL,
        end_time TIME NOT NULL,
        qr_code TEXT,
        qr_valid_until TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Attendance table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        id SERIAL PRIMARY KEY,
        class_id INTEGER NOT NULL REFERENCES classes(id),
        student_id INTEGER NOT NULL REFERENCES users(id),
        marked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        status VARCHAR(20) DEFAULT 'present' CHECK(status IN ('present', 'absent', 'late')),
        UNIQUE(class_id, student_id)
      )
    `);

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Database initialization error:', error);
  }
}

// Initialize database on startup
initDatabase();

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
    
    const result = await pool.query(
      `INSERT INTO users (email, password, name, role, student_id) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING id, email, name, role`,
      [email, hashedPassword, name, role, studentId]
    );

    const user = result.rows[0];
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({ token, user });
  } catch (error) {
    if (error.code === '23505') { // Unique violation
      return res.status(400).json({ error: 'Email already exists' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;

  try {
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1',
      [email]
    );

    const user = result.rows[0];
    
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
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user profile
app.get('/api/user/profile', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, email, name, role, student_id FROM users WHERE id = $1',
      [req.user.id]
    );
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create course (Faculty only)
app.post('/api/courses', authenticateToken, async (req, res) => {
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Only faculty can create courses' });
  }

  const { code, name, semester } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO courses (code, name, faculty_id, semester) 
       VALUES ($1, $2, $3, $4) 
       RETURNING *`,
      [code, name, req.user.id, semester]
    );
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get courses
app.get('/api/courses', authenticateToken, async (req, res) => {
  try {
    let result;
    
    if (req.user.role === 'faculty') {
      result = await pool.query(
        `SELECT c.*, u.name as faculty_name 
         FROM courses c 
         JOIN users u ON c.faculty_id = u.id 
         WHERE c.faculty_id = $1`,
        [req.user.id]
      );
    } else {
      result = await pool.query(
        `SELECT c.*, u.name as faculty_name 
         FROM courses c 
         JOIN users u ON c.faculty_id = u.id 
         JOIN enrollments e ON c.id = e.course_id 
         WHERE e.student_id = $1`,
        [req.user.id]
      );
    }
    
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Enroll in course (Student only)
app.post('/api/courses/:courseId/enroll', authenticateToken, async (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can enroll' });
  }

  const { courseId } = req.params;

  try {
    await pool.query(
      'INSERT INTO enrollments (student_id, course_id) VALUES ($1, $2)',
      [req.user.id, courseId]
    );
    res.json({ message: 'Enrolled successfully' });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Already enrolled' });
    }
    res.status(500).json({ error: error.message });
  }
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

    const result = await pool.query(
      `INSERT INTO classes (course_id, date, start_time, end_time, qr_code, qr_valid_until) 
       VALUES ($1, $2, $3, $4, $5, $6) 
       RETURNING *`,
      [courseId, date, startTime, endTime, qrData, validUntil]
    );

    res.json({ 
      ...result.rows[0],
      qrCode: qrCodeDataUrl,
      qrData
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get class sessions
app.get('/api/courses/:courseId/classes', authenticateToken, async (req, res) => {
  const { courseId } = req.params;

  try {
    const result = await pool.query(
      'SELECT * FROM classes WHERE course_id = $1 ORDER BY date DESC, start_time DESC',
      [courseId]
    );

    // Generate QR codes for display
    const classesWithQR = await Promise.all(
      result.rows.map(async (cls) => {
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
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark attendance (Student only)
app.post('/api/attendance/mark', authenticateToken, async (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can mark attendance' });
  }

  const { qrData } = req.body;

  try {
    // Verify QR code and find the class
    const classResult = await pool.query(
      `SELECT * FROM classes 
       WHERE qr_code = $1 AND NOW() <= qr_valid_until`,
      [qrData]
    );

    const classSession = classResult.rows[0];

    if (!classSession) {
      return res.status(400).json({ error: 'Invalid or expired QR code' });
    }

    // Check if student is enrolled
    const enrollmentResult = await pool.query(
      'SELECT * FROM enrollments WHERE student_id = $1 AND course_id = $2',
      [req.user.id, classSession.course_id]
    );

    if (enrollmentResult.rows.length === 0) {
      return res.status(403).json({ error: 'Not enrolled in this course' });
    }

    // Mark attendance
    await pool.query(
      `INSERT INTO attendance (class_id, student_id, status) 
       VALUES ($1, $2, $3) 
       ON CONFLICT (class_id, student_id) 
       DO UPDATE SET status = $3, marked_at = CURRENT_TIMESTAMP`,
      [classSession.id, req.user.id, 'present']
    );

    res.json({ message: 'Attendance marked successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get attendance records
app.get('/api/attendance/course/:courseId', authenticateToken, async (req, res) => {
  const { courseId } = req.params;

  try {
    let result;

    if (req.user.role === 'faculty') {
      result = await pool.query(
        `SELECT 
          a.*,
          u.name as student_name,
          u.student_id,
          c.date,
          c.start_time
        FROM attendance a
        JOIN users u ON a.student_id = u.id
        JOIN classes c ON a.class_id = c.id
        WHERE c.course_id = $1
        ORDER BY c.date DESC, u.name`,
        [courseId]
      );
    } else {
      result = await pool.query(
        `SELECT 
          a.*,
          c.date,
          c.start_time
        FROM attendance a
        JOIN classes c ON a.class_id = c.id
        WHERE c.course_id = $1 AND a.student_id = $2
        ORDER BY c.date DESC`,
        [courseId, req.user.id]
      );
    }

    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get attendance analytics
app.get('/api/analytics/attendance/:courseId', authenticateToken, async (req, res) => {
  const { courseId } = req.params;

  try {
    // Get total classes
    const totalClassesResult = await pool.query(
      'SELECT COUNT(*) as total_classes FROM classes WHERE course_id = $1',
      [courseId]
    );
    const totalClasses = parseInt(totalClassesResult.rows[0].total_classes);

    if (req.user.role === 'faculty') {
      // Faculty sees all students' attendance
      const result = await pool.query(
        `SELECT 
          u.id,
          u.name,
          u.student_id,
          COUNT(a.id) as classes_attended,
          ROUND(COUNT(a.id) * 100.0 / NULLIF($2, 0), 2) as attendance_percentage
        FROM users u
        JOIN enrollments e ON u.id = e.student_id
        LEFT JOIN attendance a ON u.id = a.student_id
        LEFT JOIN classes c ON a.class_id = c.id AND c.course_id = $1
        WHERE e.course_id = $1
        GROUP BY u.id, u.name, u.student_id
        ORDER BY attendance_percentage DESC`,
        [courseId, totalClasses]
      );

      res.json({
        totalClasses,
        studentStats: result.rows
      });
    } else {
      // Student sees only their attendance
      const result = await pool.query(
        `SELECT 
          COUNT(a.id) as classes_attended,
          ROUND(COUNT(a.id) * 100.0 / NULLIF($2, 0), 2) as attendance_percentage
        FROM classes c
        LEFT JOIN attendance a ON c.id = a.class_id AND a.student_id = $3
        WHERE c.course_id = $1`,
        [courseId, totalClasses, req.user.id]
      );

      res.json({
        totalClasses,
        classesAttended: parseInt(result.rows[0].classes_attended),
        attendancePercentage: parseFloat(result.rows[0].attendance_percentage) || 0
      });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Seed demo data - ONE TIME ONLY
app.post('/api/seed', async (req, res) => {
  try {
    // Check if demo users already exist
    const checkResult = await pool.query(
      "SELECT COUNT(*) as count FROM users WHERE email IN ('faculty@college.edu', 'student1@college.edu', 'student2@college.edu')"
    );

    if (parseInt(checkResult.rows[0].count) > 0) {
      return res.json({ 
        message: 'Demo data already exists',
        credentials: {
          faculty: { email: 'faculty@college.edu', password: 'faculty123' },
          student1: { email: 'student1@college.edu', password: 'student123' },
          student2: { email: 'student2@college.edu', password: 'student123' }
        }
      });
    }

    // Create demo users
    const facultyPassword = await bcrypt.hash('faculty123', 10);
    const studentPassword = await bcrypt.hash('student123', 10);

    // Add faculty
    await pool.query(
      `INSERT INTO users (email, password, name, role) VALUES ($1, $2, $3, $4)`,
      ['faculty@college.edu', facultyPassword, 'Dr. Smith', 'faculty']
    );

    // Add students
    await pool.query(
      `INSERT INTO users (email, password, name, role, student_id) VALUES ($1, $2, $3, $4, $5)`,
      ['student1@college.edu', studentPassword, 'John Doe', 'student', 'STU001']
    );
    
    await pool.query(
      `INSERT INTO users (email, password, name, role, student_id) VALUES ($1, $2, $3, $4, $5)`,
      ['student2@college.edu', studentPassword, 'Jane Smith', 'student', 'STU002']
    );

    res.json({ 
      message: 'Demo data seeded successfully - PERMANENT',
      credentials: {
        faculty: { email: 'faculty@college.edu', password: 'faculty123' },
        student1: { email: 'student1@college.edu', password: 'student123' },
        student2: { email: 'student2@college.edu', password: 'student123' }
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
