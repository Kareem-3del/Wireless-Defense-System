"""
============================================================================
DRONE DEFENSE SYSTEM - FIREBASE CONFIGURATION
============================================================================
Author: Kareem-3del

Firebase Realtime Database integration for remote monitoring and control.

Setup Instructions:
1. Go to https://console.firebase.google.com/
2. Create a new project (e.g., "drone-defense-system")
3. Go to Project Settings > Service Accounts
4. Generate new private key (downloads JSON file)
5. Copy the JSON file to this folder as "firebase-credentials.json"
6. Go to Realtime Database > Create Database
7. Set rules to allow read/write (for testing):
   {
     "rules": {
       ".read": true,
       ".write": true
     }
   }
8. Copy your database URL (e.g., https://your-project.firebaseio.com)
9. Update FIREBASE_URL below
============================================================================
"""

import os
from pathlib import Path

# ============================================================================
# FIREBASE CONFIGURATION - UPDATE THESE VALUES
# ============================================================================

# Your Firebase Realtime Database URL
FIREBASE_URL = "https://your-project-id.firebaseio.com"

# Path to your Firebase credentials JSON file
FIREBASE_CREDENTIALS_PATH = Path(__file__).parent / "firebase-credentials.json"

# Firebase database paths
class FirebasePaths:
    """Database structure paths"""
    ROOT = "drone_defense"

    # System state
    SYSTEM = f"{ROOT}/system"
    ARMED = f"{SYSTEM}/armed"
    RADAR_ENABLED = f"{SYSTEM}/radar_enabled"
    DEAUTH_ACTIVE = f"{SYSTEM}/deauth_active"
    DEAUTH_TARGET = f"{SYSTEM}/deauth_target"

    # Radar data
    RADAR = f"{ROOT}/radar"
    CURRENT_ANGLE = f"{RADAR}/current_angle"
    RADAR_DATA = f"{RADAR}/data"

    # Detections
    DETECTIONS = f"{ROOT}/detections"
    OBJECTS = f"{DETECTIONS}/objects"
    NETWORKS = f"{DETECTIONS}/networks"

    # Commands (for remote control)
    COMMANDS = f"{ROOT}/commands"
    CMD_ARM = f"{COMMANDS}/arm"
    CMD_SCAN = f"{COMMANDS}/scan"
    CMD_DEAUTH = f"{COMMANDS}/deauth"

    # Logs
    LOGS = f"{ROOT}/logs"

    # Stats
    STATS = f"{ROOT}/stats"
    TOTAL_DETECTIONS = f"{STATS}/total_detections"
    ALERTS_TRIGGERED = f"{STATS}/alerts_triggered"
    UPTIME = f"{STATS}/uptime"
    LAST_UPDATE = f"{STATS}/last_update"


# ============================================================================
# FIREBASE DATABASE STRUCTURE
# ============================================================================
"""
drone_defense/
├── system/
│   ├── armed: true
│   ├── radar_enabled: true
│   ├── deauth_active: false
│   └── deauth_target: null
│
├── radar/
│   ├── current_angle: 90
│   └── data: [400, 400, 350, ...]  // 180 distance values
│
├── detections/
│   ├── objects: [
│   │   {angle: 45, distance: 120, moving: true, threat: "medium"},
│   │   ...
│   │ ]
│   └── networks: [
│       {ssid: "DJI_Mavic", bssid: "AA:BB:CC:DD:EE:FF", channel: 6, rssi: -45, isDrone: true},
│       ...
│     ]
│
├── commands/
│   ├── arm: {action: "arm", timestamp: 1234567890}
│   ├── scan: {action: "scan", timestamp: 1234567890}
│   └── deauth: {action: "start", target: "AA:BB:CC:DD:EE:FF", channel: 6}
│
├── logs: [
│   {time: "12:30:45", level: "alert", message: "Drone detected!"},
│   ...
│ ]
│
└── stats/
    ├── total_detections: 15
    ├── alerts_triggered: 3
    ├── uptime: 3600
    └── last_update: 1234567890
"""
