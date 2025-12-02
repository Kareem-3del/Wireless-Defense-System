# Wireless Defense System

A comprehensive drone detection and defense system built for educational purposes.

## Author
**Kareem-3del** - Engineering College Project

## Features

- **Radar System**: 180° ultrasonic radar sweep with real-time visualization
- **WiFi Scanning**: Detects nearby WiFi networks and identifies potential drone signatures
- **Defense Capabilities**:
  - Deauthentication attacks (multi-vector)
  - Beacon flood (fake drone networks)
  - Probe request flood
  - Area denial mode
- **Web Dashboard**: Real-time monitoring with interactive radar display
- **Manual Control**: Direct servo control and custom scan ranges
- **Firebase Integration**: Optional remote control via cloud

## Hardware Requirements

- NodeMCU ESP8266
- HC-SR04 Ultrasonic Sensor
- PIR Motion Sensor
- MG996R Servo Motor
- Buzzer (optional)
- LED (optional)

## Pin Configuration

| Component | Pin |
|-----------|-----|
| Servo | D4 |
| Ultrasonic Trig | D5 |
| Ultrasonic Echo | D6 |
| PIR Sensor | D7 |
| Buzzer | D8 |
| Alert LED | D0 |

## Installation

### ESP8266 Firmware
1. Open `esp8266/drone_defense/drone_defense.ino` in Arduino IDE
2. Install ESP8266 board support
3. Select "NodeMCU 1.0" board
4. Upload to ESP8266

### Python Server
```bash
cd server
pip install -r requirements.txt
python app.py
```

### Connect
1. Connect to WiFi: `DroneDefense_AP` (password: `defense123`)
2. Open browser: `http://192.168.4.1` (ESP8266 direct) or `http://localhost:5000` (Python server)

## Project Structure

```
drone-defense-system/
├── esp8266/
│   ├── drone_defense/          # Main firmware
│   └── drone_defense_firebase/ # Firebase-enabled version
├── server/
│   ├── app.py                  # Flask server
│   ├── templates/              # Web dashboard
│   └── static/                 # CSS, JS assets
└── docs/
    └── FIREBASE_SETUP.md       # Firebase configuration guide
```

## Legal Disclaimer

This project is for **educational purposes only**. Use only in controlled laboratory environments with proper authorization. Unauthorized use of WiFi deauthentication attacks is illegal in most jurisdictions.

## License

MIT License
