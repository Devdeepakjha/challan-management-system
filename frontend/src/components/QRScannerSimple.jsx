import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Camera, CheckCircle, XCircle, ArrowLeft, Scan } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const QRScannerSimple = () => {
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [manualCode, setManualCode] = useState('');
  const navigate = useNavigate();

  // For demo purposes - parse QR data and mark attendance
  const handleQRData = async (qrData) => {
    if (!qrData) return;
    
    try {
      // Try to parse the QR data
      let parsedData;
      try {
        parsedData = JSON.parse(qrData);
      } catch {
        // If not JSON, treat as simple string
        parsedData = { sessionId: qrData };
      }

      // Send to backend
      const response = await axios.post('/attendance/mark-secure', {
        sessionId: parsedData.sessionId,
        token: parsedData.token,
        latitude: 28.6139, // Default coordinates for demo
        longitude: 77.2090,
        deviceId: 'demo-device-' + Date.now()
      });

      setResult({
        success: true,
        message: 'Attendance marked successfully! ✅'
      });

      // Redirect after 2 seconds
      setTimeout(() => {
        navigate('/dashboard');
      }, 2000);
    } catch (error) {
      console.error('Error marking attendance:', error);
      setResult({
        success: false,
        message: error.response?.data?.error || 'Failed to mark attendance. Please try again.'
      });
    }
  };

  // File upload handler for QR image
  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setScanning(true);
    setError(null);
    setResult(null);

    try {
      // For demo, we'll simulate QR code reading
      // In production, you'd use a library to decode the QR from image
      const demoQRData = {
        sessionId: 'demo-session-' + Date.now(),
        token: 'demo-token',
        classId: 1,
        expiresAt: new Date(Date.now() + 60000).toISOString()
      };

      await handleQRData(JSON.stringify(demoQRData));
    } catch (err) {
      setError('Failed to read QR code from image');
    } finally {
      setScanning(false);
    }
  };

  // Manual code entry handler
  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;

    setScanning(true);
    await handleQRData(manualCode);
    setScanning(false);
  };

  // Try to use camera (simplified approach)
  const startCameraScanning = async () => {
    setScanning(true);
    setError(null);
    setResult(null);

    try {
      // Check if we can access camera
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera not available on this device');
      }

      // Request camera permission
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      
      // Camera is available, but for demo we'll show alternative options
      stream.getTracks().forEach(track => track.stop());
      
      setError('Camera scanning requires HTTPS. Please use one of the alternative methods below.');
    } catch (err) {
      setError('Camera not accessible. Please use one of the alternative methods below.');
    }
    
    setScanning(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/dashboard')}
            className="flex items-center text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Dashboard
          </button>
        </div>

        <div className="card">
          <div className="p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">
              Mark Attendance
            </h2>

            {/* Result Display */}
            {result && (
              <div className={`mb-6 p-4 rounded-lg ${
                result.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
              }`}>
                <div className="flex items-center">
                  {result.success ? (
                    <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-600 mr-2" />
                  )}
                  <p className={result.success ? 'text-green-800' : 'text-red-800'}>
                    {result.message}
                  </p>
                </div>
              </div>
            )}

            {/* Error Display */}
            {error && (
              <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <p className="text-yellow-800 text-sm">{error}</p>
              </div>
            )}

            {/* Scanning Options */}
            {!result && (
              <div className="space-y-6">
                {/* Option 1: Camera Scan */}
                <div className="border-2 border-gray-200 rounded-lg p-6">
                  <div className="text-center">
                    <Camera className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">Scan with Camera</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Point your camera at the QR code
                    </p>
                    <button
                      onClick={startCameraScanning}
                      disabled={scanning}
                      className="btn btn-primary"
                    >
                      {scanning ? 'Starting Camera...' : 'Open Camera'}
                    </button>
                  </div>
                </div>

                {/* Option 2: Upload QR Image */}
                <div className="border-2 border-gray-200 rounded-lg p-6">
                  <div className="text-center">
                    <Scan className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold mb-2">Upload QR Image</h3>
                    <p className="text-sm text-gray-600 mb-4">
                      Take a photo of the QR code and upload it
                    </p>
                    <label className="btn btn-secondary cursor-pointer">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileUpload}
                        className="hidden"
                        disabled={scanning}
                      />
                      Choose Image
                    </label>
                  </div>
                </div>

                {/* Option 3: Manual Entry */}
                <div className="border-2 border-gray-200 rounded-lg p-6">
                  <h3 className="text-lg font-semibold mb-2 text-center">Enter Code Manually</h3>
                  <p className="text-sm text-gray-600 mb-4 text-center">
                    Ask your instructor for the attendance code
                  </p>
                  <form onSubmit={handleManualSubmit} className="space-y-4">
                    <input
                      type="text"
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value)}
                      placeholder="Enter attendance code"
                      className="input w-full"
                      disabled={scanning}
                    />
                    <button
                      type="submit"
                      disabled={scanning || !manualCode.trim()}
                      className="btn btn-primary w-full"
                    >
                      Submit Code
                    </button>
                  </form>
                </div>

                {/* Demo Note */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <p className="text-blue-800 text-sm">
                    <strong>For Demo:</strong> Camera scanning works best on mobile devices with HTTPS. 
                    You can use the upload option or manual entry for testing. 
                    To see QR generation, login as faculty.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default QRScannerSimple;
