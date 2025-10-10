// =====================================================
// CHALLAN MANAGEMENT SYSTEM - REACT APP
// =====================================================
// Main App component with routing and Indian government theme
// Clean, simple UI with saffron/white/green color scheme

import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './App.css';

// Import Components
import Navbar from './components/Navbar';
import HomePage from './pages/HomePage';
import OfficerPage from './pages/OfficerPage';
import PaymentPage from './pages/PaymentPage';

function App() {
  return (
    <Router>
      <div className="App">
        {/* Navigation Bar */}
        <Navbar />
        
        {/* Main Content */}
        <div className="container-fluid">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/officer" element={<OfficerPage />} />
            <Route path="/payment" element={<PaymentPage />} />
          </Routes>
        </div>
        
        {/* Footer */}
        <footer className="footer bg-dark text-light text-center py-3 mt-5">
          <div className="container">
            <p>&copy; 2024 Traffic Police Department | Government of India</p>
            <p className="mb-0">
              <small>Developed for DBMS Project - Challan Management System</small>
            </p>
          </div>
        </footer>
      </div>
    </Router>
  );
}

export default App;
