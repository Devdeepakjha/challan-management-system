const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
require('dotenv').config();

// Import security utilities
const {
  encrypt,
  decrypt,
  generateSecureToken,
  hashDeviceId,
  isWithinGeofence,
  generateSessionId,
  isTokenValid
} = require('./utils/security');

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

// Enhanced Database Schema
async function initDatabase() {
  try {
    // Enhanced Users table with device binding
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        role VARCHAR(50) NOT NULL CHECK(role IN ('student', 'faculty', 'admin')),
        student_id VARCHAR(50),
        device_id_hash VARCHAR(255),
        encrypted_device_id TEXT,
        device_bound_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Enhanced Courses table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS courses (
        id SERIAL PRIMARY KEY,
        code VARCHAR(50) UNIQUE NOT NULL,
        name VARCHAR(255) NOT NULL,
        faculty_id INTEGER NOT NULL REFERENCES users(id),
        semester VARCHAR(50),
        college_id INTEGER DEFAULT 1,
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

    // Enhanced Classes table with geofencing
    await pool.query(`
      CREATE TABLE IF NOT EXISTS classes (
        id SERIAL PRIMARY KEY,
        course_id INTEGER NOT NULL REFERENCES courses(id),
        date DATE NOT NULL,
        start_time TIME NOT NULL,
        end_time TIME NOT NULL,
        latitude DECIMAL(10, 8),
        longitude DECIMAL(11, 8),
        radius_meters INTEGER DEFAULT 50,
        location_name VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Attendance Sessions table for QR tokens
    await pool.query(`
      CREATE TABLE IF NOT EXISTS attendance_sessions (
        id SERIAL PRIMARY KEY,
        class_id INTEGER NOT NULL REFERENCES classes(id),
        session_id VARCHAR(255) UNIQUE NOT NULL,
        token_hash VARCHAR(255) NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_active BOOLEAN DEFAULT true
      )
    `);

    // Enhanced Attendance table with security features
    await pool.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        id SERIAL PRIMARY KEY,
        session_id INTEGER NOT NULL REFERENCES attendance_sessions(id),
        student_id INTEGER NOT NULL REFERENCES users(id),
        marked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        status VARCHAR(20) DEFAULT 'present',
        encrypted_location TEXT,
        device_id_hash VARCHAR(255),
        distance_from_class INTEGER,
        UNIQUE(session_id, student_id)
      )
    `);

    console.log('Advanced database schema initialized successfully');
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

// ENHANCED ROUTES

// Register with device ID capture
app.post('/api/auth/register', async (req, res) => {
  const { email, password, name, role, studentId, deviceId } = req.body;

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Hash and encrypt device ID if provided
    const deviceIdHash = deviceId ? hashDeviceId(deviceId) : null;
    const encryptedDeviceId = deviceId ? encrypt(deviceId) : null;
    
    const result = await pool.query(
      `INSERT INTO users (email, password, name, role, student_id, device_id_hash, encrypted_device_id, device_bound_at) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
       RETURNING id, email, name, role`,
      [email, hashedPassword, name, role, studentId, deviceIdHash, encryptedDeviceId, deviceId ? new Date() : null]
    );

    const user = result.rows[0];
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );
    
    res.json({ token, user });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({ error: 'Email already exists' });
    }
    res.status(500).json({ error: error.message });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { email, password, deviceId } = req.body;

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

    // Update device ID on first login if not set
    if (user.role === 'student' && deviceId && !user.device_id_hash) {
      const deviceIdHash = hashDeviceId(deviceId);
      const encryptedDeviceId = encrypt(deviceId);
      
      await pool.query(
        'UPDATE users SET device_id_hash = $1, encrypted_device_id = $2, device_bound_at = $3 WHERE id = $4',
        [deviceIdHash, encryptedDeviceId, new Date(), user.id]
      );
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
        role: user.role,
        deviceBound: !!user.device_id_hash
      } 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create class with geofencing
app.post('/api/classes', authenticateToken, async (req, res) => {
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Only faculty can create classes' });
  }

  const { courseId, date, startTime, endTime, latitude, longitude, radiusMeters, locationName } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO classes (course_id, date, start_time, end_time, latitude, longitude, radius_meters, location_name) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) 
       RETURNING *`,
      [courseId, date, startTime, endTime, latitude, longitude, radiusMeters || 50, locationName]
    );

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generate QR code with secure token (60-second expiry)
app.post('/api/classes/:classId/generate-qr', authenticateToken, async (req, res) => {
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Only faculty can generate QR codes' });
  }

  const { classId } = req.params;

  try {
    // Generate secure token with 60-second expiry
    const { token, expiresAt, hash } = generateSecureToken(60);
    const sessionId = generateSessionId();

    // Store session in database
    await pool.query(
      `INSERT INTO attendance_sessions (class_id, session_id, token_hash, expires_at) 
       VALUES ($1, $2, $3, $4)`,
      [classId, sessionId, hash, expiresAt]
    );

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
      expiresAt,
      secondsRemaining: 60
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
    const sessionResult = await pool.query(
      `SELECT * FROM attendance_sessions 
       WHERE session_id = $1 AND is_active = true`,
      [sessionId]
    );

    const session = sessionResult.rows[0];

    if (!session) {
      return res.status(400).json({ 
        error: 'Invalid session',
        code: 'INVALID_SESSION'
      });
    }

    // Check token expiry
    if (!isTokenValid(session.expires_at)) {
      return res.status(400).json({ 
        error: 'QR code has expired. Please scan the new QR code.',
        code: 'TOKEN_EXPIRED'
      });
    }

    // Verify token hash
    const crypto = require('crypto');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    if (tokenHash !== session.token_hash) {
      return res.status(400).json({ 
        error: 'Invalid QR code',
        code: 'INVALID_TOKEN'
      });
    }

    // 2. Check for duplicate attendance
    const duplicateCheck = await pool.query(
      'SELECT * FROM attendance WHERE session_id = $1 AND student_id = $2',
      [session.id, req.user.id]
    );

    if (duplicateCheck.rows.length > 0) {
      return res.status(400).json({ 
        error: 'Attendance already marked for this session',
        code: 'DUPLICATE_ATTENDANCE'
      });
    }

    // 3. Verify device ID
    const userResult = await pool.query(
      'SELECT device_id_hash FROM users WHERE id = $1',
      [req.user.id]
    );

    const user = userResult.rows[0];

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
      
      await pool.query(
        'UPDATE users SET device_id_hash = $1, encrypted_device_id = $2, device_bound_at = $3 WHERE id = $4',
        [deviceIdHash, encryptedDeviceId, new Date(), req.user.id]
      );
    }

    // 4. Verify geofence
    const classResult = await pool.query(
      'SELECT * FROM classes WHERE id = $1',
      [session.class_id]
    );

    const classData = classResult.rows[0];

    if (classData.latitude && classData.longitude) {
      const geoCheck = isWithinGeofence(
        latitude,
        longitude,
        classData.latitude,
        classData.longitude,
        classData.radius_meters
      );

      if (!geoCheck.isValid) {
        return res.status(403).json({ 
          error: `You are ${geoCheck.distance}m away from class. Must be within ${geoCheck.radius}m to mark attendance.`,
          code: 'OUTSIDE_GEOFENCE',
          distance: geoCheck.distance,
          maxRadius: geoCheck.radius
        });
      }
    }

    // 5. Mark attendance - all checks passed
    const encryptedLocation = encrypt(`${latitude},${longitude}`);
    const deviceIdHash = hashDeviceId(deviceId);
    const distance = classData.latitude ? 
      Math.round(require('./utils/security').calculateDistance(
        latitude, longitude, classData.latitude, classData.longitude
      )) : null;

    await pool.query(
      `INSERT INTO attendance (session_id, student_id, encrypted_location, device_id_hash, distance_from_class) 
       VALUES ($1, $2, $3, $4, $5)`,
      [session.id, req.user.id, encryptedLocation, deviceIdHash, distance]
    );

    // Deactivate session after successful attendance (optional: one-time use)
    // await pool.query('UPDATE attendance_sessions SET is_active = false WHERE id = $1', [session.id]);

    res.json({ 
      success: true,
      message: 'Attendance marked successfully',
      distance: distance ? `${distance}m from class` : null
    });
  } catch (error) {
    console.error('Attendance marking error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Analytics endpoint for students
app.get('/api/analytics/student/:studentId', authenticateToken, async (req, res) => {
  const { studentId } = req.params;

  // Verify access (students can only see their own data)
  if (req.user.role === 'student' && req.user.id !== parseInt(studentId)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    // Get overall attendance stats
    const statsResult = await pool.query(`
      SELECT 
        c.id as course_id,
        c.code,
        c.name as course_name,
        COUNT(DISTINCT cl.id) as total_classes,
        COUNT(DISTINCT a.id) as attended_classes,
        CASE 
          WHEN COUNT(DISTINCT cl.id) > 0 
          THEN ROUND(COUNT(DISTINCT a.id) * 100.0 / COUNT(DISTINCT cl.id), 2)
          ELSE 0
        END as attendance_percentage
      FROM enrollments e
      JOIN courses c ON e.course_id = c.id
      LEFT JOIN classes cl ON cl.course_id = c.id
      LEFT JOIN attendance_sessions ats ON ats.class_id = cl.id
      LEFT JOIN attendance a ON a.session_id = ats.id AND a.student_id = $1
      WHERE e.student_id = $1
      GROUP BY c.id, c.code, c.name
    `, [studentId]);

    // Get monthly attendance trend
    const trendResult = await pool.query(`
      SELECT 
        TO_CHAR(cl.date, 'Mon YYYY') as month,
        COUNT(DISTINCT cl.id) as total_classes,
        COUNT(DISTINCT a.id) as attended_classes
      FROM enrollments e
      JOIN courses c ON e.course_id = c.id
      JOIN classes cl ON cl.course_id = c.id
      LEFT JOIN attendance_sessions ats ON ats.class_id = cl.id
      LEFT JOIN attendance a ON a.session_id = ats.id AND a.student_id = $1
      WHERE e.student_id = $1 AND cl.date >= CURRENT_DATE - INTERVAL '6 months'
      GROUP BY TO_CHAR(cl.date, 'Mon YYYY'), DATE_PART('year', cl.date), DATE_PART('month', cl.date)
      ORDER BY DATE_PART('year', cl.date), DATE_PART('month', cl.date)
    `, [studentId]);

    // Get recent attendance records
    const recentResult = await pool.query(`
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
      WHERE a.student_id = $1
      ORDER BY cl.date DESC, cl.start_time DESC
      LIMIT 10
    `, [studentId]);

    res.json({
      overallStats: statsResult.rows,
      monthlyTrend: trendResult.rows,
      recentAttendance: recentResult.rows,
      summary: {
        totalCourses: statsResult.rows.length,
        averageAttendance: statsResult.rows.length > 0 
          ? Math.round(statsResult.rows.reduce((acc, curr) => acc + parseFloat(curr.attendance_percentage), 0) / statsResult.rows.length)
          : 0
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Analytics endpoint for teachers (class-wise)
app.get('/api/analytics/class/:classId', authenticateToken, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied' });
  }

  const { classId } = req.params;

  try {
    // Get class details
    const classResult = await pool.query(`
      SELECT cl.*, c.name as course_name, c.code as course_code
      FROM classes cl
      JOIN courses c ON cl.course_id = c.id
      WHERE cl.id = $1
    `, [classId]);

    // Get attendance list
    const attendanceResult = await pool.query(`
      SELECT 
        u.name as student_name,
        u.student_id,
        a.marked_at,
        a.distance_from_class,
        a.status
      FROM attendance_sessions ats
      JOIN attendance a ON a.session_id = ats.id
      JOIN users u ON a.student_id = u.id
      WHERE ats.class_id = $1
      ORDER BY u.name
    `, [classId]);

    // Get enrolled students who didn't attend
    const absentResult = await pool.query(`
      SELECT u.name as student_name, u.student_id
      FROM enrollments e
      JOIN users u ON e.student_id = u.id
      JOIN classes cl ON cl.course_id = e.course_id
      WHERE cl.id = $1 AND u.id NOT IN (
        SELECT student_id FROM attendance a
        JOIN attendance_sessions ats ON a.session_id = ats.id
        WHERE ats.class_id = $1
      )
      ORDER BY u.name
    `, [classId]);

    const totalEnrolled = attendanceResult.rows.length + absentResult.rows.length;
    const attendanceRate = totalEnrolled > 0 
      ? Math.round((attendanceResult.rows.length * 100) / totalEnrolled)
      : 0;

    res.json({
      classDetails: classResult.rows[0],
      attendanceList: attendanceResult.rows,
      absentList: absentResult.rows,
      statistics: {
        totalEnrolled,
        totalPresent: attendanceResult.rows.length,
        totalAbsent: absentResult.rows.length,
        attendanceRate
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Analytics endpoint for admin (college-wide)
app.get('/api/analytics/college/:collegeId', authenticateToken, async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  const { collegeId } = req.params;

  try {
    // Overall college statistics
    const overallStats = await pool.query(`
      SELECT 
        COUNT(DISTINCT u.id) FILTER (WHERE u.role = 'student') as total_students,
        COUNT(DISTINCT u.id) FILTER (WHERE u.role = 'faculty') as total_faculty,
        COUNT(DISTINCT c.id) as total_courses,
        COUNT(DISTINCT cl.id) as total_classes,
        COUNT(DISTINCT a.id) as total_attendance_records
      FROM users u
      CROSS JOIN courses c
      CROSS JOIN classes cl
      CROSS JOIN attendance a
      JOIN attendance_sessions ats ON a.session_id = ats.id
      WHERE c.college_id = $1
    `, [collegeId]);

    // Department-wise attendance
    const departmentStats = await pool.query(`
      SELECT 
        c.code as course_code,
        c.name as course_name,
        COUNT(DISTINCT cl.id) as total_classes,
        COUNT(DISTINCT a.id) as total_attendance,
        COUNT(DISTINCT e.student_id) as enrolled_students,
        CASE 
          WHEN COUNT(DISTINCT cl.id) * COUNT(DISTINCT e.student_id) > 0
          THEN ROUND(COUNT(DISTINCT a.id) * 100.0 / (COUNT(DISTINCT cl.id) * COUNT(DISTINCT e.student_id)), 2)
          ELSE 0
        END as attendance_rate
      FROM courses c
      LEFT JOIN classes cl ON cl.course_id = c.id
      LEFT JOIN enrollments e ON e.course_id = c.id
      LEFT JOIN attendance_sessions ats ON ats.class_id = cl.id
      LEFT JOIN attendance a ON a.session_id = ats.id
      WHERE c.college_id = $1
      GROUP BY c.id, c.code, c.name
      ORDER BY attendance_rate DESC
    `, [collegeId]);

    // Time-based patterns
    const timePatterns = await pool.query(`
      SELECT 
        EXTRACT(HOUR FROM cl.start_time) as hour,
        COUNT(DISTINCT a.id) as attendance_count,
        AVG(a.distance_from_class) as avg_distance
      FROM attendance a
      JOIN attendance_sessions ats ON a.session_id = ats.id
      JOIN classes cl ON ats.class_id = cl.id
      JOIN courses c ON cl.course_id = c.id
      WHERE c.college_id = $1
      GROUP BY EXTRACT(HOUR FROM cl.start_time)
      ORDER BY hour
    `, [collegeId]);

    res.json({
      overview: overallStats.rows[0],
      courseStatistics: departmentStats.rows,
      timePatterns: timePatterns.rows,
      summary: {
        totalCourses: departmentStats.rows.length,
        averageAttendanceRate: departmentStats.rows.length > 0
          ? Math.round(departmentStats.rows.reduce((acc, curr) => acc + parseFloat(curr.attendance_rate), 0) / departmentStats.rows.length)
          : 0
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get courses (existing endpoint)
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
    } else if (req.user.role === 'admin') {
      result = await pool.query(
        `SELECT c.*, u.name as faculty_name 
         FROM courses c 
         JOIN users u ON c.faculty_id = u.id`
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

// Create course (existing endpoint)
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

// Seed demo data with enhanced features
app.post('/api/seed', async (req, res) => {
  try {
    // Check if demo users already exist
    const checkResult = await pool.query(
      "SELECT COUNT(*) as count FROM users WHERE email IN ('faculty@college.edu', 'student1@college.edu', 'student2@college.edu', 'admin@college.edu')"
    );

    if (parseInt(checkResult.rows[0].count) > 0) {
      return res.json({ 
        message: 'Demo data already exists',
        credentials: {
          admin: { email: 'admin@college.edu', password: 'admin123' },
          faculty: { email: 'faculty@college.edu', password: 'faculty123' },
          student1: { email: 'student1@college.edu', password: 'student123' },
          student2: { email: 'student2@college.edu', password: 'student123' }
        }
      });
    }

    // Create demo users
    const adminPassword = await bcrypt.hash('admin123', 10);
    const facultyPassword = await bcrypt.hash('faculty123', 10);
    const studentPassword = await bcrypt.hash('student123', 10);

    // Add admin
    await pool.query(
      `INSERT INTO users (email, password, name, role) VALUES ($1, $2, $3, $4)`,
      ['admin@college.edu', adminPassword, 'Admin User', 'admin']
    );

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
      message: 'Demo data seeded successfully',
      credentials: {
        admin: { email: 'admin@college.edu', password: 'admin123' },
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
  console.log(`Advanced attendance server running on port ${PORT}`);
});
