import React, { useState, useEffect, useRef } from 'react';
import QrScanner from 'qr-scanner';
import axios from 'axios';
import { Camera, CheckCircle, XCircle, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// Set QR Scanner worker path
QrScanner.WORKER_PATH = '/qr-scanner-worker.min.js';

const QRScannerComponent = () => {
  const videoRef = useRef(null);
  const scannerRef = useRef(null);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [cameraReady, setCameraReady] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Automatically start scanning when component mounts
    startScanning();
    
    return () => {
      if (scannerRef.current) {
        scannerRef.current.stop();
        scannerRef.current.destroy();
        scannerRef.current = null;
      }
    };
  }, []);

  const handleScan = async (scanResult) => {
    if (!scanning) return;
    
    // Stop scanning immediately
    if (scannerRef.current) {
      scannerRef.current.stop();
    }
    setScanning(false);
    setCameraReady(false);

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
      setCameraReady(false);
      
      // Check if camera API is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera API not available. Please use a modern browser or allow camera permissions.');
      }
      
      // Request camera permission explicitly
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: { facingMode: 'environment' } 
        });
        // Stop the test stream
        stream.getTracks().forEach(track => track.stop());
      } catch (permError) {
        throw new Error('Camera permission denied. Please allow camera access and reload the page.');
      }
      
      // Wait for video element to be ready
      await new Promise(resolve => setTimeout(resolve, 300));
      
      if (videoRef.current && !scannerRef.current) {
        // Create new scanner instance
        const qrScanner = new QrScanner(
          videoRef.current,
          (result) => {
            if (result && result.data) {
              handleScan(result);
            }
          },
          {
            preferredCamera: 'environment',
            highlightScanRegion: false,
            highlightCodeOutline: false,
            maxScansPerSecond: 5,
            returnDetailedScanResult: true
          }
        );
        
        scannerRef.current = qrScanner;
        
        // Start the scanner
        await qrScanner.start();
        setCameraReady(true);
      } else if (scannerRef.current) {
        await scannerRef.current.start();
        setCameraReady(true);
      }
    } catch (err) {
      console.error('Camera error:', err);
      setError('Camera error: ' + err.message);
      setResult({
        success: false,
        message: err.message || 'Failed to start camera. Please ensure camera permissions are granted.'
      });
      setScanning(false);
    }
  };

  const stopScanning = () => {
    if (scannerRef.current) {
      scannerRef.current.stop();
    }
    setScanning(false);
    setCameraReady(false);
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
                <div className="relative bg-black rounded-lg overflow-hidden mb-4" style={{ minHeight: '300px' }}>
                  <video 
                    ref={videoRef} 
                    className="w-full h-full"
                    style={{ display: cameraReady ? 'block' : 'none' }}
                    autoPlay
                    muted
                    playsInline
                    disablePictureInPicture
                  />
                  {!cameraReady && (
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
                        <p className="text-white">Initializing camera...</p>
                      </div>
                    </div>
                  )}
                  {cameraReady && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="w-64 h-64 border-2 border-white rounded-lg"></div>
                    </div>
                  )}
                </div>
                <div className="text-center">
                  <p className="text-sm text-gray-600 mb-4">
                    {cameraReady ? 'Position the QR code within the frame' : 'Starting camera...'}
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
