// =====================================================
// HOME PAGE COMPONENT
// =====================================================
// Welcome page with challan search functionality
// Clean UI for citizens to search their challans

import React, { useState } from 'react';
import axios from 'axios';

function HomePage() {
    // State management for search functionality
    const [vehicleNo, setVehicleNo] = useState('');
    const [challans, setChallans] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [searched, setSearched] = useState(false);

    // API base URL
    const API_BASE = 'http://localhost:5000';

    // Handle challan search
    const handleSearch = async (e) => {
        e.preventDefault();
        
        if (!vehicleNo.trim()) {
            setError('Please enter a vehicle number');
            return;
        }

        setLoading(true);
        setError('');
        setSearched(true);
        
        try {
            const response = await axios.get(`${API_BASE}/challans/${vehicleNo}`);
            setChallans(response.data.data || []);
        } catch (error) {
            if (error.response?.status === 404) {
                setChallans([]);
                setError('No challans found for this vehicle number');
            } else {
                setError('Error fetching challans. Please try again.');
            }
            console.error('Search error:', error);
        } finally {
            setLoading(false);
        }
    };

    // Format date for display
    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString('en-IN');
    };

    return (
        <div>
            {/* Hero Section */}
            <section className="hero-section text-center">
                <div className="container">
                    <h1>🚨 Traffic Challan Management System</h1>
                    <p className="lead">
                        Government of India | Ministry of Road Transport and Highways
                    </p>
                    <p>
                        Check your traffic violations and pay challans online. 
                        Enter your vehicle number below to get started.
                    </p>
                </div>
            </section>

            <div className="container my-5">
                {/* Search Section */}
                <div className="row justify-content-center">
                    <div className="col-lg-8">
                        <div className="card card-custom">
                            <div className="card-header card-header-saffron">
                                <h4 className="mb-0">🔍 Search Challans by Vehicle Number</h4>
                            </div>
                            <div className="card-body">
                                <form onSubmit={handleSearch}>
                                    <div className="row">
                                        <div className="col-md-8 mb-3">
                                            <label htmlFor="vehicleNo" className="form-label">
                                                Vehicle Number (e.g., MH01AB1234)
                                            </label>
                                            <input
                                                type="text"
                                                className="form-control"
                                                id="vehicleNo"
                                                value={vehicleNo}
                                                onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                                                placeholder="Enter vehicle number"
                                                style={{ textTransform: 'uppercase' }}
                                            />
                                        </div>
                                        <div className="col-md-4 mb-3 d-flex align-items-end">
                                            <button 
                                                type="submit" 
                                                className="btn btn-saffron w-100"
                                                disabled={loading}
                                            >
                                                {loading ? (
                                                    <>
                                                        <span className="spinner-border spinner-border-sm me-2"></span>
                                                        Searching...
                                                    </>
                                                ) : (
                                                    '🔍 Search Challans'
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </form>

                                {/* Error Message */}
                                {error && (
                                    <div className="alert alert-danger mt-3">
                                        <strong>❌ {error}</strong>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Results Section */}
                {searched && !loading && (
                    <div className="row mt-4">
                        <div className="col-12">
                            {challans.length > 0 ? (
                                <div className="card card-custom">
                                    <div className="card-header card-header-green">
                                        <h4 className="mb-0">
                                            📋 Challans for Vehicle: {vehicleNo} ({challans.length} found)
                                        </h4>
                                    </div>
                                    <div className="card-body">
                                        <div className="table-responsive">
                                            <table className="table table-custom">
                                                <thead>
                                                    <tr>
                                                        <th>Challan ID</th>
                                                        <th>Owner</th>
                                                        <th>Violation</th>
                                                        <th>Fine Amount</th>
                                                        <th>Date</th>
                                                        <th>Officer</th>
                                                        <th>Status</th>
                                                        <th>Payment Details</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {challans.map((challan) => (
                                                        <tr key={challan.challan_id}>
                                                            <td><strong>#{challan.challan_id}</strong></td>
                                                            <td>
                                                                <div>{challan.owner_name}</div>
                                                                <small className="text-muted">{challan.owner_contact}</small>
                                                            </td>
                                                            <td>{challan.violation_type}</td>
                                                            <td>
                                                                <strong>₹{challan.fine_amount}</strong>
                                                            </td>
                                                            <td>{formatDate(challan.challan_date)}</td>
                                                            <td>
                                                                <div>{challan.officer_name}</div>
                                                                <small className="text-muted">Badge: {challan.badge_no}</small>
                                                            </td>
                                                            <td>
                                                                <span className={`badge ${
                                                                    challan.status === 'Paid' ? 'badge-paid' : 'badge-unpaid'
                                                                }`}>
                                                                    {challan.status === 'Paid' ? '✅ Paid' : '❌ Unpaid'}
                                                                </span>
                                                            </td>
                                                            <td>
                                                                {challan.payment_date ? (
                                                                    <div>
                                                                        <div><strong>{formatDate(challan.payment_date)}</strong></div>
                                                                        <small>{challan.payment_mode}</small>
                                                                    </div>
                                                                ) : (
                                                                    <span className="text-muted">Not Paid</span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>

                                        {/* Summary Section */}
                                        <div className="row mt-4">
                                            <div className="col-md-6">
                                                <div className="alert alert-saffron">
                                                    <h6>📊 Summary</h6>
                                                    <p className="mb-1">Total Challans: <strong>{challans.length}</strong></p>
                                                    <p className="mb-1">Paid: <strong>{challans.filter(c => c.status === 'Paid').length}</strong></p>
                                                    <p className="mb-0">Pending: <strong>{challans.filter(c => c.status === 'Unpaid').length}</strong></p>
                                                </div>
                                            </div>
                                            <div className="col-md-6">
                                                <div className="alert alert-green">
                                                    <h6>💰 Amount Summary</h6>
                                                    <p className="mb-1">Total Amount: <strong>₹{challans.reduce((sum, c) => sum + parseFloat(c.fine_amount), 0)}</strong></p>
                                                    <p className="mb-1">Paid: <strong>₹{challans.filter(c => c.status === 'Paid').reduce((sum, c) => sum + parseFloat(c.fine_amount), 0)}</strong></p>
                                                    <p className="mb-0">Pending: <strong>₹{challans.filter(c => c.status === 'Unpaid').reduce((sum, c) => sum + parseFloat(c.fine_amount), 0)}</strong></p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Action Buttons */}
                                        {challans.some(c => c.status === 'Unpaid') && (
                                            <div className="text-center mt-3">
                                                <a href="/payment" className="btn btn-green btn-lg">
                                                    💳 Pay Pending Challans
                                                </a>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <div className="card card-custom">
                                    <div className="card-body text-center">
                                        <div className="py-4">
                                            <h4>✅ No Challans Found</h4>
                                            <p className="text-muted">
                                                Great news! No traffic violations found for vehicle number <strong>{vehicleNo}</strong>.
                                                Keep following traffic rules and drive safely!
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Information Section */}
                <div className="row mt-5">
                    <div className="col-md-4">
                        <div className="card card-custom h-100">
                            <div className="card-body text-center">
                                <h5>🎯 Quick Search</h5>
                                <p>Enter your vehicle number to instantly check all challans issued against your vehicle.</p>
                            </div>
                        </div>
                    </div>
                    <div className="col-md-4">
                        <div className="card card-custom h-100">
                            <div className="card-body text-center">
                                <h5>💳 Easy Payment</h5>
                                <p>Pay your challans online using UPI, cards, or net banking. Quick and secure.</p>
                            </div>
                        </div>
                    </div>
                    <div className="col-md-4">
                        <div className="card card-custom h-100">
                            <div className="card-body text-center">
                                <h5>📱 Digital Receipt</h5>
                                <p>Get instant digital receipts for all payments. No need to carry physical documents.</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default HomePage;
