// =====================================================
// OFFICER PAGE COMPONENT  
// =====================================================
// Page for traffic officers to issue new challans
// Clean form with dropdowns and validation

import React, { useState, useEffect } from 'react';
import axios from 'axios';

function OfficerPage() {
    // State management for form
    const [formData, setFormData] = useState({
        vehicle_no: '',
        officer_id: '',
        violation_id: '',
        challan_date: new Date().toISOString().split('T')[0] // Today's date
    });
    
    // State for dropdown options
    const [officers, setOfficers] = useState([]);
    const [violations, setViolations] = useState([]);
    
    // State for UI feedback
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState('');
    const [error, setError] = useState('');
    const [showRegisterForm, setShowRegisterForm] = useState(false);

    // API base URL
    const API_BASE = 'http://localhost:5000';

    // Load officers and violations on component mount
    useEffect(() => {
        loadOfficers();
        loadViolations();
    }, []);

    // Fetch all officers for dropdown
    const loadOfficers = async () => {
        try {
            const response = await axios.get(`${API_BASE}/officers`);
            setOfficers(response.data.data || []);
        } catch (error) {
            console.error('Error loading officers:', error);
        }
    };

    // Fetch all violations for dropdown
    const loadViolations = async () => {
        try {
            const response = await axios.get(`${API_BASE}/violations`);
            setViolations(response.data.data || []);
        } catch (error) {
            console.error('Error loading violations:', error);
        }
    };

    // Handle form input changes
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    // Handle form submission
    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');

        // Basic validation
        if (!formData.vehicle_no || !formData.officer_id || !formData.violation_id) {
            setError('All fields are required');
            setLoading(false);
            return;
        }

        try {
            const response = await axios.post(`${API_BASE}/challans`, formData);
            const challanData = response.data.data;
            
            setSuccess(`✅ Challan issued successfully! 
                       Challan ID: #${challanData.challan_id} 
                       Vehicle: ${challanData.vehicle_no} 
                       Fine: ₹${challanData.fine_amount}`);
            
            // Reset form
            setFormData({
                vehicle_no: '',
                officer_id: '',
                violation_id: '',
                challan_date: new Date().toISOString().split('T')[0]
            });

        } catch (error) {
            if (error.response?.status === 404) {
                setError('Vehicle not found. Please register the vehicle first or check the vehicle number.');
            } else {
                setError('Error issuing challan. Please try again.');
            }
            console.error('Submit error:', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="container my-5">
            {/* Page Header */}
            <div className="row">
                <div className="col-12">
                    <div className="card card-custom">
                        <div className="card-header card-header-saffron text-center">
                            <h2>👮 Traffic Officer Portal - Issue Challan</h2>
                            <p className="mb-0">Issue traffic violation challans for registered vehicles</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="row justify-content-center mt-4">
                <div className="col-lg-8">
                    {/* Challan Issue Form */}
                    <div className="card card-custom">
                        <div className="card-header card-header-green">
                            <h4 className="mb-0">📝 New Challan Details</h4>
                        </div>
                        <div className="card-body">
                            <form onSubmit={handleSubmit}>
                                {/* Vehicle Number */}
                                <div className="row mb-3">
                                    <div className="col-md-6">
                                        <label htmlFor="vehicle_no" className="form-label">
                                            <strong>🚗 Vehicle Number *</strong>
                                        </label>
                                        <input
                                            type="text"
                                            className="form-control"
                                            id="vehicle_no"
                                            name="vehicle_no"
                                            value={formData.vehicle_no}
                                            onChange={handleInputChange}
                                            placeholder="e.g., MH01AB1234"
                                            style={{ textTransform: 'uppercase' }}
                                            required
                                        />
                                        <small className="form-text text-muted">
                                            Enter the complete vehicle registration number
                                        </small>
                                    </div>

                                    {/* Challan Date */}
                                    <div className="col-md-6">
                                        <label htmlFor="challan_date" className="form-label">
                                            <strong>📅 Violation Date *</strong>
                                        </label>
                                        <input
                                            type="date"
                                            className="form-control"
                                            id="challan_date"
                                            name="challan_date"
                                            value={formData.challan_date}
                                            onChange={handleInputChange}
                                            required
                                        />
                                    </div>
                                </div>

                                {/* Officer Selection */}
                                <div className="row mb-3">
                                    <div className="col-md-6">
                                        <label htmlFor="officer_id" className="form-label">
                                            <strong>👮 Issuing Officer *</strong>
                                        </label>
                                        <select
                                            className="form-select"
                                            id="officer_id"
                                            name="officer_id"
                                            value={formData.officer_id}
                                            onChange={handleInputChange}
                                            required
                                        >
                                            <option value="">Select Officer</option>
                                            {officers.map(officer => (
                                                <option key={officer.officer_id} value={officer.officer_id}>
                                                    {officer.officer_name} (Badge: {officer.badge_no}) - {officer.station_name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Violation Selection */}
                                    <div className="col-md-6">
                                        <label htmlFor="violation_id" className="form-label">
                                            <strong>⚠️ Traffic Violation *</strong>
                                        </label>
                                        <select
                                            className="form-select"
                                            id="violation_id"
                                            name="violation_id"
                                            value={formData.violation_id}
                                            onChange={handleInputChange}
                                            required
                                        >
                                            <option value="">Select Violation</option>
                                            {violations.map(violation => (
                                                <option key={violation.violation_id} value={violation.violation_id}>
                                                    {violation.violation_type} - ₹{violation.fine_amount}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>

                                {/* Submit Button */}
                                <div className="text-center">
                                    <button 
                                        type="submit" 
                                        className="btn btn-saffron btn-lg"
                                        disabled={loading}
                                    >
                                        {loading ? (
                                            <>
                                                <span className="spinner-border spinner-border-sm me-2"></span>
                                                Issuing Challan...
                                            </>
                                        ) : (
                                            '📝 Issue Challan'
                                        )}
                                    </button>
                                </div>
                            </form>

                            {/* Success Message */}
                            {success && (
                                <div className="alert alert-green mt-4">
                                    <div className="text-center">
                                        <h5>🎉 Challan Issued Successfully!</h5>
                                        <p className="mb-0" style={{ whiteSpace: 'pre-line' }}>{success}</p>
                                    </div>
                                </div>
                            )}

                            {/* Error Message */}
                            {error && (
                                <div className="alert alert-danger mt-4">
                                    <strong>❌ {error}</strong>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="row mt-4">
                        <div className="col-md-6">
                            <div className="card card-custom h-100">
                                <div className="card-body text-center">
                                    <h5>🔍 Search Vehicle</h5>
                                    <p>Check existing challans for a vehicle before issuing new ones</p>
                                    <a href="/" className="btn btn-navy">Search Challans</a>
                                </div>
                            </div>
                        </div>
                        <div className="col-md-6">
                            <div className="card card-custom h-100">
                                <div className="card-body text-center">
                                    <h5>🆕 Register Vehicle</h5>
                                    <p>Register a new vehicle if not found in the system</p>
                                    <button className="btn btn-green" onClick={() => setShowRegisterForm(!showRegisterForm)}>
                                        Register Vehicle
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Vehicle Registration Form (collapsed by default) */}
                    {showRegisterForm && (
                        <VehicleRegistrationForm 
                            onSuccess={() => {
                                setShowRegisterForm(false);
                                setSuccess('Vehicle registered successfully! You can now issue challans for this vehicle.');
                            }}
                        />
                    )}

                </div>
            </div>

            {/* Statistics Section */}
            <div className="row mt-5">
                <div className="col-12">
                    <div className="card card-custom">
                        <div className="card-header card-header-green">
                            <h4 className="mb-0">📊 Available Violations & Fines</h4>
                        </div>
                        <div className="card-body">
                            <div className="table-responsive">
                                <table className="table table-custom">
                                    <thead>
                                        <tr>
                                            <th>Violation Type</th>
                                            <th>Fine Amount</th>
                                            <th>Severity</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {violations.map(violation => (
                                            <tr key={violation.violation_id}>
                                                <td>{violation.violation_type}</td>
                                                <td><strong>₹{violation.fine_amount}</strong></td>
                                                <td>
                                                    <span className={`badge ${
                                                        violation.fine_amount >= 1000 ? 'bg-danger' :
                                                        violation.fine_amount >= 500 ? 'bg-warning' : 'bg-success'
                                                    }`}>
                                                        {violation.fine_amount >= 1000 ? 'High' :
                                                         violation.fine_amount >= 500 ? 'Medium' : 'Low'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

// Vehicle Registration Component (for new vehicles)
function VehicleRegistrationForm({ onSuccess }) {
    const [vehicleData, setVehicleData] = useState({
        vehicle_no: '',
        owner_name: '',
        owner_address: '',
        owner_contact: '',
        vehicle_type: ''
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const API_BASE = 'http://localhost:5000';

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setVehicleData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        try {
            await axios.post(`${API_BASE}/vehicles`, vehicleData);
            onSuccess();
            setVehicleData({
                vehicle_no: '',
                owner_name: '',
                owner_address: '',
                owner_contact: '',
                vehicle_type: ''
            });
        } catch (error) {
            setError('Error registering vehicle. Please check all details and try again.');
            console.error('Registration error:', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="card card-custom mt-4">
            <div className="card-header card-header-navy">
                <h5 className="mb-0">🚗 Register New Vehicle</h5>
            </div>
            <div className="card-body">
                <form onSubmit={handleSubmit}>
                    <div className="row">
                        <div className="col-md-6 mb-3">
                            <label className="form-label">Vehicle Number *</label>
                            <input
                                type="text"
                                className="form-control"
                                name="vehicle_no"
                                value={vehicleData.vehicle_no}
                                onChange={handleInputChange}
                                style={{ textTransform: 'uppercase' }}
                                required
                            />
                        </div>
                        <div className="col-md-6 mb-3">
                            <label className="form-label">Owner Name *</label>
                            <input
                                type="text"
                                className="form-control"
                                name="owner_name"
                                value={vehicleData.owner_name}
                                onChange={handleInputChange}
                                required
                            />
                        </div>
                    </div>
                    
                    <div className="row">
                        <div className="col-md-6 mb-3">
                            <label className="form-label">Contact Number *</label>
                            <input
                                type="tel"
                                className="form-control"
                                name="owner_contact"
                                value={vehicleData.owner_contact}
                                onChange={handleInputChange}
                                required
                            />
                        </div>
                        <div className="col-md-6 mb-3">
                            <label className="form-label">Vehicle Type *</label>
                            <select
                                className="form-select"
                                name="vehicle_type"
                                value={vehicleData.vehicle_type}
                                onChange={handleInputChange}
                                required
                            >
                                <option value="">Select Type</option>
                                <option value="Car">Car</option>
                                <option value="Bike">Bike</option>
                                <option value="Truck">Truck</option>
                                <option value="Bus">Bus</option>
                                <option value="Auto">Auto</option>
                            </select>
                        </div>
                    </div>

                    <div className="mb-3">
                        <label className="form-label">Owner Address *</label>
                        <textarea
                            className="form-control"
                            name="owner_address"
                            value={vehicleData.owner_address}
                            onChange={handleInputChange}
                            rows="2"
                            required
                        ></textarea>
                    </div>

                    {error && (
                        <div className="alert alert-danger">
                            <strong>❌ {error}</strong>
                        </div>
                    )}

                    <div className="text-center">
                        <button type="submit" className="btn btn-navy" disabled={loading}>
                            {loading ? 'Registering...' : '✅ Register Vehicle'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}


export default OfficerPage;
