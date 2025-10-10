// =====================================================
// NAVIGATION BAR COMPONENT
// =====================================================
// Clean navigation bar with Indian government theme

import React from 'react';
import { Link } from 'react-router-dom';

function Navbar() {
    return (
        <nav className="navbar navbar-expand-lg navbar-custom">
            <div className="container">
                {/* Brand/Logo */}
                <Link className="navbar-brand d-flex align-items-center" to="/">
                    <div className="govt-emblem"></div>
                    <span style={{color: '#000080', fontWeight: 'bold'}}>
                        Traffic Police - Challan Management
                    </span>
                </Link>
                
                {/* Mobile menu toggle button */}
                <button 
                    className="navbar-toggler" 
                    type="button" 
                    data-bs-toggle="collapse" 
                    data-bs-target="#navbarNav"
                >
                    <span className="navbar-toggler-icon"></span>
                </button>
                
                {/* Navigation Links */}
                <div className="collapse navbar-collapse" id="navbarNav">
                    <ul className="navbar-nav ms-auto">
                        <li className="nav-item">
                            <Link className="nav-link" to="/">
                                🏠 Home
                            </Link>
                        </li>
                        <li className="nav-item">
                            <Link className="nav-link" to="/officer">
                                👮 Issue Challan
                            </Link>
                        </li>
                        <li className="nav-item">
                            <Link className="nav-link" to="/payment">
                                💳 Pay Challan
                            </Link>
                        </li>
                    </ul>
                </div>
            </div>
        </nav>
    );
}

export default Navbar;
