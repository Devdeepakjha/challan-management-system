// =====================================================
// CHALLAN MANAGEMENT SYSTEM - EXPRESS SERVER (POSTGRESQL)
// =====================================================
// Main server file with all API endpoints
// Updated for PostgreSQL database

const express = require("express");
const cors = require("cors");
const { pool, testConnection } = require("./config/database");
require("dotenv").config();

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
app.get("/", (req, res) => {
  res.json({
    message: "Challan Management System API is running with PostgreSQL!",
    version: "1.0.0",
    database: "PostgreSQL",
    endpoints: [
      "GET /challans/:vehicle_no - Get challans for a vehicle",
      "POST /challans - Issue new challan",
      "PUT /challans/:id/pay - Process payment for challan",
      "GET /officers - Get all officers",
      "GET /violations - Get all violations",
    ],
  });
});

// =====================================================
// 1. GET CHALLANS FOR A SPECIFIC VEHICLE
// =====================================================
app.get("/challans/:vehicle_no", async (req, res) => {
  try {
    const { vehicle_no } = req.params;

    // SQL Query to get complete challan information
    const query = `
            SELECT 
                c.challan_id,
                c.vehicle_no,
                v.owner_name,
                v.owner_contact,
                t.officer_name,
                t.badge_no,
                vio.violation_type,
                vio.fine_amount,
                c.challan_date,
                c.status,
                p.payment_date,
                p.payment_mode
            FROM Challan c
            JOIN Vehicle v ON c.vehicle_no = v.vehicle_no
            JOIN Traffic_Officer t ON c.officer_id = t.officer_id
            JOIN Violation vio ON c.violation_id = vio.violation_id
            LEFT JOIN Payment p ON c.challan_id = p.challan_id
            WHERE c.vehicle_no = $1
            ORDER BY c.challan_date DESC
        `;

    const result = await pool.query(query, [vehicle_no]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No challans found for this vehicle number",
      });
    }

    res.json({
      success: true,
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching challans:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

// =====================================================
// 3. PROCESS CHALLAN PAYMENT
// =====================================================
// API: PUT /challans/:id/pay
// Purpose: Mark challan as paid and record payment details
app.put("/challans/:id/pay", async (req, res) => {
  try {
    const challanId = parseInt(req.params.id);
    const { payment_mode, amount } = req.body;

    // Validate input
    if (!payment_mode || !amount) {
      return res.status(400).json({
        success: false,
        message: "Payment mode and amount are required",
      });
    }

    // Start database transaction
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      // Check if challan exists and is unpaid
      const challanCheck = await client.query(
        "SELECT * FROM Challan WHERE challan_id = $1 AND status = $2",
        [challanId, "Unpaid"]
      );

      if (challanCheck.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          success: false,
          message: "Challan not found or already paid",
        });
      }

      // Update challan status to 'Paid'
      await client.query(
        "UPDATE Challan SET status = $1 WHERE challan_id = $2",
        ["Paid", challanId]
      );

      // Insert payment record
      const paymentDate = new Date().toISOString().split("T")[0]; // Current date
      await client.query(
        "INSERT INTO Payment (challan_id, payment_date, payment_mode, amount) VALUES ($1, $2, $3, $4)",
        [challanId, paymentDate, payment_mode, amount]
      );

      // Commit transaction
      await client.query("COMMIT");

      res.json({
        success: true,
        message: "Payment processed successfully",
        data: {
          challan_id: challanId,
          payment_date: paymentDate,
          payment_mode: payment_mode,
          amount: amount,
        },
      });
    } catch (error) {
      // Rollback transaction on error
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("Error processing payment:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

// =====================================================
// 4. GET ALL OFFICERS (Helper API)
// =====================================================
// API: GET /officers
// Purpose: Get list of all traffic officers for dropdown/selection
app.get("/officers", async (req, res) => {
  try {
    const query =
      "SELECT officer_id, officer_name, badge_no, station_name FROM Traffic_Officer ORDER BY officer_name";
    const result = await pool.query(query);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching officers:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

// =====================================================
// 5. GET ALL VIOLATIONS (Helper API)
// =====================================================
// API: GET /violations
// Purpose: Get list of all violations for dropdown/selection
app.get("/violations", async (req, res) => {
  try {
    const query =
      "SELECT violation_id, violation_type, fine_amount FROM Violation ORDER BY fine_amount";
    const result = await pool.query(query);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching violations:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

// =====================================================
// 6. REGISTER NEW VEHICLE (Helper API)
// =====================================================
// API: POST /vehicles
// Purpose: Register a new vehicle in the system
app.post("/vehicles", async (req, res) => {
  try {
    const {
      vehicle_no,
      owner_name,
      owner_address,
      owner_contact,
      vehicle_type,
    } = req.body;

    // Validate required fields
    if (
      !vehicle_no ||
      !owner_name ||
      !owner_address ||
      !owner_contact ||
      !vehicle_type
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // Insert new vehicle
    const query = `
            INSERT INTO Vehicle (vehicle_no, owner_name, owner_address, owner_contact, vehicle_type)
            VALUES ($1, $2, $3, $4, $5)
        `;

    await pool.query(query, [
      vehicle_no,
      owner_name,
      owner_address,
      owner_contact,
      vehicle_type,
    ]);

    res.status(201).json({
      success: true,
      message: "Vehicle registered successfully",
    });
  } catch (error) {
    if (error.code === "23505") {
      // PostgreSQL unique violation error code
      res.status(409).json({
        success: false,
        message: "Vehicle already exists",
      });
    } else {
      console.error("Error registering vehicle:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error",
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
    message: "API endpoint not found",
  });
});

// =====================================================
// START SERVER
// =====================================================
async function startServer() {
  // Test database connection first
  const dbConnected = await testConnection();

  if (!dbConnected) {
    console.error(
      "❌ Cannot start server: PostgreSQL database connection failed"
    );
    process.exit(1);
  }

  // Start the server
  app.listen(PORT, () => {
    console.log(`\n🚀 Challan Management System API Server`);
    console.log(`✅ Server running on port ${PORT}`);
    console.log(`🌐 API URL: http://localhost:${PORT}`);
    console.log(`🐘 Database: PostgreSQL (${process.env.DB_NAME})`);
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
