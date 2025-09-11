# 🐘 PostgreSQL Setup Guide for Attendance System

## Step 1: Install PostgreSQL on Windows

### Option A: Using Installer (Recommended)
1. Download PostgreSQL from: https://www.postgresql.org/download/windows/
2. Run the installer
3. During installation:
   - Set password for 'postgres' user (remember this!)
   - Default port: 5432
   - Install Stack Builder (optional)

### Option B: Using Chocolatey (if you have it)
```powershell
choco install postgresql
```

## Step 2: Verify Installation

Open PowerShell and run:
```powershell
psql --version
```

## Step 3: Create Database

### Using PowerShell:
```powershell
# Login as postgres user
psql -U postgres

# In psql prompt, create database:
CREATE DATABASE attendance_system;

# Create a user for the app (optional but recommended)
CREATE USER attendance_user WITH PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE attendance_system TO attendance_user;

# Exit psql
\q
```

## Step 4: Set Environment Variables

Create a `.env` file in the backend folder:

```env
# Database Configuration
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/attendance_system
# Or if you created a separate user:
# DATABASE_URL=postgresql://attendance_user:your_secure_password@localhost:5432/attendance_system

# Security Keys (CHANGE THESE IN PRODUCTION!)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production
ENCRYPTION_KEY=32characterslongencryptionkey123
DEVICE_SALT=random-device-salt-change-this

# Frontend URL (for CORS)
FRONTEND_URL=http://localhost:5173

# Server Port
PORT=3000
```

## Step 5: Install Required NPM Packages

Navigate to backend folder and run:
```bash
cd backend
npm install pg dotenv
```

## Step 6: Quick Database Setup Script

Run this PowerShell script to set up everything automatically:

```powershell
# Save this as setup-postgres.ps1 and run it

# Check if PostgreSQL is installed
if (!(Get-Command psql -ErrorAction SilentlyContinue)) {
    Write-Host "PostgreSQL is not installed or not in PATH" -ForegroundColor Red
    Write-Host "Please install PostgreSQL first from: https://www.postgresql.org/download/windows/" -ForegroundColor Yellow
    exit
}

Write-Host "PostgreSQL found!" -ForegroundColor Green

# Prompt for postgres password
$pgPassword = Read-Host "Enter your PostgreSQL 'postgres' user password" -AsSecureString
$pgPasswordPlain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($pgPassword))

# Create database
Write-Host "Creating database..." -ForegroundColor Yellow
$env:PGPASSWORD = $pgPasswordPlain
psql -U postgres -c "CREATE DATABASE attendance_system;" 2>$null

if ($LASTEXITCODE -eq 0) {
    Write-Host "Database created successfully!" -ForegroundColor Green
} else {
    Write-Host "Database might already exist or there was an error" -ForegroundColor Yellow
}

# Create .env file
Write-Host "Creating .env file..." -ForegroundColor Yellow
$envContent = @"
# Database Configuration
DATABASE_URL=postgresql://postgres:$pgPasswordPlain@localhost:5432/attendance_system

# Security Keys (CHANGE THESE IN PRODUCTION!)
JWT_SECRET=your-super-secret-jwt-key-$(Get-Random)
ENCRYPTION_KEY=32characterslongencryptionkey$(Get-Random -Maximum 999)
DEVICE_SALT=random-device-salt-$(Get-Random)

# Frontend URL
FRONTEND_URL=http://localhost:5173

# Server Port
PORT=3000
"@

$envContent | Out-File -FilePath "backend\.env" -Encoding UTF8
Write-Host ".env file created in backend folder!" -ForegroundColor Green

# Install npm packages
Write-Host "Installing npm packages..." -ForegroundColor Yellow
cd backend
npm install pg dotenv

Write-Host "`nSetup complete!" -ForegroundColor Green
Write-Host "You can now run: node server-advanced.js" -ForegroundColor Cyan
```

## Step 7: Run the Enhanced Server

```bash
cd backend
node server-advanced.js
```

## 🔒 Important Security Notes

1. **Never commit .env file to git!** Add it to .gitignore:
   ```
   echo ".env" >> .gitignore
   ```

2. **Change default passwords** in production

3. **Use environment-specific .env files**:
   - `.env.development`
   - `.env.production`

## 🎯 Quick Test

After setup, test the connection:
```bash
cd backend
node -e "
const { Pool } = require('pg');
require('dotenv').config();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.query('SELECT NOW()', (err, res) => {
  if (err) console.error('Connection failed:', err);
  else console.log('Connected! Server time:', res.rows[0].now);
  pool.end();
});
"
```

## 📊 Database Schema

The server will automatically create all required tables when you first run it:
- `users` - User accounts with device binding
- `courses` - Course information
- `classes` - Class sessions with geolocation
- `attendance_sessions` - QR code sessions with tokens
- `attendance` - Attendance records with security tracking
- `enrollments` - Student-course relationships

## 🚀 You're Ready!

Once PostgreSQL is set up and the .env file is configured, just run:
```bash
node server-advanced.js
```

The server will:
1. Connect to PostgreSQL
2. Create all tables automatically
3. Seed demo data
4. Start listening on port 3000

## Demo Credentials
- Admin: `admin@college.edu` / `admin123`
- Faculty: `faculty@college.edu` / `faculty123`  
- Students: `student1@college.edu` / `student123`
