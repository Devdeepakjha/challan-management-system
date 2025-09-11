# Attendance System Backend

Secure attendance management system with QR codes, geofencing, and device binding.

## Features
- Customizable QR code expiry (30 seconds to 5 minutes)
- Device binding (one device per student)
- Geofencing (location verification)
- Triple verification system
- AES-256 encryption for sensitive data

## Environment Variables
Create a `.env` file with:
```
DATABASE_URL=your_postgresql_connection_string
JWT_SECRET=your_jwt_secret
ENCRYPTION_KEY=32_character_encryption_key
DEVICE_SALT=your_device_salt
FRONTEND_URL=your_frontend_url
PORT=3000
```

## Deployment
This backend is configured to deploy on Render.com
