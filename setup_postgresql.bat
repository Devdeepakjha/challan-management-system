@echo off
echo ============================================
echo  POSTGRESQL SETUP FOR CHALLAN SYSTEM
echo ============================================
echo.
echo This script will configure your project for PostgreSQL
echo.
echo STEP 1: Make sure PostgreSQL is installed and running
echo   - Download from: https://www.postgresql.org/download/windows/
echo   - Remember your 'postgres' user password
echo.
echo STEP 2: Create the database
echo   - Open pgAdmin or command line (psql -U postgres)
echo   - Run: CREATE DATABASE challan_management_system;
echo   - Execute: database/challan_db_schema_postgresql.sql
echo.
pause
echo.
echo Configuring backend for PostgreSQL...
echo.
cd challan-backend
echo Renaming server files...
if exist server.js ren server.js server_mysql.js
if exist server_postgresql.js ren server_postgresql.js server.js
echo.
cd config
if exist database.js ren database.js database_mysql.js  
if exist database_postgresql.js ren database_postgresql.js database.js
cd ..
echo.
echo ============================================
echo  POSTGRESQL CONFIGURATION COMPLETE!
echo ============================================
echo.
echo Next Steps:
echo 1. Update challan-backend/.env with your PostgreSQL password
echo 2. Run: npm start (in challan-backend folder)
echo 3. Run: npm start (in challan-frontend folder)
echo.
echo Your backend will now use PostgreSQL instead of MySQL!
echo.
pause
