const crypto = require('crypto');

// Encryption configuration
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || crypto.randomBytes(32).toString('hex').slice(0, 32);
const IV_LENGTH = 16;
const ALGORITHM = 'aes-256-cbc';

/**
 * Encrypt sensitive data
 */
function encrypt(text) {
  if (!text) return null;
  
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(
    ALGORITHM,
    Buffer.from(ENCRYPTION_KEY, 'utf-8'),
    iv
  );
  
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

/**
 * Decrypt sensitive data
 */
function decrypt(text) {
  if (!text) return null;
  
  const textParts = text.split(':');
  const iv = Buffer.from(textParts.shift(), 'hex');
  const encryptedText = Buffer.from(textParts.join(':'), 'hex');
  
  const decipher = crypto.createDecipheriv(
    ALGORITHM,
    Buffer.from(ENCRYPTION_KEY, 'utf-8'),
    iv
  );
  
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  
  return decrypted.toString();
}

/**
 * Generate secure random token with expiry
 */
function generateSecureToken(expirySeconds = 60) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + expirySeconds * 1000);
  
  return {
    token,
    expiresAt,
    hash: crypto.createHash('sha256').update(token).digest('hex')
  };
}

/**
 * Hash device ID for secure comparison
 */
function hashDeviceId(deviceId) {
  if (!deviceId) return null;
  return crypto
    .createHash('sha256')
    .update(deviceId + (process.env.DEVICE_SALT || 'default-salt'))
    .digest('hex');
}

/**
 * Calculate distance between two coordinates using Haversine formula
 * Returns distance in meters
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) *
    Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  
  return R * c; // Distance in meters
}

/**
 * Validate if location is within geofence
 */
function isWithinGeofence(studentLat, studentLon, classLat, classLon, radiusMeters) {
  const distance = calculateDistance(studentLat, studentLon, classLat, classLon);
  return {
    isValid: distance <= radiusMeters,
    distance: Math.round(distance),
    radius: radiusMeters
  };
}

/**
 * Generate a unique session ID
 */
function generateSessionId() {
  return `SESSION_${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
}

/**
 * Validate token expiry
 */
function isTokenValid(expiresAt) {
  return new Date() < new Date(expiresAt);
}

module.exports = {
  encrypt,
  decrypt,
  generateSecureToken,
  hashDeviceId,
  calculateDistance,
  isWithinGeofence,
  generateSessionId,
  isTokenValid
};
