// =====================================================
// CHALLAN MANAGEMENT SYSTEM - EXPRESS SERVER
// =====================================================
// Main server file with all API endpoints
// Clean, readable code with proper comments for easy understanding

const express = require('express');
const cors = require('cors');
const { pool, testConnection } = require('./config/database');
require('dotenv').config();

// Create Express app
const app = express();
const PORT = process.env.PORT || 5000;

// =====================================================
// MIDDLEWARE SETUP
// =====================================================
app.use(cors()); // Enable Cross-Origin Resource Sharing
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// =====================================================
// API ROUTES
// =====================================================

// Root endpoint - Health check
app.get('/', (req, res) => {
    res.json({ 
        message: 'Challan Management System API is running!',
        version: '1.0.0',
        endpoints: [
            'GET /challans/:vehicle_no - Get challans for a vehicle',
            'POST /challans - Issue new challan',
            'PUT /challans/:id/pay - Process payment for challan',
            'GET /officers - Get all officers',
            'GET /violations - Get all violations'
        ]
    });
});

// =====================================================
// 1. GET CHALLANS FOR A SPECIFIC VEHICLE
// =====================================================
// API: GET /challans/:vehicle_no
// Purpose: Retrieve all challans for a specific vehicle number
app.get('/challans/:vehicle_no', async (req, res) => {
    try {
        const { vehicle_no } = req.params;
        
        // SQL Query to get complete challan information
        const query = `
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
                p.payment_date,
                p.payment_mode
            FROM Challan c
            JOIN Vehicle v ON c.vehicle_no = v.vehicle_no
            JOIN Traffic_Officer to ON c.officer_id = to.officer_id
            JOIN Violation vio ON c.violation_id = vio.violation_id
            LEFT JOIN Payment p ON c.challan_id = p.challan_id
            WHERE c.vehicle_no = ?
            ORDER BY c.challan_date DESC
        `;
        
        const [rows] = await pool.execute(query, [vehicle_no]);
        
        if (rows.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'No challans found for this vehicle number' 
            });
        }
        
        res.json({ 
            success: true, 
            data: rows,
            count: rows.length 
        });
        
    } catch (error) {
        console.error('Error fetching challans:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Internal server error' 
        });
    }
});

// =====================================================
// 2. ISSUE NEW CHALLAN
// =====================================================
// API: POST /challans
// Purpose: Create a new challan entry in the database
app.post('/challans', async (req, res) => {
    try {
        const { vehicle_no, officer_id, violation_id, challan_date } = req.body;
        
        // Validate required fields
        if (!vehicle_no || !officer_id || !violation_id || !challan_date) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required: vehicle_no, officer_id, violation_id, challan_date'
            });
        }
        
        // Check if vehicle exists
        const vehicleCheck = await pool.execute(
            'SELECT * FROM Vehicle WHERE vehicle_no = ?',
            [vehicle_no]
        );
        
        if (vehicleCheck[0].length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Vehicle not found. Please register the vehicle first.'
            });
        }
        
        // Insert new challan
        const insertQuery = `
            INSERT INTO Challan (vehicle_no, officer_id, violation_id, challan_date, status)
            VALUES (?, ?, ?, ?, 'Unpaid')
        `;
        
        const [result] = await pool.execute(insertQuery, [
            vehicle_no, officer_id, violation_id, challan_date
        ]);
        
        // Get the complete challan details to return
        const challanId = result.insertId;
        const getNewChallan = `
            SELECT 
                c.challan_id,
                c.vehicle_no,
                v.owner_name,
                to.officer_name,
                vio.violation_type,
                vio.fine_amount,
                c.challan_date,
                c.status
            FROM Challan c
            JOIN Vehicle v ON c.vehicle_no = v.vehicle_no
            JOIN Traffic_Officer to ON c.officer_id = to.officer_id
            JOIN Violation vio ON c.violation_id = vio.violation_id
            WHERE c.challan_id = ?
        `;
        
        const [newChallan] = await pool.execute(getNewChallan, [challanId]);
        
        res.status(201).json({
            success: true,
            message: 'Challan issued successfully',
            data: newChallan[0]
        });
        
    } catch (error) {
        console.error('Error issuing challan:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// =====================================================
// 3. PROCESS CHALLAN PAYMENT
// =====================================================
// API: PUT /challans/:id/pay
// Purpose: Mark challan as paid and record payment details
app.put('/challans/:id/pay', async (req, res) => {
    try {
        const challanId = parseInt(req.params.id);
        const { payment_mode, amount } = req.body;
        
        // Validate input
        if (!payment_mode || !amount) {
            return res.status(400).json({
                success: false,
                message: 'Payment mode and amount are required'
            });
        }
        
        // Start database transaction
        const connection = await pool.getConnection();
        await connection.beginTransaction();
        
        try {
            // Check if challan exists and is unpaid
            const [challanCheck] = await connection.execute(
                'SELECT * FROM Challan WHERE challan_id = ? AND status = "Unpaid"',
                [challanId]
            );
            
            if (challanCheck.length === 0) {
                await connection.rollback();
                return res.status(404).json({
                    success: false,
                    message: 'Challan not found or already paid'
                });
            }
            
            // Update challan status to 'Paid'
            await connection.execute(
                'UPDATE Challan SET status = "Paid" WHERE challan_id = ?',
                [challanId]
            );
            
            // Insert payment record
            const paymentDate = new Date().toISOString().split('T')[0]; // Current date
            await connection.execute(
                'INSERT INTO Payment (challan_id, payment_date, payment_mode, amount) VALUES (?, ?, ?, ?)',
                [challanId, paymentDate, payment_mode, amount]
            );
            
            // Commit transaction
            await connection.commit();
            
            res.json({
                success: true,
                message: 'Payment processed successfully',
                data: {
                    challan_id: challanId,
                    payment_date: paymentDate,
                    payment_mode: payment_mode,
                    amount: amount
                }
            });
            
        } catch (error) {
            // Rollback transaction on error
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
        
    } catch (error) {
        console.error('Error processing payment:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// =====================================================
// 4. GET ALL OFFICERS (Helper API)
// =====================================================
// API: GET /officers
// Purpose: Get list of all traffic officers for dropdown/selection
app.get('/officers', async (req, res) => {
    try {
        const query = 'SELECT officer_id, officer_name, badge_no, station_name FROM Traffic_Officer ORDER BY officer_name';
        const [rows] = await pool.execute(query);
        
        res.json({
            success: true,
            data: rows
        });
        
    } catch (error) {
        console.error('Error fetching officers:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// =====================================================
// 5. GET ALL VIOLATIONS (Helper API)
// =====================================================
// API: GET /violations
// Purpose: Get list of all violations for dropdown/selection
app.get('/violations', async (req, res) => {
    try {
        const query = 'SELECT violation_id, violation_type, fine_amount FROM Violation ORDER BY fine_amount';
        const [rows] = await pool.execute(query);
        
        res.json({
            success: true,
            data: rows
        });
        
    } catch (error) {
        console.error('Error fetching violations:', error);
        res.status(500).json({
            success: false,
            message: 'Internal server error'
        });
    }
});

// =====================================================
// 6. REGISTER NEW VEHICLE (Helper API)
// =====================================================
// API: POST /vehicles
// Purpose: Register a new vehicle in the system
app.post('/vehicles', async (req, res) => {
    try {
        const { vehicle_no, owner_name, owner_address, owner_contact, vehicle_type } = req.body;
        
        // Validate required fields
        if (!vehicle_no || !owner_name || !owner_address || !owner_contact || !vehicle_type) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required'
            });
        }
        
        // Insert new vehicle
        const query = `
            INSERT INTO Vehicle (vehicle_no, owner_name, owner_address, owner_contact, vehicle_type)
            VALUES (?, ?, ?, ?, ?)
        `;
        
        await pool.execute(query, [vehicle_no, owner_name, owner_address, owner_contact, vehicle_type]);
        
        res.status(201).json({
            success: true,
            message: 'Vehicle registered successfully'
        });
        
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            res.status(409).json({
                success: false,
                message: 'Vehicle already exists'
            });
        } else {
            console.error('Error registering vehicle:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error'
            });
        }
    }
});

// =====================================================
// ERROR HANDLING MIDDLEWARE
// =====================================================
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'API endpoint not found'
    });
});

// =====================================================
// START SERVER
// =====================================================
async function startServer() {
    // Test database connection first
    const dbConnected = await testConnection();
    
    if (!dbConnected) {
        console.error('❌ Cannot start server: Database connection failed');
        process.exit(1);
    }
    
    // Start the server
    app.listen(PORT, () => {
        console.log(`\n🚀 Challan Management System API Server`);
        console.log(`✅ Server running on port ${PORT}`);
        console.log(`🌐 API URL: http://localhost:${PORT}`);
        console.log(`📊 Database: MySQL (${process.env.DB_NAME})`);
        console.log(`\n📋 Available Endpoints:`);
        console.log(`   GET  /                    - API health check`);
        console.log(`   GET  /challans/:vehicle   - Get challans for vehicle`);
        console.log(`   POST /challans            - Issue new challan`);
        console.log(`   PUT  /challans/:id/pay    - Process payment`);
        console.log(`   GET  /officers            - Get all officers`);
        console.log(`   GET  /violations          - Get all violations`);
        console.log(`   POST /vehicles            - Register new vehicle`);
        console.log(`\n💡 Ready to serve requests!`);
    });
}

// Start the server
startServer();
