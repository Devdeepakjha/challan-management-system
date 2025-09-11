import React, { useState } from 'react';
import axios from 'axios';
import { QrCode, Clock, MapPin, Users, X, RefreshCw, Calendar } from 'lucide-react';

const QRGenerator = ({ classData, onClose }) => {
  const [qrCode, setQrCode] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expirySeconds, setExpirySeconds] = useState(60);
  const [sessionInfo, setSessionInfo] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [error, setError] = useState(null);

  React.useEffect(() => {
    let timer;
    if (countdown > 0) {
      timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    } else if (countdown === 0) {
      setQrCode(null);
      setSessionInfo(null);
    }
    return () => clearTimeout(timer);
  }, [countdown]);

  const generateQR = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const response = await axios.post(`/classes/${classData.id}/generate-qr`, {
        expirySeconds: parseInt(expirySeconds)
      });
      
      setQrCode(response.data.qrCode);
      setSessionInfo(response.data);
      setCountdown(response.data.expirySeconds);
    } catch (error) {
      console.error('Failed to generate QR:', error);
      setError(error.response?.data?.error || 'Failed to generate QR code');
    } finally {
      setLoading(false);
    }
  };

  const regenerateQR = () => {
    setQrCode(null);
    setSessionInfo(null);
    setCountdown(null);
    generateQR();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-6 border-b">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Generate Attendance QR</h2>
              <p className="text-gray-600 mt-1">{classData.course_name || 'Class'}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6">
          {!qrCode ? (
            <div className="space-y-6">
              {/* Class Info */}
              <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                <div className="flex items-center text-gray-700">
                  <Calendar className="w-5 h-5 mr-2" />
                  <span>{new Date(classData.date).toLocaleDateString()}</span>
                </div>
                <div className="flex items-center text-gray-700">
                  <Clock className="w-5 h-5 mr-2" />
                  <span>{classData.start_time} - {classData.end_time}</span>
                </div>
                {classData.location_name && (
                  <div className="flex items-center text-gray-700">
                    <MapPin className="w-5 h-5 mr-2" />
                    <span>{classData.location_name}</span>
                  </div>
                )}
              </div>

              {/* Expiry Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  QR Code Expiry Time
                </label>
                <select
                  value={expirySeconds}
                  onChange={(e) => setExpirySeconds(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="30">30 seconds</option>
                  <option value="60">1 minute (Default)</option>
                  <option value="90">1.5 minutes</option>
                  <option value="120">2 minutes</option>
                  <option value="180">3 minutes</option>
                  <option value="300">5 minutes</option>
                </select>
                <p className="mt-1 text-sm text-gray-500">
                  Students must scan within this time window
                </p>
              </div>

              {/* Location Settings */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-start">
                  <MapPin className="w-5 h-5 text-blue-600 mt-0.5 mr-2" />
                  <div>
                    <p className="text-sm font-medium text-blue-900">Geofencing Active</p>
                    <p className="text-sm text-blue-700 mt-1">
                      Students must be within {classData.radius_meters || 50} meters of the classroom
                    </p>
                  </div>
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <p className="text-red-800">{error}</p>
                </div>
              )}

              {/* Generate Button */}
              <button
                onClick={generateQR}
                disabled={loading}
                className="w-full btn btn-primary flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    Generating...
                  </>
                ) : (
                  <>
                    <QrCode className="w-5 h-5" />
                    Generate QR Code
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Countdown Timer */}
              <div className="text-center">
                <div className={`text-4xl font-bold ${countdown <= 10 ? 'text-red-600' : 'text-gray-900'}`}>
                  {Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, '0')}
                </div>
                <p className="text-gray-600 mt-1">Time Remaining</p>
              </div>

              {/* QR Code Display */}
              <div className="bg-white border-2 border-gray-200 rounded-xl p-8 text-center">
                <img 
                  src={qrCode} 
                  alt="Attendance QR Code" 
                  className="mx-auto max-w-full"
                  style={{ imageRendering: 'pixelated' }}
                />
              </div>

              {/* Session Info */}
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <p className="text-sm text-gray-600">
                  <span className="font-medium">Session ID:</span> {sessionInfo?.sessionId}
                </p>
                <p className="text-sm text-gray-600">
                  <span className="font-medium">Expires at:</span> {new Date(sessionInfo?.expiresAt).toLocaleTimeString()}
                </p>
              </div>

              {/* Instructions */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <p className="text-sm font-medium text-blue-900 mb-2">Instructions for Students:</p>
                <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                  <li>Open the AttendEase app</li>
                  <li>Click "Scan QR" button</li>
                  <li>Allow camera and location permissions</li>
                  <li>Scan this QR code within {expirySeconds} seconds</li>
                  <li>Stay within {classData.radius_meters || 50}m of the classroom</li>
                </ol>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
                <button
                  onClick={regenerateQR}
                  className="flex-1 btn btn-secondary flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-5 h-5" />
                  Generate New QR
                </button>
                <button
                  onClick={onClose}
                  className="flex-1 btn btn-secondary"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QRGenerator;
