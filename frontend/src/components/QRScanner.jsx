import React, { useState, useEffect, useRef } from 'react';
import QrScanner from 'qr-scanner';
import axios from 'axios';
import { Camera, CheckCircle, XCircle, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const QRScannerComponent = () => {
  const videoRef = useRef(null);
  const [scanner, setScanner] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    return () => {
      if (scanner) {
        scanner.stop();
        scanner.destroy();
        setScanner(null);
      }
    };
  }, [scanner]);

  const handleScan = async (scanResult) => {
    if (!scanning) return;
    
    setScanning(false);
    scanner?.stop();

    try {
      // Parse the QR data if it's a string
      let qrData = scanResult.data;
      
      // Check if it's the JSON data from our QR code
      if (qrData && qrData.includes('courseId')) {
        // Send the raw QR data to backend
        const response = await axios.post('/attendance/mark', { qrData });
        
        setResult({
          success: true,
          message: 'Attendance marked successfully! ✅'
        });
        
        // Redirect to dashboard after 3 seconds
        setTimeout(() => {
          navigate('/dashboard');
        }, 3000);
      } else {
        setResult({
          success: false,
          message: 'Invalid QR code. Please scan the QR code shown by your instructor.'
        });
      }
    } catch (error) {
      setError(error.response?.data?.error || 'Failed to mark attendance');
      setResult({
        success: false,
        message: error.response?.data?.error || 'Failed to mark attendance. Make sure you are enrolled in this course.'
      });
    }
  };

  const startScanning = async () => {
    try {
      setScanning(true);
      setResult(null);
      setError(null);
      
      if (!scanner && videoRef.current) {
        const qrScanner = new QrScanner(
          videoRef.current,
          (result) => handleScan(result),
          {
            preferredCamera: 'environment',
            highlightScanRegion: true,
            highlightCodeOutline: true,
          }
        );
        setScanner(qrScanner);
        await qrScanner.start();
      } else if (scanner) {
        await scanner.start();
      }
    } catch (err) {
      console.error('Camera error:', err);
      setError('Camera access denied or not available');
      setResult({
        success: false,
        message: 'Camera access denied. Please check permissions or try on a mobile device.'
      });
      setScanning(false);
    }
  };

  const stopScanning = () => {
    setScanning(false);
    scanner?.stop();
  };

  const handleBack = () => {
    navigate('/dashboard');
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-2xl mx-auto">
        <div className="mb-6">
          <button
            onClick={handleBack}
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

            {!scanning && !result && (
              <div className="text-center py-12">
                <Camera className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-600 mb-6">
                  Click the button below to scan the QR code displayed by your instructor
                </p>
                <p className="text-xs text-gray-500 mb-4">
                  Note: Camera permission required. Works best on mobile devices.
                </p>
                <button
                  onClick={startScanning}
                  className="btn btn-primary"
                >
                  Start Scanning
                </button>
                <div className="mt-4 p-4 bg-gray-100 rounded-lg">
                  <p className="text-xs text-gray-600 mb-2">Camera not working? For demo/testing:</p>
                  <p className="text-xs text-gray-500">1. Login as Faculty to see QR generation</p>
                  <p className="text-xs text-gray-500">2. Use mobile device for actual scanning</p>
                </div>
              </div>
            )}

            {scanning && (
              <div>
                <div className="relative bg-black rounded-lg overflow-hidden mb-4">
                  <video ref={videoRef} className="w-full" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-64 h-64 border-2 border-white rounded-lg"></div>
                  </div>
                </div>
                <div className="text-center">
                  <p className="text-sm text-gray-600 mb-4">
                    Position the QR code within the frame
                  </p>
                  <button
                    onClick={stopScanning}
                    className="btn btn-secondary"
                  >
                    Cancel Scanning
                  </button>
                </div>
              </div>
            )}

            {result && (
              <div className="text-center py-12">
                {result.success ? (
                  <>
                    <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      Success!
                    </h3>
                    <p className="text-gray-600 mb-6">{result.message}</p>
                  </>
                ) : (
                  <>
                    <XCircle className="w-16 h-16 text-red-500 mx-auto mb-4" />
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                      Failed
                    </h3>
                    <p className="text-gray-600 mb-6">{result.message}</p>
                  </>
                )}
                <div className="space-x-4">
                  <button
                    onClick={() => {
                      setResult(null);
                      startScanning();
                    }}
                    className="btn btn-primary"
                  >
                    Scan Again
                  </button>
                  <button
                    onClick={handleBack}
                    className="btn btn-outline"
                  >
                    Back to Dashboard
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default QRScannerComponent;
