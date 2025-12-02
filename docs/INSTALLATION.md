# Installation & Setup Guide

## Author: Kareem-3del
## Drone Defense System - Complete Setup Instructions

---

## Table of Contents
1. [Hardware Assembly](#hardware-assembly)
2. [ESP8266 Setup](#esp8266-setup)
3. [Python Server Setup](#python-server-setup)
4. [System Operation](#system-operation)
5. [Troubleshooting](#troubleshooting)

---

## Hardware Assembly

### Required Components
| Component | Quantity | Purpose |
|-----------|----------|---------|
| NodeMCU ESP8266 | 1 | Main controller |
| HC-SR04 Ultrasonic | 1 | Distance measurement |
| HC-SR501 PIR | 1 | Motion detection |
| MG996R Servo | 1 | Radar sweep |
| I2C LCD 16x2 | 1 | Status display |
| 5V 30A Power Supply | 1 | Power source |
| Active Buzzer | 1 | Audio alerts |
| 5mm LED (Red/Green) | 1 | Visual alerts |
| 220Ω Resistor | 1 | LED current limit |
| Jumper Wires | ~20 | Connections |
| Breadboard/PCB | 1 | Mounting |

### Assembly Steps

#### Step 1: Power Distribution
```
Power Supply 5V (+) ──┬── ESP8266 VIN
                      ├── Servo VCC (Red wire)
                      ├── HC-SR04 VCC
                      ├── PIR VCC
                      └── LCD VCC

Power Supply GND (-)  ──── Common GND for all components
```

#### Step 2: Servo Motor
```
MG996R Servo:
  - Brown (GND)   → GND Rail
  - Red (VCC)     → 5V directly from power supply
  - Orange (SIG)  → D4 (GPIO2)
```

#### Step 3: Ultrasonic Sensor
```
HC-SR04:
  - VCC  → 5V Rail
  - TRIG → D5 (GPIO14)
  - ECHO → D6 (GPIO12)
  - GND  → GND Rail
```

#### Step 4: PIR Sensor
```
HC-SR501:
  - VCC → 5V Rail
  - OUT → D7 (GPIO13)
  - GND → GND Rail

Adjust trimpots:
  - Sensitivity: Start at middle, adjust as needed
  - Time delay: Set to minimum (counter-clockwise)
```

#### Step 5: LCD Display
```
I2C LCD:
  - VCC → 5V Rail
  - GND → GND Rail
  - SDA → D2 (GPIO4)
  - SCL → D1 (GPIO5)
```

#### Step 6: Buzzer & LED
```
Buzzer:
  - (+) → D8 (GPIO15)
  - (-) → GND Rail

LED:
  - Anode (+)  → D0 (GPIO16) via 220Ω resistor
  - Cathode (-) → GND Rail
```

#### Step 7: Mechanical Mount
1. Mount servo on stable base
2. Attach servo horn (aluminum recommended)
3. Mount HC-SR04 on servo horn facing outward
4. Secure wiring to prevent tangling during rotation
5. Mount PIR sensor with clear view (not blocked by rotating parts)

---

## ESP8266 Setup

### Arduino IDE Configuration

#### Step 1: Install Arduino IDE
- Download from: https://www.arduino.cc/en/software
- Install on your computer

#### Step 2: Add ESP8266 Board Support
1. Open Arduino IDE
2. Go to `File` → `Preferences`
3. In "Additional Board Manager URLs" add:
   ```
   http://arduino.esp8266.com/stable/package_esp8266com_index.json
   ```
4. Go to `Tools` → `Board` → `Boards Manager`
5. Search for "ESP8266"
6. Install "ESP8266 by ESP8266 Community"

#### Step 3: Install Required Libraries
Go to `Sketch` → `Include Library` → `Manage Libraries` and install:
- `Servo` (built-in)
- `Wire` (built-in)
- `LiquidCrystal I2C` by Frank de Brabander
- `ArduinoJson` by Benoit Blanchon (version 6.x)
- `ESP8266WiFi` (comes with ESP8266 board)
- `ESP8266WebServer` (comes with ESP8266 board)

#### Step 4: Board Settings
1. Go to `Tools` → `Board` → `ESP8266 Boards` → `NodeMCU 1.0 (ESP-12E Module)`
2. Set these options:
   - Upload Speed: 115200
   - CPU Frequency: 80 MHz
   - Flash Size: 4MB (FS:2MB OTA:~1019KB)
   - Debug port: Disabled
   - Debug Level: None

#### Step 5: Upload Firmware
1. Connect NodeMCU to computer via USB
2. Select correct COM port in `Tools` → `Port`
3. Open the `drone_defense.ino` file
4. Click Upload button (→)
5. Wait for upload to complete

#### Step 6: Verify
1. Open Serial Monitor (`Tools` → `Serial Monitor`)
2. Set baud rate to 115200
3. Press reset button on NodeMCU
4. You should see:
   ```
   ========================================
   DRONE DETECTION & DEFENSE SYSTEM
   ========================================

   Setting up WiFi Access Point...
   AP Started!
   IP: 192.168.4.1
   HTTP server started
   System initialized and ready!
   ```

---

## Python Server Setup

### Windows Setup

#### Step 1: Install Python
1. Download Python 3.8+ from https://www.python.org/downloads/
2. Run installer
3. **IMPORTANT**: Check "Add Python to PATH"
4. Click "Install Now"

#### Step 2: Install Dependencies
Open Command Prompt or PowerShell:
```cmd
cd D:\K-RAM\drone-defense-system\server
pip install -r requirements.txt
```

#### Step 3: Run Server
```cmd
cd D:\K-RAM\drone-defense-system\server
python app.py
```

You should see:
```
╔═══════════════════════════════════════════════════════════════════╗
║                                                                   ║
║        ██████╗ ██████╗  ██████╗ ███╗   ██╗███████╗               ║
║        ██╔══██╗██╔══██╗██╔═══██╗████╗  ██║██╔════╝               ║
║        ...                                                        ║
║                   Military Grade Detection System                 ║
║                        Author: Kareem-3del                        ║
║                                                                   ║
╚═══════════════════════════════════════════════════════════════════╝

  Starting server...
  Dashboard will be available at: http://localhost:5000
  Connect to ESP8266 AP: 'DroneDefense_AP' (password: defense123)
```

---

## System Operation

### Quick Start Guide

#### 1. Power Up
1. Connect 5V 30A power supply to the circuit
2. Wait for ESP8266 to boot (LCD shows "Initializing...")
3. Servo performs startup sweep (0° to 180° and back)
4. LCD shows "System Ready - Armed: YES"

#### 2. Connect Laptop
1. Connect your laptop to WiFi network `DroneDefense_AP`
2. Password: `defense123`
3. Your laptop will get IP like `192.168.4.2`

#### 3. Run Dashboard
1. Open Command Prompt
2. Navigate to server folder:
   ```cmd
   cd D:\K-RAM\drone-defense-system\server
   python app.py
   ```
3. Open browser: http://localhost:5000

#### 4. Dashboard Features

| Feature | Description |
|---------|-------------|
| **Radar Display** | Real-time 180° sweep visualization |
| **ARM/DISARM** | Toggle system armed state |
| **Scan WiFi** | Detect nearby WiFi networks |
| **Network List** | Shows detected networks (drones highlighted in red) |
| **Detected Objects** | List of objects found by radar |
| **Activity Log** | Real-time system events |
| **Deauth Attack** | Click on network to start attack |

### Operating Modes

#### Armed Mode (Default)
- Radar sweep active
- PIR monitoring enabled
- Alerts triggered on detection
- Deauth available

#### Disarmed Mode
- Radar sweep continues (for display)
- Alerts disabled
- Deauth disabled
- Monitoring only

### Detection Workflow
```
┌─────────────────────────────────────────────────────────────────┐
│                    DETECTION WORKFLOW                            │
└─────────────────────────────────────────────────────────────────┘

     PIR Detects Motion
            │
            ▼
    ┌───────────────┐
    │ Alert Level 1 │ ◄─── Initial motion detected
    │    (Yellow)   │
    └───────┬───────┘
            │
            ▼
    Ultrasonic Confirms Object
            │
            ▼
    ┌───────────────┐
    │ Alert Level 2 │ ◄─── Object tracked
    │   (Orange)    │
    └───────┬───────┘
            │
            ▼
    WiFi Scan Initiated
            │
            ├──────── No drone signature found ──► Continue monitoring
            │
            ▼
    Drone Signature Found
            │
            ▼
    ┌───────────────┐
    │ Alert Level 3 │ ◄─── DRONE DETECTED!
    │     (Red)     │
    └───────┬───────┘
            │
            ▼
    ┌───────────────────────────────────┐
    │  User Decision:                   │
    │  1. Monitor only                  │
    │  2. Start Deauth Attack           │
    └───────────────────────────────────┘
```

### Deauthentication Attack

**LEGAL WARNING: Only use in authorized environments!**

To perform deauth attack:
1. Click "Scan WiFi" to find networks
2. Networks identified as drones appear with red border
3. Click on target network
4. Confirm attack in popup
5. Attack sends deauth frames to disconnect drone from controller
6. Click "Stop" to end attack

---

## Troubleshooting

### ESP8266 Issues

| Problem | Cause | Solution |
|---------|-------|----------|
| Won't upload | Wrong board selected | Select NodeMCU 1.0 |
| No serial output | Wrong baud rate | Set to 115200 |
| Constant reset | Power issue | Use dedicated power supply |
| WiFi not starting | Flash issue | Re-flash with erase option |

### Sensor Issues

| Problem | Cause | Solution |
|---------|-------|----------|
| Ultrasonic always max | Wiring | Check TRIG/ECHO connections |
| Ultrasonic erratic | Power | Add 100µF capacitor |
| PIR always triggered | Sensitivity | Adjust trimpot |
| PIR never triggers | Time delay | Wait 60s warm-up |
| LCD blank | I2C address | Run I2C scanner sketch |
| LCD garbled | Connection | Check SDA/SCL wiring |

### Server Issues

| Problem | Cause | Solution |
|---------|-------|----------|
| Can't connect to ESP | Not on AP | Connect to DroneDefense_AP |
| Dashboard not loading | Server not running | Check Python output |
| No radar data | ESP not responding | Check ESP serial output |

### I2C Scanner Sketch
If LCD doesn't work, upload this to find correct address:
```cpp
#include <Wire.h>

void setup() {
  Wire.begin(D2, D1);
  Serial.begin(115200);
  Serial.println("I2C Scanner");
}

void loop() {
  for (byte address = 1; address < 127; address++) {
    Wire.beginTransmission(address);
    byte error = Wire.endTransmission();
    if (error == 0) {
      Serial.print("Device at 0x");
      Serial.println(address, HEX);
    }
  }
  delay(5000);
}
```

---

## Project Presentation Tips

### For Engineering College Showcase

1. **Demo Setup**
   - Have everything powered and running before audience arrives
   - Pre-connect laptop to ESP8266 AP
   - Have browser open with dashboard

2. **Key Points to Highlight**
   - Real-time radar visualization
   - Multi-sensor fusion (PIR + Ultrasonic)
   - WiFi-based drone detection
   - Defense capability (deauth demonstration)
   - Professional web interface

3. **Safety Reminders**
   - Announce that deauth is for educational demonstration only
   - Only target your own test device
   - Explain legal considerations

4. **Backup Plan**
   - Have screenshots/video of system working
   - Bring spare components
   - Test everything morning of presentation

---

## Version Information

- **Firmware Version**: 1.0
- **Server Version**: 1.0
- **Author**: Kareem-3del
- **Project**: Engineering College - Drone Defense System
- **License**: Educational Use Only
