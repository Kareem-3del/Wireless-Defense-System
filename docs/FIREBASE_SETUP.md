# Firebase Setup Guide

## Author: Kareem-3del
## Drone Defense System - Remote Control via Firebase

---

## Overview

Firebase Realtime Database enables you to:
- Control the drone defense system from anywhere in the world
- Monitor radar data in real-time from your phone
- Multiple users can watch the dashboard simultaneously
- All data syncs instantly across all devices

---

## Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click **"Add Project"**
3. Enter project name: `drone-defense-system`
4. Disable Google Analytics (optional for this project)
5. Click **"Create Project"**
6. Wait for project creation, then click **"Continue"**

---

## Step 2: Setup Realtime Database

1. In Firebase Console, click **"Build"** in the left menu
2. Click **"Realtime Database"**
3. Click **"Create Database"**
4. Select location closest to you
5. Start in **"Test Mode"** (for development)
6. Click **"Enable"**

### Database Rules (Test Mode)
```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

**WARNING:** These rules allow anyone to read/write. For production, use proper authentication!

### Production Rules (Recommended)
```json
{
  "rules": {
    "drone_defense": {
      ".read": "auth != null",
      ".write": "auth != null"
    }
  }
}
```

---

## Step 3: Get Configuration

### For Python Server (Admin SDK)

1. Go to **Project Settings** (gear icon)
2. Click **"Service Accounts"** tab
3. Click **"Generate new private key"**
4. Download the JSON file
5. Rename it to `firebase-credentials.json`
6. Place it in `server/` folder

### For Web Dashboard

1. Go to **Project Settings**
2. Click **"General"** tab
3. Scroll down to **"Your apps"**
4. Click **"</>"** (Web) icon
5. Register app with name: `drone-defense-dashboard`
6. Copy the `firebaseConfig` object

Example config:
```javascript
const firebaseConfig = {
  apiKey: "AIzaSyB...",
  authDomain: "drone-defense-system.firebaseapp.com",
  databaseURL: "https://drone-defense-system-default-rtdb.firebaseio.com",
  projectId: "drone-defense-system",
  storageBucket: "drone-defense-system.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abc123"
};
```

### For ESP8266

1. Go to **Project Settings** > **Service Accounts**
2. Click **"Database secrets"** (legacy)
3. Copy the secret key
4. Or use **"Generate new private key"** for modern auth

---

## Step 4: Configure Files

### Python Server Configuration

Edit `server/firebase_config.py`:

```python
# Your Firebase Realtime Database URL
FIREBASE_URL = "https://drone-defense-system-default-rtdb.firebaseio.com"

# Path to your credentials file
FIREBASE_CREDENTIALS_PATH = Path(__file__).parent / "firebase-credentials.json"
```

### ESP8266 Configuration

Edit `esp8266/drone_defense_firebase.ino`:

```cpp
// Firebase Configuration
#define FIREBASE_HOST "drone-defense-system-default-rtdb.firebaseio.com"
#define FIREBASE_AUTH "your-database-secret-here"

// WiFi for Internet access
#define WIFI_SSID "your-home-wifi"
#define WIFI_PASSWORD "your-wifi-password"
```

### Web Dashboard Configuration

Edit `server/static/js/firebase-client.js`:

```javascript
const FIREBASE_CONFIG = {
    apiKey: "your-api-key",
    authDomain: "your-project.firebaseapp.com",
    databaseURL: "https://your-project-default-rtdb.firebaseio.com",
    projectId: "your-project",
    storageBucket: "your-project.appspot.com",
    messagingSenderId: "your-sender-id",
    appId: "your-app-id"
};
```

---

## Step 5: Install Dependencies

### Python Server
```bash
cd server
pip install firebase-admin
```

### ESP8266 (Arduino IDE)
No additional libraries needed - uses built-in HTTP client.

---

## Step 6: Database Structure

After setup, your Firebase database will have this structure:

```
drone_defense/
|
+-- system/
|   +-- armed: true
|   +-- radar_enabled: true
|   +-- deauth_active: false
|   +-- deauth_target: null
|   +-- esp_connected: true
|
+-- radar/
|   +-- current_angle: 90
|   +-- data: [400, 400, 350, ...]
|
+-- detections/
|   +-- objects: [
|   |   {angle: 45, distance: 120, moving: true, threat: "medium"}
|   |]
|   +-- networks: [
|       {ssid: "DJI_Mavic", bssid: "AA:BB:CC:DD:EE:FF", ...}
|   ]
|
+-- commands/
|   +-- arm: null
|   +-- scan: null
|   +-- deauth: null
|
+-- logs: [
|   {time: "12:30:45", level: "alert", message: "Drone detected!"}
|]
|
+-- stats/
    +-- total_detections: 15
    +-- alerts_triggered: 3
    +-- uptime: 3600
    +-- last_update: 1701234567
```

---

## Step 7: Test Remote Control

### From Firebase Console
1. Open your Realtime Database
2. Navigate to `drone_defense/commands/arm`
3. Add data:
   ```json
   {
     "action": "disarm",
     "timestamp": 1234567890
   }
   ```
4. Watch your system disarm!

### Remote Commands

**ARM System:**
```json
// Set at: drone_defense/commands/arm
{
  "action": "arm",
  "timestamp": 1234567890
}
```

**DISARM System:**
```json
{
  "action": "disarm",
  "timestamp": 1234567890
}
```

**Scan WiFi:**
```json
// Set at: drone_defense/commands/scan
{
  "action": "scan",
  "timestamp": 1234567890
}
```

**Start Deauth:**
```json
// Set at: drone_defense/commands/deauth
{
  "action": "start",
  "target": "AA:BB:CC:DD:EE:FF",
  "channel": 6,
  "timestamp": 1234567890
}
```

**Stop Deauth:**
```json
{
  "action": "stop",
  "timestamp": 1234567890
}
```

---

## Architecture with Firebase

```
+------------------+     +------------------+     +------------------+
|   YOUR PHONE     |     |   FIREBASE       |     |   LAPTOP         |
|   (Anywhere)     |<--->|   REALTIME DB    |<--->|   (Local)        |
+------------------+     +------------------+     +------------------+
                                  ^                       |
                                  |                       |
                                  |                       v
                                  |              +------------------+
                                  +------------->|   ESP8266        |
                                                 |   (Hardware)     |
                                                 +------------------+
                                                         |
                                                         v
                                                 +------------------+
                                                 |   SENSORS        |
                                                 |   PIR+Ultrasonic |
                                                 +------------------+


Data Flow:
1. ESP8266 reads sensors
2. ESP8266 sends data to Firebase
3. Firebase syncs to all connected clients
4. User sends command from phone
5. Firebase receives command
6. ESP8266 polls Firebase for commands
7. ESP8266 executes command
```

---

## Troubleshooting

### Firebase Connection Failed
- Check your Firebase credentials file path
- Verify database URL is correct
- Check internet connection on ESP8266/laptop

### Commands Not Working
- Commands are auto-deleted after processing
- Check if ESP8266 has internet connection
- Verify Firebase rules allow write access

### Real-time Updates Slow
- Firebase free tier has limits
- Reduce update frequency if needed
- Check your internet connection

### ESP8266 Can't Connect to Firebase
- Make sure you configured home WiFi credentials
- ESP8266 needs internet access (not just AP mode)
- Check FIREBASE_HOST doesn't include "https://"

---

## Security Recommendations

1. **Enable Authentication**
   - Use Firebase Auth for user login
   - Update database rules to require auth

2. **Use Environment Variables**
   - Don't commit credentials to git
   - Use `.env` files for sensitive data

3. **Restrict Database Rules**
   - Only allow authenticated users
   - Limit write access to specific paths

4. **Monitor Usage**
   - Firebase Console shows usage stats
   - Set up alerts for unusual activity

---

## Cost Considerations

Firebase Free Tier (Spark Plan) includes:
- 1 GB storage
- 10 GB/month download
- 100 simultaneous connections

This is plenty for a showcase project!

---

**Document Version:** 1.0
**Author:** Kareem-3del
**Project:** Drone Defense System - Engineering College
