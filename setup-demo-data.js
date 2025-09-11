// Demo Data Setup Script for Hackathon
// This script creates demo accounts and sample data for presentation

const axios = require('axios');

// Configuration - Update this to your deployed backend URL
const API_BASE_URL = 'https://attendance-system-mvp.onrender.com/api';
// For local testing: const API_BASE_URL = 'http://localhost:5000/api';

// Demo Accounts
const demoFaculty = {
  email: 'prof.sharma@university.edu',
  password: 'Demo@2024',
  name: 'Prof. Sharma',
  role: 'faculty'
};

const demoStudents = [
  {
    email: 'rahul.student@university.edu',
    password: 'Student@2024',
    name: 'Rahul Kumar',
    studentId: 'STU001',
    role: 'student'
  },
  {
    email: 'priya.student@university.edu',
    password: 'Student@2024',
    name: 'Priya Singh',
    studentId: 'STU002',
    role: 'student'
  },
  {
    email: 'amit.student@university.edu',
    password: 'Student@2024',
    name: 'Amit Patel',
    studentId: 'STU003',
    role: 'student'
  }
];

// Demo Classes
const demoClasses = [
  {
    course_name: 'Advanced Web Development',
    date: new Date().toISOString().split('T')[0], // Today
    start_time: '10:00',
    end_time: '11:30',
    location_name: 'Room 301, CS Building',
    latitude: 28.6139,  // Example: Delhi coordinates
    longitude: 77.2090,
    radius_meters: 50
  },
  {
    course_name: 'Data Structures & Algorithms',
    date: new Date().toISOString().split('T')[0], // Today
    start_time: '14:00',
    end_time: '15:30',
    location_name: 'Room 102, Main Building',
    latitude: 28.6139,
    longitude: 77.2090,
    radius_meters: 50
  },
  {
    course_name: 'Machine Learning Fundamentals',
    date: new Date(Date.now() + 86400000).toISOString().split('T')[0], // Tomorrow
    start_time: '09:00',
    end_time: '10:30',
    location_name: 'Lab 5, AI Center',
    latitude: 28.6139,
    longitude: 77.2090,
    radius_meters: 75
  }
];

let facultyToken = null;
let createdClasses = [];

async function setupDemo() {
  console.log('🚀 Starting Demo Data Setup...\n');
  
  try {
    // Step 1: Register Faculty
    console.log('1. Creating Faculty Account...');
    try {
      const facultyReg = await axios.post(`${API_BASE_URL}/register`, demoFaculty);
      console.log('✅ Faculty account created:', demoFaculty.email);
    } catch (error) {
      if (error.response?.data?.error?.includes('already exists')) {
        console.log('⚠️  Faculty account already exists, logging in...');
      } else {
        throw error;
      }
    }
    
    // Step 2: Login as Faculty
    console.log('\n2. Logging in as Faculty...');
    const facultyLogin = await axios.post(`${API_BASE_URL}/login`, {
      email: demoFaculty.email,
      password: demoFaculty.password
    });
    facultyToken = facultyLogin.data.token;
    console.log('✅ Faculty logged in successfully');
    
    // Step 3: Create Classes
    console.log('\n3. Creating Demo Classes...');
    for (const classData of demoClasses) {
      try {
        const response = await axios.post(
          `${API_BASE_URL}/classes`,
          classData,
          { headers: { Authorization: `Bearer ${facultyToken}` } }
        );
        createdClasses.push(response.data);
        console.log(`✅ Created class: ${classData.course_name}`);
      } catch (error) {
        console.log(`⚠️  Error creating class ${classData.course_name}:`, error.response?.data?.error || error.message);
      }
    }
    
    // Step 4: Register Students
    console.log('\n4. Creating Student Accounts...');
    for (const student of demoStudents) {
      try {
        await axios.post(`${API_BASE_URL}/register`, student);
        console.log(`✅ Student account created: ${student.name} (${student.email})`);
      } catch (error) {
        if (error.response?.data?.error?.includes('already exists')) {
          console.log(`⚠️  Student ${student.email} already exists`);
        } else {
          console.log(`❌ Error creating student ${student.email}:`, error.response?.data?.error || error.message);
        }
      }
    }
    
    // Step 5: Enroll Students in Classes (if enrollment endpoint exists)
    console.log('\n5. Enrolling Students in Classes...');
    for (const student of demoStudents) {
      try {
        // Login as student
        const studentLogin = await axios.post(`${API_BASE_URL}/login`, {
          email: student.email,
          password: student.password
        });
        const studentToken = studentLogin.data.token;
        
        // Enroll in first two classes
        for (let i = 0; i < Math.min(2, createdClasses.length); i++) {
          try {
            await axios.post(
              `${API_BASE_URL}/classes/${createdClasses[i].id}/enroll`,
              {},
              { headers: { Authorization: `Bearer ${studentToken}` } }
            );
            console.log(`✅ ${student.name} enrolled in ${createdClasses[i].course_name}`);
          } catch (error) {
            // Enrollment might not be implemented, that's okay
            if (error.response?.status === 404) {
              console.log(`⚠️  Enrollment endpoint not available (that's okay)`);
              break;
            }
          }
        }
      } catch (error) {
        console.log(`⚠️  Could not process student ${student.email}`);
      }
    }
    
    // Print Summary
    console.log('\n' + '='.repeat(60));
    console.log('📊 DEMO SETUP COMPLETE!');
    console.log('='.repeat(60));
    
    console.log('\n🎓 FACULTY ACCOUNT:');
    console.log(`   Email: ${demoFaculty.email}`);
    console.log(`   Password: ${demoFaculty.password}`);
    
    console.log('\n👨‍🎓 STUDENT ACCOUNTS:');
    demoStudents.forEach(student => {
      console.log(`   ${student.name}:`);
      console.log(`     Email: ${student.email}`);
      console.log(`     Password: ${student.password}`);
      console.log(`     ID: ${student.studentId}`);
    });
    
    console.log('\n📚 CREATED CLASSES:');
    createdClasses.forEach(cls => {
      console.log(`   ${cls.course_name}:`);
      console.log(`     Date: ${cls.date}`);
      console.log(`     Time: ${cls.start_time} - ${cls.end_time}`);
      console.log(`     Location: ${cls.location_name}`);
      console.log(`     Class ID: ${cls.id}`);
    });
    
    console.log('\n🔗 ACCESS URLS:');
    console.log(`   Frontend: https://attendance-system-mvp-8ujv.vercel.app`);
    console.log(`   Backend API: ${API_BASE_URL}`);
    
    console.log('\n📱 DEMO FLOW:');
    console.log('   1. Login as Faculty (prof.sharma@university.edu)');
    console.log('   2. Go to Dashboard and click "Generate QR" for any class');
    console.log('   3. In another browser/incognito, login as Student');
    console.log('   4. Use the QR Scanner to mark attendance');
    console.log('   5. Return to Faculty view to see attendance records');
    
    console.log('\n✨ Ready for hackathon presentation!');
    
  } catch (error) {
    console.error('\n❌ Setup failed:', error.response?.data || error.message);
    console.error('Please check that your backend is running and accessible.');
  }
}

// Run the setup
setupDemo();
