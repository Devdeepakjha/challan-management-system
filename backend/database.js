const fs = require('fs');
const path = require('path');

// Use a persistent directory on Render
const DB_DIR = process.env.NODE_ENV === 'production' 
  ? '/opt/render/project/.data'
  : './data';

const DB_FILE = path.join(DB_DIR, 'attendance.json');

// Initialize database structure
const initDB = () => {
  // Create directory if it doesn't exist
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  // Initialize database file if it doesn't exist
  if (!fs.existsSync(DB_FILE)) {
    const initialData = {
      users: [],
      courses: [],
      enrollments: [],
      classes: [],
      attendance: []
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2));
  }
};

// Read database
const readDB = () => {
  initDB();
  const data = fs.readFileSync(DB_FILE, 'utf8');
  return JSON.parse(data);
};

// Write to database
const writeDB = (data) => {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
};

// Helper functions for each table
const db = {
  // Get all records from a table
  getAll: (table) => {
    const data = readDB();
    return data[table] || [];
  },

  // Get record by ID
  getById: (table, id) => {
    const data = readDB();
    return (data[table] || []).find(item => item.id === id);
  },

  // Get records by condition
  getWhere: (table, condition) => {
    const data = readDB();
    return (data[table] || []).filter(condition);
  },

  // Get single record by condition
  getOne: (table, condition) => {
    const data = readDB();
    return (data[table] || []).find(condition);
  },

  // Insert record
  insert: (table, record) => {
    const data = readDB();
    if (!data[table]) data[table] = [];
    
    // Generate ID
    const maxId = data[table].reduce((max, item) => 
      Math.max(max, parseInt(item.id) || 0), 0);
    record.id = maxId + 1;
    record.created_at = new Date().toISOString();
    
    data[table].push(record);
    writeDB(data);
    return record;
  },

  // Update record
  update: (table, id, updates) => {
    const data = readDB();
    const index = (data[table] || []).findIndex(item => item.id === id);
    if (index !== -1) {
      data[table][index] = { ...data[table][index], ...updates };
      writeDB(data);
      return data[table][index];
    }
    return null;
  },

  // Delete record
  delete: (table, id) => {
    const data = readDB();
    if (data[table]) {
      data[table] = data[table].filter(item => item.id !== id);
      writeDB(data);
      return true;
    }
    return false;
  },

  // Upsert (insert or update)
  upsert: (table, condition, record) => {
    const existing = db.getOne(table, condition);
    if (existing) {
      return db.update(table, existing.id, record);
    } else {
      return db.insert(table, record);
    }
  }
};

// Initialize on module load
initDB();

module.exports = db;
