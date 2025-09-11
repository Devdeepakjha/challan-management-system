const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const QRCode = require('qrcode');
const crypto = require('crypto');
const path = require('path');

const app = express();
const PORT = 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-in-production';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6'; // 32 chars
const DEVICE_SALT = process.env.DEVICE_SALT || 'device-salt-change-in-production';

// Initialize SQLite database
const db = new Database('attendance.db');

// Middleware
app.use(cors());
app.use(express.json());

// ============= SECURITY UTILITIES =============

// Encryption functions
function encrypt(text) {
  const algorithm = 'aes-256-cbc';
  const key = Buffer.from(ENCRYPTION_KEY, 'utf8');
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

function decrypt(text) {
  const algorithm = 'aes-256-cbc';
  const key = Buffer.from(ENCRYPTION_KEY, 'utf8');
  const textParts = text.split(':');
  const iv = Buffer.from(textParts.shift(), 'hex');
  const encryptedText = Buffer.from(textParts.join(':'), 'hex');
  const decipher = crypto.createDecipheriv(algorithm, key, iv);
  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

// Device ID hashing
function hashDeviceId(deviceId) {
  return crypto.createHash('sha256').update(deviceId + DEVICE_SALT).digest('hex');
}

// Token generation with custom expiry
function generateSecureToken(expirySeconds = 60) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + expirySeconds * 1000);
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  return { token, expiresAt, hash };
}

// Calculate distance between two points (Haversine formula)
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) *
    Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

// Session ID generation
function generateSessionId() {
  return 'sess_' + crypto.randomBytes(16).toString('hex');
}

// Token validation
function isTokenValid(expiresAt) {
  return new Date() < new Date(expiresAt);
}

// ============= DATABASE SETUP =============

// Enhanced database schema with security features
db.exec(`
  -- Users table with device binding
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    student_id TEXT,
    role TEXT DEFAULT 'student',
    device_id_hash TEXT,
    encrypted_device_id TEXT,
    device_bound_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  -- Courses table
  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    faculty_id INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (faculty_id) REFERENCES users(id)
  );

  -- Classes table with geofencing
  CREATE TABLE IF NOT EXISTS classes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    latitude REAL,
    longitude REAL,
    radius_meters REAL DEFAULT 50,
    location_name TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id)
  );

  -- Attendance sessions for QR token management
  CREATE TABLE IF NOT EXISTS attendance_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    class_id INTEGER NOT NULL,
    session_id TEXT UNIQUE NOT NULL,
    token_hash TEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    expiry_seconds INTEGER NOT NULL,
    is_active BOOLEAN DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id)
  );

  -- Attendance records with security tracking
  CREATE TABLE IF NOT EXISTS attendance (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    marked_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    encrypted_location TEXT,
    distance_from_class REAL,
    device_id_hash TEXT,
    status TEXT DEFAULT 'present',
    FOREIGN KEY (session_id) REFERENCES attendance_sessions(id),
    FOREIGN KEY (student_id) REFERENCES users(id),
    UNIQUE(session_id, student_id)
  );

  -- Enrollments table
  CREATE TABLE IF NOT EXISTS enrollments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    course_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    enrolled_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (course_id) REFERENCES courses(id),
    FOREIGN KEY (student_id) REFERENCES users(id),
    UNIQUE(course_id, student_id)
  );
`);

// ============= SEED DATA =============

function seedData() {
  try {
    // Check if data already exists
    const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
    if (userCount.count > 0) {
      console.log('Database already seeded');
      return;
    }

    // Create demo users
    const hashedPassword = bcrypt.hashSync('password123', 10);
    
    // Admin
    db.prepare(`
      INSERT INTO users (email, password, name, role) 
      VALUES (?, ?, ?, ?)
    `).run('admin@college.edu', hashedPassword, 'Admin User', 'admin');

    // Faculty
    const faculty = db.prepare(`
      INSERT INTO users (email, password, name, role) 
      VALUES (?, ?, ?, ?)
    `).run('faculty@college.edu', hashedPassword, 'Dr. John Smith', 'faculty');

    // Students
    const students = [];
    for (let i = 1; i <= 5; i++) {
      const student = db.prepare(`
        INSERT INTO users (email, password, name, student_id, role) 
        VALUES (?, ?, ?, ?, ?)
      `).run(
        `student${i}@college.edu`,
        hashedPassword,
        `Student ${i}`,
        `STU00${i}`,
        'student'
      );
      students.push(student.lastInsertRowid);
    }

    // Create courses
    const courses = [
      { code: 'CS101', name: 'Introduction to Computer Science' },
      { code: 'MATH201', name: 'Calculus II' },
      { code: 'PHY101', name: 'Physics I' }
    ];

    const courseIds = [];
    for (const course of courses) {
      const result = db.prepare(`
        INSERT INTO courses (code, name, faculty_id) 
        VALUES (?, ?, ?)
      `).run(course.code, course.name, faculty.lastInsertRowid);
      courseIds.push(result.lastInsertRowid);

      // Enroll all students in each course
      for (const studentId of students) {
        db.prepare(`
          INSERT INTO enrollments (course_id, student_id) 
          VALUES (?, ?)
        `).run(result.lastInsertRowid, studentId);
      }
    }

    // Create sample classes with locations
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const classDate = new Date(today);
      classDate.setDate(today.getDate() - i);
      
      for (const courseId of courseIds) {
        db.prepare(`
          INSERT INTO classes (course_id, date, start_time, end_time, latitude, longitude, radius_meters, location_name)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          courseId,
          classDate.toISOString().split('T')[0],
          '09:00',
          '10:30',
          28.6139 + (Math.random() - 0.5) * 0.01, // Random location near Delhi
          77.2090 + (Math.random() - 0.5) * 0.01,
          50,
          `Room ${100 + courseId}`
        );
      }
    }

    console.log('Database seeded successfully');
  } catch (error) {
    console.error('Error seeding database:', error);
  }
}

// Run seed
seedData();

// ============= MIDDLEWARE =============

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
}

// ============= API ENDPOINTS =============

// Login endpoint
app.post('/api/login', async (req, res) => {
  const { email, password, deviceId } = req.body;

  try {
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update device ID on first login if not set (for students)
    if (user.role === 'student' && deviceId && !user.device_id_hash) {
      const deviceIdHash = hashDeviceId(deviceId);
      const encryptedDeviceId = encrypt(deviceId);
      
      db.prepare(`
        UPDATE users 
        SET device_id_hash = ?, encrypted_device_id = ?, device_bound_at = ? 
        WHERE id = ?
      `).run(deviceIdHash, encryptedDeviceId, new Date().toISOString(), user.id);
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({ 
      token, 
      user: { 
        id: user.id, 
        email: user.email, 
        name: user.name, 
        role: user.role,
        studentId: user.student_id,
        deviceBound: !!user.device_id_hash
      } 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generate QR code with CUSTOMIZABLE EXPIRY
app.post('/api/classes/:classId/generate-qr', authenticateToken, async (req, res) => {
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Only faculty can generate QR codes' });
  }

  const { classId } = req.params;
  const { expirySeconds = 60 } = req.body; // Faculty can set custom expiry!
  
  // Validate expiry time (minimum 30 seconds, maximum 5 minutes)
  const validatedExpiry = Math.min(Math.max(expirySeconds, 30), 300);

  try {
    // Check if class exists and belongs to faculty
    const classInfo = db.prepare(`
      SELECT c.*, co.faculty_id 
      FROM classes c 
      JOIN courses co ON c.course_id = co.id 
      WHERE c.id = ? AND co.faculty_id = ?
    `).get(classId, req.user.id);

    if (!classInfo) {
      return res.status(403).json({ error: 'Class not found or unauthorized' });
    }

    // Deactivate previous sessions for this class
    db.prepare('UPDATE attendance_sessions SET is_active = 0 WHERE class_id = ?').run(classId);

    // Generate secure token with custom expiry
    const { token, expiresAt, hash } = generateSecureToken(validatedExpiry);
    const sessionId = generateSessionId();

    // Store session in database
    db.prepare(`
      INSERT INTO attendance_sessions (class_id, session_id, token_hash, expires_at, expiry_seconds) 
      VALUES (?, ?, ?, ?, ?)
    `).run(classId, sessionId, hash, expiresAt.toISOString(), validatedExpiry);

    // Create QR data with token
    const qrData = JSON.stringify({
      sessionId,
      token,
      classId,
      expiresAt
    });

    const qrCodeDataUrl = await QRCode.toDataURL(qrData);

    res.json({
      qrCode: qrCodeDataUrl,
      sessionId,
      expiresAt: expiresAt.toISOString(),
      expirySeconds: validatedExpiry,
      message: `QR code will expire in ${validatedExpiry} seconds`
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Mark attendance with triple verification
app.post('/api/attendance/mark-secure', authenticateToken, async (req, res) => {
  if (req.user.role !== 'student') {
    return res.status(403).json({ error: 'Only students can mark attendance' });
  }

  const { sessionId, token, latitude, longitude, deviceId } = req.body;

  try {
    // 1. Verify session and token
    const session = db.prepare(`
      SELECT * FROM attendance_sessions 
      WHERE session_id = ? AND is_active = 1
    `).get(sessionId);

    if (!session) {
      return res.status(400).json({ 
        error: 'Invalid or inactive session',
        code: 'INVALID_SESSION'
      });
    }

    // Check token expiry
    if (!isTokenValid(session.expires_at)) {
      return res.status(400).json({ 
        error: `QR code has expired. It was valid for ${session.expiry_seconds} seconds.`,
        code: 'TOKEN_EXPIRED'
      });
    }

    // Verify token hash
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    if (tokenHash !== session.token_hash) {
      return res.status(400).json({ 
        error: 'Invalid QR code',
        code: 'INVALID_TOKEN'
      });
    }

    // 2. Check for duplicate attendance
    const duplicateCheck = db.prepare(`
      SELECT * FROM attendance 
      WHERE session_id = ? AND student_id = ?
    `).get(session.id, req.user.id);

    if (duplicateCheck) {
      return res.status(400).json({ 
        error: 'Attendance already marked for this session',
        code: 'DUPLICATE_ATTENDANCE'
      });
    }

    // 3. Verify device ID
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

    if (user.device_id_hash) {
      const currentDeviceHash = hashDeviceId(deviceId);
      if (currentDeviceHash !== user.device_id_hash) {
        return res.status(403).json({ 
          error: 'This device is not registered for attendance. Please use your registered device.',
          code: 'DEVICE_MISMATCH'
        });
      }
    } else {
      // First time - bind device
      const deviceIdHash = hashDeviceId(deviceId);
      const encryptedDeviceId = encrypt(deviceId);
      
      db.prepare(`
        UPDATE users 
        SET device_id_hash = ?, encrypted_device_id = ?, device_bound_at = ? 
        WHERE id = ?
      `).run(deviceIdHash, encryptedDeviceId, new Date().toISOString(), req.user.id);
    }

    // 4. Verify geofence
    const classInfo = db.prepare('SELECT * FROM classes WHERE id = ?').get(session.class_id);
    
    let distance = null;
    if (classInfo.latitude && classInfo.longitude && latitude && longitude) {
      distance = calculateDistance(
        classInfo.latitude, 
        classInfo.longitude, 
        latitude, 
        longitude
      );

      if (distance > (classInfo.radius_meters || 50)) {
        return res.status(403).json({ 
          error: `You are ${Math.round(distance)}m away from class. Maximum allowed distance is ${classInfo.radius_meters || 50}m.`,
          code: 'OUTSIDE_GEOFENCE',
          distance: Math.round(distance),
          maxDistance: classInfo.radius_meters || 50
        });
      }
    }

    // 5. Mark attendance
    const encryptedLocation = encrypt(`${latitude},${longitude}`);
    
    db.prepare(`
      INSERT INTO attendance (session_id, student_id, encrypted_location, distance_from_class, device_id_hash, status)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      session.id,
      req.user.id,
      encryptedLocation,
      distance,
      hashDeviceId(deviceId),
      'present'
    );

    res.json({ 
      success: true,
      message: 'Attendance marked successfully',
      distance: distance ? Math.round(distance) : null,
      markedAt: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get student analytics
app.get('/api/analytics/student/:studentId', authenticateToken, (req, res) => {
  const { studentId } = req.params;

  // Verify access (student can see own, admin can see all)
  if (req.user.role === 'student' && req.user.id !== parseInt(studentId)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    // Overall stats by course
    const courseStats = db.prepare(`
      SELECT 
        c.code,
        c.name,
        COUNT(DISTINCT cl.id) as total_classes,
        COUNT(DISTINCT a.id) as attended_classes,
        ROUND(CAST(COUNT(DISTINCT a.id) AS FLOAT) * 100 / NULLIF(COUNT(DISTINCT cl.id), 0), 2) as attendance_percentage
      FROM enrollments e
      JOIN courses c ON e.course_id = c.id
      LEFT JOIN classes cl ON cl.course_id = c.id
      LEFT JOIN attendance_sessions ats ON ats.class_id = cl.id
      LEFT JOIN attendance a ON a.session_id = ats.id AND a.student_id = ?
      WHERE e.student_id = ?
      GROUP BY c.id, c.code, c.name
    `).all(studentId, studentId);

    // Monthly trend
    const monthlyTrend = db.prepare(`
      SELECT 
        strftime('%Y-%m', cl.date) as month,
        COUNT(DISTINCT cl.id) as total_classes,
        COUNT(DISTINCT a.id) as attended_classes
      FROM enrollments e
      JOIN courses c ON e.course_id = c.id
      JOIN classes cl ON cl.course_id = c.id
      LEFT JOIN attendance_sessions ats ON ats.class_id = cl.id
      LEFT JOIN attendance a ON a.session_id = ats.id AND a.student_id = ?
      WHERE e.student_id = ? 
        AND cl.date >= date('now', '-6 months')
      GROUP BY strftime('%Y-%m', cl.date)
      ORDER BY month
    `).all(studentId, studentId);

    // Recent attendance
    const recentAttendance = db.prepare(`
      SELECT 
        c.name as course_name,
        cl.date,
        cl.start_time,
        a.marked_at,
        a.distance_from_class
      FROM attendance a
      JOIN attendance_sessions ats ON a.session_id = ats.id
      JOIN classes cl ON ats.class_id = cl.id
      JOIN courses c ON cl.course_id = c.id
      WHERE a.student_id = ?
      ORDER BY cl.date DESC, cl.start_time DESC
      LIMIT 10
    `).all(studentId);

    res.json({
      courseStats,
      monthlyTrend,
      recentAttendance,
      summary: {
        totalCourses: courseStats.length,
        averageAttendance: courseStats.length > 0 
          ? Math.round(courseStats.reduce((acc, curr) => acc + (curr.attendance_percentage || 0), 0) / courseStats.length)
          : 0
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get class attendance details
app.get('/api/analytics/class/:classId', authenticateToken, (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  const { classId } = req.params;

  try {
    // Get class details
    const classInfo = db.prepare(`
      SELECT cl.*, c.name as course_name, c.code as course_code
      FROM classes cl
      JOIN courses c ON cl.course_id = c.id
      WHERE cl.id = ?
    `).get(classId);

    // Get attendance list
    const attendanceList = db.prepare(`
      SELECT 
        u.name as student_name,
        u.student_id,
        a.marked_at,
        a.distance_from_class,
        a.status
      FROM attendance_sessions ats
      JOIN attendance a ON a.session_id = ats.id
      JOIN users u ON a.student_id = u.id
      WHERE ats.class_id = ?
      ORDER BY u.name
    `).all(classId);

    // Get absent students
    const absentList = db.prepare(`
      SELECT u.name as student_name, u.student_id
      FROM enrollments e
      JOIN users u ON e.student_id = u.id
      JOIN classes cl ON cl.course_id = e.course_id
      WHERE cl.id = ? AND u.id NOT IN (
        SELECT student_id FROM attendance a
        JOIN attendance_sessions ats ON a.session_id = ats.id
        WHERE ats.class_id = ?
      )
      ORDER BY u.name
    `).all(classId, classId);

    const totalEnrolled = attendanceList.length + absentList.length;
    const attendanceRate = totalEnrolled > 0 
      ? Math.round((attendanceList.length * 100) / totalEnrolled)
      : 0;

    res.json({
      classDetails: classInfo,
      attendanceList,
      absentList,
      statistics: {
        totalEnrolled,
        totalPresent: attendanceList.length,
        totalAbsent: absentList.length,
        attendanceRate
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get courses
app.get('/api/courses', authenticateToken, (req, res) => {
  try {
    let courses;
    
    if (req.user.role === 'student') {
      courses = db.prepare(`
        SELECT c.* FROM courses c
        JOIN enrollments e ON c.id = e.course_id
        WHERE e.student_id = ?
      `).all(req.user.id);
    } else if (req.user.role === 'faculty') {
      courses = db.prepare('SELECT * FROM courses WHERE faculty_id = ?').all(req.user.id);
    } else {
      courses = db.prepare('SELECT * FROM courses').all();
    }

    res.json(courses);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get classes for a course
app.get('/api/courses/:courseId/classes', authenticateToken, (req, res) => {
  const { courseId } = req.params;
  
  try {
    const classes = db.prepare(`
      SELECT * FROM classes 
      WHERE course_id = ? 
      ORDER BY date DESC, start_time DESC
    `).all(courseId);

    res.json(classes);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create class with location
app.post('/api/classes', authenticateToken, (req, res) => {
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Only faculty can create classes' });
  }

  const { courseId, date, startTime, endTime, latitude, longitude, radiusMeters, locationName } = req.body;

  try {
    const result = db.prepare(`
      INSERT INTO classes (course_id, date, start_time, end_time, latitude, longitude, radius_meters, location_name) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(courseId, date, startTime, endTime, latitude, longitude, radiusMeters || 50, locationName);

    const newClass = db.prepare('SELECT * FROM classes WHERE id = ?').get(result.lastInsertRowid);
    res.json(newClass);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    server: 'Enhanced SQLite Server',
    features: [
      'Customizable QR expiry (30s - 5min)',
      'Device binding',
      'Geofencing',
      'Triple verification',
      'Analytics'
    ]
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`
🚀 Enhanced Attendance Server running on port ${PORT}
✅ SQLite database initialized
✅ Security features enabled
✅ Customizable QR expiry (30 seconds to 5 minutes)
✅ Device binding active
✅ Geofencing active
✅ Analytics endpoints ready

Demo credentials:
- Admin: admin@college.edu / password123
- Faculty: faculty@college.edu / password123
- Student: student1@college.edu / password123
  `);
});
