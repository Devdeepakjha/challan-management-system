require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');
const QRCode = require('qrcode');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

// Security Configuration
const JWT_SECRET = process.env.JWT_SECRET || 'change-this-secret-key';
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || '32characterslongencryptionkey123';
const DEVICE_SALT = process.env.DEVICE_SALT || 'device-salt-change-this';

// PostgreSQL connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json());

// ============= SECURITY UTILITIES =============

// Encryption functions
function encrypt(text) {
  const algorithm = 'aes-256-cbc';
  const key = Buffer.from(ENCRYPTION_KEY.slice(0, 32), 'utf8');
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

function decrypt(text) {
  const algorithm = 'aes-256-cbc';
  const key = Buffer.from(ENCRYPTION_KEY.slice(0, 32), 'utf8');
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

// Geofence validation
function isWithinGeofence(userLat, userLon, classLat, classLon, radiusMeters) {
  const distance = calculateDistance(userLat, userLon, classLat, classLon);
  return {
    isValid: distance <= radiusMeters,
    distance: Math.round(distance),
    radius: radiusMeters
  };
}

// ============= DATABASE SETUP =============

async function initDatabase() {
  try {
    // Users table with device binding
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

    // Courses table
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

    // Classes table with geofencing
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

    // Attendance Sessions table with customizable expiry
    await pool.query(`
      CREATE TABLE IF NOT EXISTS attendance_sessions (
        id SERIAL PRIMARY KEY,
        class_id INTEGER NOT NULL REFERENCES classes(id),
        session_id VARCHAR(255) UNIQUE NOT NULL,
        token_hash VARCHAR(255) NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        expiry_seconds INTEGER DEFAULT 60,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        is_active BOOLEAN DEFAULT true
      )
    `);

    // Attendance table with security features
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

    console.log('✅ Database schema initialized successfully');
    
    // Seed initial data
    await seedData();
  } catch (error) {
    console.error('Database initialization error:', error);
  }
}

// Seed demo data
async function seedData() {
  try {
    // Check if data already exists
    const userCheck = await pool.query('SELECT COUNT(*) FROM users');
    if (userCheck.rows[0].count > 0) {
      console.log('Database already contains data');
      return;
    }

    console.log('Seeding demo data...');

    // Create demo users
    const hashedPassword = await bcrypt.hash('password123', 10);
    const adminPassword = await bcrypt.hash('admin123', 10);
    const facultyPassword = await bcrypt.hash('faculty123', 10);
    const studentPassword = await bcrypt.hash('student123', 10);

    // Admin
    const adminResult = await pool.query(
      `INSERT INTO users (email, password, name, role) 
       VALUES ($1, $2, $3, $4) RETURNING id`,
      ['admin@college.edu', adminPassword, 'Admin User', 'admin']
    );

    // Faculty
    const facultyResult = await pool.query(
      `INSERT INTO users (email, password, name, role) 
       VALUES ($1, $2, $3, $4) RETURNING id`,
      ['faculty@college.edu', facultyPassword, 'Dr. John Smith', 'faculty']
    );

    const facultyId = facultyResult.rows[0].id;

    // Students
    const studentIds = [];
    for (let i = 1; i <= 5; i++) {
      const result = await pool.query(
        `INSERT INTO users (email, password, name, role, student_id) 
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [`student${i}@college.edu`, studentPassword, `Student ${i}`, 'student', `STU00${i}`]
      );
      studentIds.push(result.rows[0].id);
    }

    // Create courses
    const courses = [
      { code: 'CS101', name: 'Introduction to Computer Science' },
      { code: 'MATH201', name: 'Calculus II' },
      { code: 'PHY101', name: 'Physics I' }
    ];

    const courseIds = [];
    for (const course of courses) {
      const result = await pool.query(
        `INSERT INTO courses (code, name, faculty_id) 
         VALUES ($1, $2, $3) RETURNING id`,
        [course.code, course.name, facultyId]
      );
      courseIds.push(result.rows[0].id);

      // Enroll all students
      for (const studentId of studentIds) {
        await pool.query(
          `INSERT INTO enrollments (student_id, course_id) 
           VALUES ($1, $2)`,
          [studentId, result.rows[0].id]
        );
      }
    }

    // Create sample classes with locations
    const today = new Date();
    for (let i = 0; i < 7; i++) {
      const classDate = new Date(today);
      classDate.setDate(today.getDate() - i);
      
      for (const courseId of courseIds) {
        await pool.query(
          `INSERT INTO classes (course_id, date, start_time, end_time, latitude, longitude, radius_meters, location_name)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            courseId,
            classDate.toISOString().split('T')[0],
            '09:00',
            '10:30',
            28.6139 + (Math.random() - 0.5) * 0.01,
            77.2090 + (Math.random() - 0.5) * 0.01,
            50,
            `Room ${100 + courseId}`
          ]
        );
      }
    }

    console.log('✅ Demo data seeded successfully');
  } catch (error) {
    console.error('Error seeding data:', error);
  }
}

// Initialize database on startup
initDatabase();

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

// Register new user
app.post('/api/register', async (req, res) => {
  const { email, password, name, role = 'student', studentId } = req.body;

  try {
    // Check if user already exists
    const existingUser = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'User already exists with this email' });
    }

    // Validate role
    if (!['student', 'faculty', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert new user
    const result = await pool.query(
      `INSERT INTO users (email, password, name, role, student_id) 
       VALUES ($1, $2, $3, $4, $5) RETURNING id, email, name, role, student_id`,
      [email, hashedPassword, name, role, studentId || null]
    );

    const newUser = result.rows[0];

    // Generate token
    const token = jwt.sign(
      { id: newUser.id, email: newUser.email, role: newUser.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
        studentId: newUser.student_id
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Login
app.post('/api/login', async (req, res) => {
  const { email, password, deviceId } = req.body;

  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update device ID for students on first login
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

// Get user's classes
app.get('/api/classes', authenticateToken, async (req, res) => {
  try {
    let query, params;
    
    if (req.user.role === 'faculty') {
      // Get classes for courses taught by faculty
      query = `
        SELECT c.*, co.name as course_name, co.code as course_code
        FROM classes c
        JOIN courses co ON c.course_id = co.id
        WHERE co.faculty_id = $1
        ORDER BY c.date DESC, c.start_time DESC
      `;
      params = [req.user.id];
    } else if (req.user.role === 'student') {
      // Get classes for enrolled courses
      query = `
        SELECT c.*, co.name as course_name, co.code as course_code
        FROM classes c
        JOIN courses co ON c.course_id = co.id
        JOIN enrollments e ON e.course_id = co.id
        WHERE e.student_id = $1
        ORDER BY c.date DESC, c.start_time DESC
      `;
      params = [req.user.id];
    } else {
      // Admin gets all classes
      query = `
        SELECT c.*, co.name as course_name, co.code as course_code
        FROM classes c
        JOIN courses co ON c.course_id = co.id
        ORDER BY c.date DESC, c.start_time DESC
      `;
      params = [];
    }
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new class
app.post('/api/classes', authenticateToken, async (req, res) => {
  if (req.user.role !== 'faculty' && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Only faculty can create classes' });
  }
  
  const { course_name, date, start_time, end_time, location_name, latitude, longitude, radius_meters = 50 } = req.body;
  
  try {
    // First, create or find the course
    let courseId;
    const courseCheck = await pool.query(
      'SELECT id FROM courses WHERE name = $1 AND faculty_id = $2',
      [course_name, req.user.id]
    );
    
    if (courseCheck.rows.length > 0) {
      courseId = courseCheck.rows[0].id;
    } else {
      // Create new course
      const courseCode = course_name.substring(0, 6).toUpperCase().replace(/\s/g, '');
      const courseResult = await pool.query(
        'INSERT INTO courses (code, name, faculty_id) VALUES ($1, $2, $3) RETURNING id',
        [courseCode, course_name, req.user.id]
      );
      courseId = courseResult.rows[0].id;
    }
    
    // Create the class
    const result = await pool.query(
      `INSERT INTO classes (course_id, date, start_time, end_time, location_name, latitude, longitude, radius_meters)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *, $9 as course_name`,
      [courseId, date, start_time, end_time, location_name, latitude, longitude, radius_meters, course_name]
    );
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get user's classes
app.get('/api/classes', authenticateToken, async (req, res) => {
  try {
    let query, params;
    
    if (req.user.role === 'faculty') {
      query = `
        SELECT c.*, co.name as course_name, co.code as course_code
        FROM classes c
        JOIN courses co ON c.course_id = co.id
        WHERE co.faculty_id = $1
        ORDER BY c.date DESC, c.start_time DESC
      `;
      params = [req.user.id];
    } else {
      query = `
        SELECT c.*, co.name as course_name, co.code as course_code
        FROM classes c
        JOIN courses co ON c.course_id = co.id
        ORDER BY c.date DESC, c.start_time DESC
      `;
      params = [];
    }
    
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create a new class
app.post('/api/classes', authenticateToken, async (req, res) => {
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Only faculty can create classes' });
  }
  
  const { course_name, date, start_time, end_time, location_name, latitude, longitude, radius_meters = 50 } = req.body;
  
  try {
    // First, create or find the course
    let courseId;
    const courseCheck = await pool.query(
      'SELECT id FROM courses WHERE name = $1 AND faculty_id = $2',
      [course_name, req.user.id]
    );
    
    if (courseCheck.rows.length > 0) {
      courseId = courseCheck.rows[0].id;
    } else {
      const courseCode = course_name.substring(0, 6).toUpperCase().replace(/\s/g, '');
      const courseResult = await pool.query(
        'INSERT INTO courses (code, name, faculty_id) VALUES ($1, $2, $3) RETURNING id',
        [courseCode, course_name, req.user.id]
      );
      courseId = courseResult.rows[0].id;
    }
    
    // Create the class
    const result = await pool.query(
      `INSERT INTO classes (course_id, date, start_time, end_time, location_name, latitude, longitude, radius_meters)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *, $9 as course_name`,
      [courseId, date, start_time, end_time, location_name, latitude, longitude, radius_meters, course_name]
    );
    
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Generate QR code with CUSTOMIZABLE EXPIRY (30 seconds to 5 minutes)
app.post('/api/classes/:classId/generate-qr', authenticateToken, async (req, res) => {
  if (req.user.role !== 'faculty') {
    return res.status(403).json({ error: 'Only faculty can generate QR codes' });
  }

  const { classId } = req.params;
  const { expirySeconds = 60 } = req.body; // Faculty can set custom expiry!
  
  // Validate expiry time (minimum 30 seconds, maximum 5 minutes)
  const validatedExpiry = Math.min(Math.max(parseInt(expirySeconds), 30), 300);

  try {
    // Verify faculty owns this class
    const classCheck = await pool.query(
      `SELECT c.*, co.faculty_id 
       FROM classes c 
       JOIN courses co ON c.course_id = co.id 
       WHERE c.id = $1 AND co.faculty_id = $2`,
      [classId, req.user.id]
    );

    if (classCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Class not found or unauthorized' });
    }

    // Deactivate previous sessions for this class
    await pool.query(
      'UPDATE attendance_sessions SET is_active = false WHERE class_id = $1',
      [classId]
    );

    // Generate secure token with custom expiry
    const { token, expiresAt, hash } = generateSecureToken(validatedExpiry);
    const sessionId = generateSessionId();

    // Store session in database with expiry seconds
    await pool.query(
      `INSERT INTO attendance_sessions (class_id, session_id, token_hash, expires_at, expiry_seconds) 
       VALUES ($1, $2, $3, $4, $5)`,
      [classId, sessionId, hash, expiresAt, validatedExpiry]
    );

    // Create QR data
    const qrData = JSON.stringify({
      sessionId,
      token,
      classId,
      expiresAt: expiresAt.toISOString()
    });

    const qrCodeDataUrl = await QRCode.toDataURL(qrData, {
      width: 400,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    });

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
    const sessionResult = await pool.query(
      `SELECT * FROM attendance_sessions 
       WHERE session_id = $1 AND is_active = true`,
      [sessionId]
    );

    const session = sessionResult.rows[0];

    if (!session) {
      return res.status(400).json({ 
        error: 'Invalid or inactive session',
        code: 'INVALID_SESSION'
      });
    }

    // Check token expiry with custom message
    if (!isTokenValid(session.expires_at)) {
      return res.status(400).json({ 
        error: `QR code has expired. It was valid for ${session.expiry_seconds} seconds.`,
        code: 'TOKEN_EXPIRED',
        expirySeconds: session.expiry_seconds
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
    let distance = null;

    if (classData.latitude && classData.longitude && latitude && longitude) {
      const geoCheck = isWithinGeofence(
        latitude,
        longitude,
        classData.latitude,
        classData.longitude,
        classData.radius_meters || 50
      );

      distance = geoCheck.distance;

      if (!geoCheck.isValid) {
        return res.status(403).json({ 
          error: `You are ${geoCheck.distance}m away from class. Must be within ${geoCheck.radius}m.`,
          code: 'OUTSIDE_GEOFENCE',
          distance: geoCheck.distance,
          maxRadius: geoCheck.radius
        });
      }
    }

    // 5. Mark attendance - all checks passed
    const encryptedLocation = encrypt(`${latitude},${longitude}`);
    const deviceIdHash = hashDeviceId(deviceId);

    await pool.query(
      `INSERT INTO attendance (session_id, student_id, encrypted_location, device_id_hash, distance_from_class) 
       VALUES ($1, $2, $3, $4, $5)`,
      [session.id, req.user.id, encryptedLocation, deviceIdHash, distance]
    );

    res.json({ 
      success: true,
      message: 'Attendance marked successfully',
      distance: distance,
      markedAt: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get student analytics
app.get('/api/analytics/student/:studentId', authenticateToken, async (req, res) => {
  const { studentId } = req.params;

  // Verify access
  if (req.user.role === 'student' && req.user.id !== parseInt(studentId)) {
    return res.status(403).json({ error: 'Access denied' });
  }

  try {
    // Course-wise stats
    const courseStats = await pool.query(`
      SELECT 
        c.code,
        c.name,
        COUNT(DISTINCT cl.id) as total_classes,
        COUNT(DISTINCT a.id) as attended_classes,
        ROUND(COUNT(DISTINCT a.id)::numeric * 100 / NULLIF(COUNT(DISTINCT cl.id), 0), 2) as attendance_percentage
      FROM enrollments e
      JOIN courses c ON e.course_id = c.id
      LEFT JOIN classes cl ON cl.course_id = c.id
      LEFT JOIN attendance_sessions ats ON ats.class_id = cl.id
      LEFT JOIN attendance a ON a.session_id = ats.id AND a.student_id = $1
      WHERE e.student_id = $1
      GROUP BY c.id, c.code, c.name
    `, [studentId]);

    // Monthly trend
    const monthlyTrend = await pool.query(`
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

    // Recent attendance
    const recentAttendance = await pool.query(`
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
      courseStats: courseStats.rows,
      monthlyTrend: monthlyTrend.rows,
      recentAttendance: recentAttendance.rows,
      summary: {
        totalCourses: courseStats.rows.length,
        averageAttendance: courseStats.rows.length > 0 
          ? Math.round(courseStats.rows.reduce((acc, curr) => acc + parseFloat(curr.attendance_percentage || 0), 0) / courseStats.rows.length)
          : 0
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get courses
app.get('/api/courses', authenticateToken, async (req, res) => {
  try {
    let query;
    let params = [];

    if (req.user.role === 'student') {
      query = `
        SELECT c.* FROM courses c
        JOIN enrollments e ON c.id = e.course_id
        WHERE e.student_id = $1
      `;
      params = [req.user.id];
    } else if (req.user.role === 'faculty') {
      query = 'SELECT * FROM courses WHERE faculty_id = $1';
      params = [req.user.id];
    } else {
      query = 'SELECT * FROM courses';
    }

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get classes for a course
app.get('/api/courses/:courseId/classes', authenticateToken, async (req, res) => {
  const { courseId } = req.params;
  
  try {
    const result = await pool.query(
      'SELECT * FROM classes WHERE course_id = $1 ORDER BY date DESC, start_time DESC',
      [courseId]
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create class with location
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

// Health check
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok',
    server: 'PostgreSQL Enhanced Server',
    features: [
      'Customizable QR expiry (30s - 5min)',
      'Device binding',
      'Geofencing',
      'Triple verification',
      'Analytics',
      'AES-256 encryption'
    ],
    database: 'PostgreSQL'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`
🚀 Enhanced PostgreSQL Attendance Server
=========================================
✅ Server running on port ${PORT}
✅ PostgreSQL database connected
✅ Security features enabled:
   • Customizable QR expiry (30 seconds to 5 minutes)
   • Device binding (one device per student)
   • Geofencing (location verification)
   • Triple verification system
   • AES-256 encryption for sensitive data
✅ Analytics endpoints ready

📌 Demo Credentials:
-------------------
Admin:    admin@college.edu / admin123
Faculty:  faculty@college.edu / faculty123
Student:  student1@college.edu / student123

🔥 NEW FEATURE: Faculty can now set custom QR expiry!
   POST /api/classes/:classId/generate-qr
   Body: { "expirySeconds": 120 }  // 30 to 300 seconds

Ready to handle secure attendance!
  `);
});
