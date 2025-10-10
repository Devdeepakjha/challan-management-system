// =====================================================
// PAYMENT PAGE COMPONENT
// =====================================================
// Page for processing challan payments
// Search and pay for unpaid challans

import React, { useState } from 'react';
import axios from 'axios';

function PaymentPage() {
    // State management
    const [vehicleNo, setVehicleNo] = useState('');
    const [unpaidChallans, setUnpaidChallans] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [searched, setSearched] = useState(false);
    const [paymentLoading, setPaymentLoading] = useState({});
    const [paymentSuccess, setPaymentSuccess] = useState({});

    // API base URL
    const API_BASE = 'http://localhost:5000';

    // Search for unpaid challans
    const handleSearch = async (e) => {
        e.preventDefault();
        
        if (!vehicleNo.trim()) {
            setError('Please enter a vehicle number');
            return;
        }

        setLoading(true);
        setError('');
        setSearched(true);
        setPaymentSuccess({});
        
        try {
            const response = await axios.get(`${API_BASE}/challans/${vehicleNo}`);
            const allChallans = response.data.data || [];
            
            // Filter only unpaid challans
            const unpaid = allChallans.filter(challan => challan.status === 'Unpaid');
            setUnpaidChallans(unpaid);
            
            if (unpaid.length === 0 && allChallans.length > 0) {
                setError('Great news! All challans for this vehicle have been paid.');
            } else if (unpaid.length === 0) {
                setError('No unpaid challans found for this vehicle number');
            }
            
        } catch (error) {
            if (error.response?.status === 404) {
                setUnpaidChallans([]);
                setError('No challans found for this vehicle number');
            } else {
                setError('Error fetching challans. Please try again.');
            }
            console.error('Search error:', error);
        } finally {
            setLoading(false);
        }
    };

    // Process payment for a specific challan
    const handlePayment = async (challanId, amount, paymentMode = 'Online') => {
        setPaymentLoading(prev => ({ ...prev, [challanId]: true }));
        
        try {
            const response = await axios.put(`${API_BASE}/challans/${challanId}/pay`, {
                payment_mode: paymentMode,
                amount: amount
            });
            
            // Mark payment as successful
            setPaymentSuccess(prev => ({ 
                ...prev, 
                [challanId]: `Payment of ₹${amount} successful!` 
            }));
            
            // Remove the paid challan from unpaid list
            setUnpaidChallans(prev => prev.filter(challan => challan.challan_id !== challanId));
            
            // Show success message
            setTimeout(() => {
                setPaymentSuccess(prev => ({ ...prev, [challanId]: '' }));
            }, 5000);
            
        } catch (error) {
            setError(`Payment failed for Challan #${challanId}. Please try again.`);
            console.error('Payment error:', error);
        } finally {
            setPaymentLoading(prev => ({ ...prev, [challanId]: false }));
        }
    };

    // Format date for display
    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString('en-IN');
    };

    // Calculate total pending amount
    const totalPendingAmount = unpaidChallans.reduce((sum, challan) => sum + parseFloat(challan.fine_amount), 0);

    return (
        <div className="container my-5">
            {/* Page Header */}
            <div className="row">
                <div className="col-12">
                    <div className="card card-custom">
                        <div className="card-header card-header-green text-center">
                            <h2>💳 Challan Payment Portal</h2>
                            <p className="mb-0">Pay your traffic violation challans online - Quick, Safe, and Secure</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Search Section */}
            <div className="row justify-content-center mt-4">
                <div className="col-lg-8">
                    <div className="card card-custom">
                        <div className="card-header card-header-saffron">
                            <h4 className="mb-0">🔍 Find Unpaid Challans</h4>
                        </div>
                        <div className="card-body">
                            <form onSubmit={handleSearch}>
                                <div className="row">
                                    <div className="col-md-8 mb-3">
                                        <label htmlFor="vehicleNo" className="form-label">
                                            <strong>Vehicle Number (e.g., MH01AB1234)</strong>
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
                                                '🔍 Find Challans'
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

            {/* Unpaid Challans Section */}
            {searched && !loading && unpaidChallans.length > 0 && (
                <div className="row mt-4">
                    <div className="col-12">
                        <div className="card card-custom">
                            <div className="card-header card-header-green">
                                <div className="row align-items-center">
                                    <div className="col-md-8">
                                        <h4 className="mb-0">💰 Unpaid Challans for {vehicleNo}</h4>
                                        <small>Total Pending: <strong>₹{totalPendingAmount}</strong> ({unpaidChallans.length} challans)</small>
                                    </div>
                                    <div className="col-md-4 text-end">
                                        <button 
                                            className="btn btn-navy btn-lg"
                                            onClick={() => {
                                                unpaidChallans.forEach(challan => {
                                                    if (!paymentLoading[challan.challan_id]) {
                                                        handlePayment(challan.challan_id, challan.fine_amount, 'UPI');
                                                    }
                                                });
                                            }}
                                        >
                                            💳 Pay All (₹{totalPendingAmount})
                                        </button>
                                    </div>
                                </div>
                            </div>
                            <div className="card-body">
                                <div className="table-responsive">
                                    <table className="table table-custom">
                                        <thead>
                                            <tr>
                                                <th>Challan Details</th>
                                                <th>Violation</th>
                                                <th>Officer</th>
                                                <th>Fine Amount</th>
                                                <th>Action</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {unpaidChallans.map((challan) => (
                                                <tr key={challan.challan_id}>
                                                    <td>
                                                        <div>
                                                            <strong>Challan #{challan.challan_id}</strong>
                                                        </div>
                                                        <small className="text-muted">
                                                            Date: {formatDate(challan.challan_date)}
                                                        </small>
                                                        <br />
                                                        <small className="text-muted">
                                                            Owner: {challan.owner_name}
                                                        </small>
                                                    </td>
                                                    <td>
                                                        <div>{challan.violation_type}</div>
                                                        <small className="text-danger">Status: Unpaid</small>
                                                    </td>
                                                    <td>
                                                        <div>{challan.officer_name}</div>
                                                        <small className="text-muted">Badge: {challan.badge_no}</small>
                                                    </td>
                                                    <td>
                                                        <h5 className="text-danger mb-0">₹{challan.fine_amount}</h5>
                                                    </td>
                                                    <td>
                                                        {paymentSuccess[challan.challan_id] ? (
                                                            <div className="alert alert-green py-2 mb-0">
                                                                <small>✅ {paymentSuccess[challan.challan_id]}</small>
                                                            </div>
                                                        ) : (
                                                            <div className="btn-group-vertical d-grid gap-1">
                                                                <button
                                                                    className="btn btn-green btn-sm"
                                                                    onClick={() => handlePayment(challan.challan_id, challan.fine_amount, 'UPI')}
                                                                    disabled={paymentLoading[challan.challan_id]}
                                                                >
                                                                    {paymentLoading[challan.challan_id] ? (
                                                                        <>
                                                                            <span className="spinner-border spinner-border-sm me-1"></span>
                                                                            Processing...
                                                                        </>
                                                                    ) : (
                                                                        '📱 Pay via UPI'
                                                                    )}
                                                                </button>
                                                                <button
                                                                    className="btn btn-saffron btn-sm"
                                                                    onClick={() => handlePayment(challan.challan_id, challan.fine_amount, 'Card')}
                                                                    disabled={paymentLoading[challan.challan_id]}
                                                                >
                                                                    💳 Pay via Card
                                                                </button>
                                                                <button
                                                                    className="btn btn-navy btn-sm"
                                                                    onClick={() => handlePayment(challan.challan_id, challan.fine_amount, 'Online')}
                                                                    disabled={paymentLoading[challan.challan_id]}
                                                                >
                                                                    🌐 Net Banking
                                                                </button>
                                                            </div>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Payment Methods Info */}
                                <div className="row mt-4">
                                    <div className="col-12">
                                        <div className="alert alert-saffron">
                                            <h6>💡 Payment Options Available:</h6>
                                            <div className="row">
                                                <div className="col-md-4">
                                                    <strong>📱 UPI Payment:</strong>
                                                    <br />
                                                    <small>PhonePe, GooglePay, Paytm, BHIM</small>
                                                </div>
                                                <div className="col-md-4">
                                                    <strong>💳 Card Payment:</strong>
                                                    <br />
                                                    <small>Debit/Credit Cards (Visa, Mastercard, RuPay)</small>
                                                </div>
                                                <div className="col-md-4">
                                                    <strong>🌐 Net Banking:</strong>
                                                    <br />
                                                    <small>All major banks supported</small>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* No Unpaid Challans Message */}
            {searched && !loading && unpaidChallans.length === 0 && !error && (
                <div className="row mt-4">
                    <div className="col-12">
                        <div className="card card-custom">
                            <div className="card-body text-center py-5">
                                <h3>🎉 All Clear!</h3>
                                <p className="text-muted">
                                    No pending challans found for vehicle <strong>{vehicleNo}</strong>.
                                    <br />
                                    You're all set! Keep following traffic rules.
                                </p>
                                <a href="/" className="btn btn-green">
                                    🏠 Back to Home
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Information Cards */}
            <div className="row mt-5">
                <div className="col-md-4">
                    <div className="card card-custom h-100">
                        <div className="card-body text-center">
                            <h5>🔒 Secure Payment</h5>
                            <p>All payments are processed through secure government-approved payment gateways with 256-bit SSL encryption.</p>
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div className="card card-custom h-100">
                        <div className="card-body text-center">
                            <h5>📧 Instant Receipt</h5>
                            <p>Get instant payment confirmation and digital receipt via SMS and email immediately after successful payment.</p>
                        </div>
                    </div>
                </div>
                <div className="col-md-4">
                    <div className="card card-custom h-100">
                        <div className="card-body text-center">
                            <h5>📞 24/7 Support</h5>
                            <p>Need help? Our customer support team is available 24/7 to assist you with payment-related queries.</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Helpline */}
            <div className="row mt-4">
                <div className="col-12">
                    <div className="card card-custom">
                        <div className="card-body text-center">
                            <h5>🆘 Need Help?</h5>
                            <p className="mb-2">
                                <strong>Payment Helpline:</strong> 1800-XXX-XXXX (Toll Free)
                                <span className="mx-3">|</span>
                                <strong>Email:</strong> payment.support@trafficpolice.gov.in
                            </p>
                            <small className="text-muted">
                                Available 24x7 | Response time: Within 2 hours
                            </small>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default PaymentPage;
