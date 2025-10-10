// =====================================================
// DATABASE CONNECTION CONFIGURATION
// =====================================================
// This file handles MySQL database connection using mysql2 package
// Clean and simple configuration for easy understanding

const mysql = require('mysql2/promise');
require('dotenv').config();

// Database connection configuration
const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'challan_management_system',
    port: process.env.DB_PORT || 3306,
    
    // Connection pool settings for better performance
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
};

// Create connection pool
const pool = mysql.createPool(dbConfig);

// Function to test database connection
async function testConnection() {
    try {
        const connection = await pool.getConnection();
        console.log('✅ Database connected successfully!');
        connection.release(); // Release the connection back to pool
        return true;
    } catch (error) {
        console.error('❌ Database connection failed:', error.message);
        return false;
    }
}

// Export pool for use in other files
module.exports = {
    pool,
    testConnection
};
