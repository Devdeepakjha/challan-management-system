-- =====================================================
-- CHALLAN MANAGEMENT SYSTEM - POSTGRESQL SCHEMA
-- =====================================================
-- This script creates a complete database for managing traffic challans
-- Converted from MySQL to PostgreSQL with proper syntax

-- Create Database (run this separately if needed)
-- CREATE DATABASE challan_management_system;

-- Connect to the database
\c challan_management_system;

-- =====================================================
-- 1. VEHICLE TABLE (Master Data)
-- =====================================================
-- Stores information about vehicles and their owners
CREATE TABLE Vehicle (
    vehicle_no VARCHAR(15) PRIMARY KEY,           -- Primary Key: Vehicle Number (e.g., MH01AB1234)
    owner_name VARCHAR(100) NOT NULL,             -- Owner's full name
    owner_address TEXT NOT NULL,                  -- Owner's complete address
    owner_contact VARCHAR(15) NOT NULL,           -- Owner's phone number
    vehicle_type VARCHAR(20) NOT NULL CHECK (vehicle_type IN ('Car', 'Bike', 'Truck', 'Bus', 'Auto'))
);

-- =====================================================
-- 2. TRAFFIC_OFFICER TABLE (Master Data)
-- =====================================================
-- Stores information about traffic police officers
CREATE TABLE Traffic_Officer (
    officer_id SERIAL PRIMARY KEY,                -- Primary Key: Auto-generated Officer ID
    officer_name VARCHAR(100) NOT NULL,           -- Officer's full name
    badge_no VARCHAR(20) UNIQUE NOT NULL,         -- Unique badge number
    station_name VARCHAR(100) NOT NULL            -- Police station name
);

-- =====================================================
-- 3. VIOLATION TABLE (Master Data)
-- =====================================================
-- Stores different types of traffic violations and their fines
CREATE TABLE Violation (
    violation_id SERIAL PRIMARY KEY,              -- Primary Key: Auto-generated Violation ID
    violation_type VARCHAR(200) NOT NULL,         -- Description of violation
    fine_amount DECIMAL(8,2) NOT NULL             -- Fine amount in rupees
);

-- =====================================================
-- 4. CHALLAN TABLE (Transaction Data)
-- =====================================================
-- Main table that links vehicle, officer, and violation
CREATE TABLE Challan (
    challan_id SERIAL PRIMARY KEY,                -- Primary Key: Auto-generated Challan ID
    vehicle_no VARCHAR(15) NOT NULL,              -- Foreign Key: Vehicle Number
    officer_id INTEGER NOT NULL,                  -- Foreign Key: Officer ID
    violation_id INTEGER NOT NULL,                -- Foreign Key: Violation ID
    challan_date DATE NOT NULL,                   -- Date when challan was issued
    status VARCHAR(10) DEFAULT 'Unpaid' CHECK (status IN ('Unpaid', 'Paid')), -- Payment status
    
    -- Foreign Key Constraints (Ensures data integrity)
    FOREIGN KEY (vehicle_no) REFERENCES Vehicle(vehicle_no) ON DELETE CASCADE,
    FOREIGN KEY (officer_id) REFERENCES Traffic_Officer(officer_id) ON DELETE CASCADE,
    FOREIGN KEY (violation_id) REFERENCES Violation(violation_id) ON DELETE CASCADE
);

-- =====================================================
-- 5. PAYMENT TABLE (Transaction Data)
-- =====================================================
-- Stores payment information for paid challans
CREATE TABLE Payment (
    payment_id SERIAL PRIMARY KEY,                -- Primary Key: Auto-generated Payment ID
    challan_id INTEGER NOT NULL,                  -- Foreign Key: Challan ID
    payment_date DATE NOT NULL,                   -- Date when payment was made
    payment_mode VARCHAR(20) NOT NULL CHECK (payment_mode IN ('Online', 'Cash', 'Card', 'UPI')), -- Mode of payment
    amount DECIMAL(8,2) NOT NULL,                 -- Amount paid
    
    -- Foreign Key Constraint (One payment per challan)
    FOREIGN KEY (challan_id) REFERENCES Challan(challan_id) ON DELETE CASCADE,
    UNIQUE(challan_id)  -- Ensures one payment per challan
);

-- =====================================================
-- SAMPLE DATA INSERTION
-- =====================================================

-- Insert Sample Vehicles
INSERT INTO Vehicle (vehicle_no, owner_name, owner_address, owner_contact, vehicle_type) VALUES
('MH01AB1234', 'Rajesh Kumar', 'Flat 101, Shivaji Nagar, Pune, Maharashtra', '9876543210', 'Car'),
('MH02CD5678', 'Priya Sharma', 'House No. 25, Koregaon Park, Pune, Maharashtra', '9876543211', 'Bike'),
('MH03EF9012', 'Amit Singh', 'Shop No. 15, FC Road, Pune, Maharashtra', '9876543212', 'Auto');

-- Insert Sample Traffic Officers
INSERT INTO Traffic_Officer (officer_name, badge_no, station_name) VALUES
('Inspector Suresh Patil', 'TF001', 'Pune City Traffic Police'),
('Constable Meera Joshi', 'TF002', 'Pimpri Traffic Police'),
('Sub-Inspector Vikram More', 'TF003', 'Hadapsar Traffic Police');

-- Insert Sample Violations
INSERT INTO Violation (violation_type, fine_amount) VALUES
('Overspeeding (Above 60 km/h in city)', 1000.00),
('Signal Jump', 500.00),
('No Helmet', 200.00),
('Triple Riding', 300.00),
('Wrong Side Driving', 1500.00);

-- Insert Sample Challans
INSERT INTO Challan (vehicle_no, officer_id, violation_id, challan_date, status) VALUES
('MH01AB1234', 1, 1, '2024-01-15', 'Unpaid'),      -- Rajesh Kumar - Overspeeding
('MH02CD5678', 2, 3, '2024-01-20', 'Paid'),        -- Priya Sharma - No Helmet  
('MH03EF9012', 3, 2, '2024-01-25', 'Unpaid'),      -- Amit Singh - Signal Jump
('MH01AB1234', 2, 4, '2024-02-01', 'Paid'),        -- Rajesh Kumar - Triple Riding
('MH02CD5678', 1, 5, '2024-02-05', 'Unpaid');      -- Priya Sharma - Wrong Side Driving

-- Insert Sample Payments (only for paid challans)
INSERT INTO Payment (challan_id, payment_date, payment_mode, amount) VALUES
(2, '2024-01-22', 'UPI', 200.00),       -- Payment for Priya's helmet challan
(4, '2024-02-03', 'Online', 300.00);    -- Payment for Rajesh's triple riding challan

-- =====================================================
-- EXAMPLE QUERIES FOR DEMONSTRATION
-- =====================================================

-- Query 1: Find all unpaid challans for a specific vehicle
SELECT 
    c.challan_id,
    c.vehicle_no,
    v.owner_name,
    vio.violation_type,
    vio.fine_amount,
    c.challan_date,
    c.status
FROM Challan c
JOIN Vehicle v ON c.vehicle_no = v.vehicle_no
JOIN Violation vio ON c.violation_id = vio.violation_id
WHERE c.vehicle_no = 'MH01AB1234' AND c.status = 'Unpaid';

-- Query 2: Total fine collected by each officer
SELECT 
    to.officer_name,
    to.badge_no,
    COUNT(p.payment_id) as total_payments_received,
    SUM(p.amount) as total_fine_collected
FROM Traffic_Officer to
JOIN Challan c ON to.officer_id = c.officer_id
JOIN Payment p ON c.challan_id = p.challan_id
GROUP BY to.officer_id, to.officer_name, to.badge_no
ORDER BY total_fine_collected DESC;

-- Query 3: List top violators (vehicles with most challans)
SELECT 
    v.vehicle_no,
    v.owner_name,
    v.owner_contact,
    COUNT(c.challan_id) as total_challans,
    SUM(CASE WHEN c.status = 'Paid' THEN vio.fine_amount ELSE 0 END) as total_paid,
    SUM(CASE WHEN c.status = 'Unpaid' THEN vio.fine_amount ELSE 0 END) as total_pending
FROM Vehicle v
JOIN Challan c ON v.vehicle_no = c.vehicle_no
JOIN Violation vio ON c.violation_id = vio.violation_id
GROUP BY v.vehicle_no, v.owner_name, v.owner_contact
ORDER BY total_challans DESC;

-- Query 4: Monthly fine collection report
SELECT 
    EXTRACT(YEAR FROM p.payment_date) as payment_year,
    EXTRACT(MONTH FROM p.payment_date) as payment_month,
    COUNT(p.payment_id) as total_payments,
    SUM(p.amount) as total_collection
FROM Payment p
GROUP BY EXTRACT(YEAR FROM p.payment_date), EXTRACT(MONTH FROM p.payment_date)
ORDER BY payment_year DESC, payment_month DESC;

-- Query 5: Complete challan details with owner and officer information
SELECT 
    c.challan_id,
    c.vehicle_no,
    v.owner_name,
    v.owner_contact,
    to.officer_name,
    to.badge_no,
    vio.violation_type,
    vio.fine_amount,
    c.challan_date,
    c.status,
    CASE 
        WHEN p.payment_date IS NOT NULL THEN TO_CHAR(p.payment_date, 'YYYY-MM-DD')
        ELSE 'Not Paid'
    END as payment_date
FROM Challan c
JOIN Vehicle v ON c.vehicle_no = v.vehicle_no
JOIN Traffic_Officer to ON c.officer_id = to.officer_id
JOIN Violation vio ON c.violation_id = vio.violation_id
LEFT JOIN Payment p ON c.challan_id = p.challan_id
ORDER BY c.challan_date DESC;

-- =====================================================
-- CREATE INDEXES FOR BETTER PERFORMANCE
-- =====================================================
CREATE INDEX idx_challan_vehicle ON Challan(vehicle_no);
CREATE INDEX idx_challan_status ON Challan(status);
CREATE INDEX idx_payment_challan ON Payment(challan_id);

-- =====================================================
-- END OF SCHEMA
-- =====================================================
