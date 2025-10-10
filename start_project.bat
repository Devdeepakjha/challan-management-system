@echo off
echo ============================================
echo  CHALLAN MANAGEMENT SYSTEM - QUICK START
echo ============================================
echo.
echo This script will help you start the project
echo.
echo Step 1: Make sure MySQL is running
echo Step 2: Update database credentials in challan-backend\.env
echo Step 3: Run the database schema in MySQL
echo.
pause
echo.
echo Starting Backend Server...
cd challan-backend
start cmd /k "npm start"
echo.
echo Starting Frontend Server...
cd ..\challan-frontend  
start cmd /k "npm start"
echo.
echo ============================================
echo  SERVERS STARTED!
echo ============================================
echo.
echo Backend: http://localhost:5000
echo Frontend: http://localhost:3000
echo.
echo Both servers are running in separate windows
echo Close those windows to stop the servers
echo.
pause
