// =====================================================
// POSTGRESQL DATABASE CONNECTION CONFIGURATION
// =====================================================
// This file handles PostgreSQL database connection using pg package
// Clean and simple configuration for easy understanding

const { Pool } = require('pg');
require('dotenv').config();

// Database connection configuration
const dbConfig = {
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'challan_management_system',
    port: process.env.DB_PORT || 5432,
    
    // Connection pool settings for better performance
    max: 10, // maximum number of clients in the pool
    idleTimeoutMillis: 30000, // close idle clients after 30 seconds
    connectionTimeoutMillis: 2000, // return an error after 2 seconds if connection could not be established
};

// Create connection pool
const pool = new Pool(dbConfig);

// Function to test database connection
async function testConnection() {
    try {
        const client = await pool.connect();
        console.log('✅ PostgreSQL database connected successfully!');
        client.release(); // Release the client back to pool
        return true;
    } catch (error) {
        console.error('❌ PostgreSQL database connection failed:', error.message);
        return false;
    }
}

// Handle pool errors
pool.on('error', (err) => {
    console.error('❌ Unexpected error on idle client', err);
    process.exit(-1);
});

// Export pool for use in other files
module.exports = {
    pool,
    testConnection,
    // Helper function to execute queries
    query: (text, params) => pool.query(text, params)
};
