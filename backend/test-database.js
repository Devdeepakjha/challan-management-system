// Test PostgreSQL Connection
require('dotenv').config();
const { Pool } = require('pg');

console.log('🔍 Testing PostgreSQL connection...\n');

// Check if DATABASE_URL is configured
if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('your_password_here')) {
  console.log('❌ ERROR: Please update your PostgreSQL password in the .env file!');
  console.log('📝 Steps:');
  console.log('   1. Open backend\\.env in Notepad');
  console.log('   2. Replace "your_password_here" with your actual PostgreSQL password');
  console.log('   3. Save the file and run this test again');
  process.exit(1);
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: false
});

async function testConnection() {
  try {
    // Test basic connection
    const result = await pool.query('SELECT NOW()');
    console.log('✅ Connected to PostgreSQL!');
    console.log('📅 Server time:', result.rows[0].now);
    
    // Check if database exists
    const dbCheck = await pool.query("SELECT current_database()");
    console.log('✅ Database name:', dbCheck.rows[0].current_database);
    
    console.log('\n🎉 SUCCESS! Your PostgreSQL is ready!');
    console.log('📌 You can now run: node server-pg-enhanced.js');
    
  } catch (error) {
    console.log('❌ Connection failed!');
    console.log('\n🔧 Troubleshooting:');
    
    if (error.message.includes('password authentication failed')) {
      console.log('   • Wrong password in .env file');
      console.log('   • Check your PostgreSQL password');
    } else if (error.message.includes('database "attendance_system" does not exist')) {
      console.log('   • Database not created yet');
      console.log('   • Run: setup-database.bat');
    } else if (error.message.includes('ECONNREFUSED')) {
      console.log('   • PostgreSQL is not running');
      console.log('   • Start PostgreSQL from Windows Services');
    } else {
      console.log('   Error:', error.message);
    }
  } finally {
    await pool.end();
  }
}

testConnection();
