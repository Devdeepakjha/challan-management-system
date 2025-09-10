# AttendEase - Automated Student Attendance System MVP

A modern, QR-code based attendance management system for colleges with real-time analytics and role-based dashboards.

## Features

### For Faculty
- Create and manage courses
- Schedule classes with auto-generated QR codes
- View real-time attendance analytics
- Track individual student attendance patterns
- Export attendance reports

### For Students  
- Enroll in courses
- Scan QR codes to mark attendance
- View personal attendance statistics
- Track attendance percentage per course

## Tech Stack

- **Frontend**: React + Vite, Tailwind CSS, Lucide Icons
- **Backend**: Node.js, Express.js
- **Database**: SQLite (for MVP simplicity)
- **Authentication**: JWT
- **QR Code**: qrcode generation, qr-scanner for reading

## Quick Start

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Installation

1. Clone the repository:
```bash
cd attendance-system-mvp
```

2. Install backend dependencies:
```bash
cd backend
npm install
```

3. Install frontend dependencies:
```bash
cd ../frontend
npm install
```

### Running the Application

1. Start the backend server:
```bash
cd backend
npm run dev
```
The backend will run on http://localhost:5000

2. In a new terminal, start the frontend:
```bash
cd frontend
npm run dev
```
The frontend will run on http://localhost:5173

3. Seed demo data (optional):
Open your browser and make a POST request to:
```
http://localhost:5000/api/seed
```
Or use curl:
```bash
curl -X POST http://localhost:5000/api/seed
```

## Demo Credentials

After seeding the database, you can use these credentials:

**Faculty Account:**
- Email: faculty@college.edu
- Password: faculty123

**Student Account 1:**
- Email: student1@college.edu
- Password: student123

**Student Account 2:**
- Email: student2@college.edu
- Password: student123

## How to Use

### As Faculty:
1. Login with faculty credentials
2. Create a new course (click + button in courses section)
3. Schedule a class (click "New Class" button)
4. Display the generated QR code to students
5. View attendance analytics in real-time

### As Student:
1. Login with student credentials
2. View enrolled courses
3. Click "Scan QR" button during class
4. Point camera at instructor's QR code
5. Attendance is marked automatically

## Key Features of the UI

- **Clean, Modern Design**: Professional interface that doesn't look AI-generated
- **Responsive Layout**: Works on desktop and mobile devices
- **Real-time Updates**: Instant feedback on actions
- **Role-based Views**: Different dashboards for faculty and students
- **Visual Analytics**: Color-coded attendance percentages
- **Intuitive Navigation**: Easy to use without training

## Project Structure

```
attendance-system-mvp/
├── backend/
│   ├── server.js          # Express server and API routes
│   ├── attendance.db      # SQLite database (auto-created)
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/    # React components
│   │   ├── contexts/      # Auth context
│   │   ├── App.jsx        # Main app component
│   │   └── index.css      # Tailwind styles
│   └── package.json
└── README.md
```

## API Endpoints

- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - User login
- `GET /api/user/profile` - Get user profile
- `POST /api/courses` - Create course (Faculty)
- `GET /api/courses` - Get user's courses
- `POST /api/courses/:id/enroll` - Enroll in course (Student)
- `POST /api/classes` - Create class session (Faculty)
- `GET /api/courses/:id/classes` - Get class sessions
- `POST /api/attendance/mark` - Mark attendance (Student)
- `GET /api/attendance/course/:id` - Get attendance records
- `GET /api/analytics/attendance/:id` - Get attendance analytics

## Security Features

- JWT-based authentication
- Password hashing with bcrypt
- Time-limited QR codes (15 minutes)
- Role-based access control
- Secure API endpoints

## Future Enhancements

- Email notifications for low attendance
- Biometric authentication option
- Export to Excel/PDF
- Mobile apps (iOS/Android)
- Integration with college ERP systems
- Attendance prediction using ML
- Geolocation verification
- Multiple attendance marking methods

## License

MIT

## Support

For issues or questions, please create an issue in the repository.
