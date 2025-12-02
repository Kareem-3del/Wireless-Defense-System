# System Architecture

## Author: Kareem-3del
## Drone Defense System - Technical Architecture Documentation

---

## System Overview

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                        DRONE DEFENSE SYSTEM ARCHITECTURE                             │
│                             Author: Kareem-3del                                      │
└─────────────────────────────────────────────────────────────────────────────────────┘

                                    ┌─────────────┐
                                    │   LAPTOP    │
                                    │   SERVER    │
                                    │  (Python)   │
                                    └──────┬──────┘
                                           │
                                     WiFi  │  HTTP/WebSocket
                                    (AP)   │  Port 5000
                                           │
                                    ┌──────┴──────┐
                                    │   WEB       │
                                    │  DASHBOARD  │
                                    │  (Browser)  │
                                    └──────┬──────┘
                                           │
                              ─────────────┼─────────────
                             │             │             │
                             │        HTTP REST API      │
                             │      192.168.4.1:80       │
                             │             │             │
                              ─────────────┼─────────────
                                           │
                                    ┌──────┴──────┐
                                    │   ESP8266   │
                                    │  NodeMCU    │
                                    │ Controller  │
                                    └──────┬──────┘
                                           │
              ┌────────────────────────────┼────────────────────────────┐
              │                            │                            │
      ┌───────┴───────┐            ┌───────┴───────┐            ┌───────┴───────┐
      │    SENSORS    │            │   ACTUATORS   │            │    OUTPUT     │
      │               │            │               │            │               │
      │  • HC-SR04    │            │  • MG996R     │            │  • LCD        │
      │  • HC-SR501   │            │    Servo      │            │  • Buzzer     │
      │  • WiFi Scan  │            │               │            │  • LED        │
      └───────────────┘            └───────────────┘            └───────────────┘
```

---

## Component Architecture

### 1. Hardware Layer

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              HARDWARE LAYER                                          │
└─────────────────────────────────────────────────────────────────────────────────────┘

    ┌──────────────────────────────────────────────────────────────────────────────┐
    │                           ESP8266 NodeMCU                                    │
    │                                                                              │
    │   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐  │
    │   │   WiFi      │    │    CPU      │    │   Flash     │    │    GPIO     │  │
    │   │ 802.11b/g/n │    │  80/160MHz  │    │   4MB       │    │   17 pins   │  │
    │   │  Tensilica  │    │  Xtensa LX3 │    │  QSPI       │    │   PWM/I2C   │  │
    │   └─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘  │
    │                                                                              │
    └──────────────────────────────────────────────────────────────────────────────┘
                                        │
           ┌────────────────────────────┼────────────────────────────┐
           │                            │                            │
           ▼                            ▼                            ▼
    ┌─────────────┐              ┌─────────────┐              ┌─────────────┐
    │  HC-SR04    │              │  HC-SR501   │              │  MG996R     │
    │             │              │             │              │             │
    │ Ultrasonic  │              │    PIR      │              │   Servo     │
    │ 2cm-400cm   │              │   Motion    │              │  0-180°     │
    │ ±3mm        │              │   7m range  │              │  Torque:15kg│
    └─────────────┘              └─────────────┘              └─────────────┘
           │                            │                            │
           │ TRIG: 10µs pulse           │ Digital OUT                │ PWM Signal
           │ ECHO: Time measurement     │ HIGH when motion           │ 50Hz, 1-2ms
           │                            │                            │
           ▼                            ▼                            ▼
    ┌───────────────────────────────────────────────────────────────────────┐
    │                        SIGNAL PROCESSING                              │
    │                                                                       │
    │  Distance = (ECHO_time × 0.034) / 2                                  │
    │  Object detected if: Distance < THRESHOLD && PIR == HIGH             │
    │  Servo angle: map(0-180) to PWM(544-2400µs)                          │
    └───────────────────────────────────────────────────────────────────────┘
```

### 2. Firmware Architecture

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                             FIRMWARE ARCHITECTURE                                    │
│                              (ESP8266 Arduino)                                       │
└─────────────────────────────────────────────────────────────────────────────────────┘

    setup()
        │
        ├── Initialize Serial (115200)
        ├── Configure GPIO pins
        ├── Initialize I2C LCD
        ├── Attach Servo
        ├── Perform Startup Sweep
        ├── Setup WiFi AP
        └── Setup Web Server
                │
                ▼
    loop()  ◄────────────────────────────────────────────────────┐
        │                                                         │
        ├── server.handleClient()    ◄── Handle HTTP requests    │
        │                                                         │
        ├── checkPIR()               ◄── Read motion sensor      │
        │       │                                                 │
        │       └── Update pirTriggered flag                     │
        │                                                         │
        ├── performRadarSweep()      ◄── If radarEnabled         │
        │       │                                                 │
        │       ├── Move servo by RADAR_STEP                     │
        │       ├── measureDistance()                            │
        │       ├── Store in radarBuffer[]                       │
        │       └── registerDetection() if < threshold           │
        │                                                         │
        ├── processDetections()      ◄── Update object list      │
        │       │                                                 │
        │       ├── Remove stale objects (>5s)                   │
        │       └── Calculate alert level                        │
        │                                                         │
        ├── performDeauth()          ◄── If deauthEnabled        │
        │       │                                                 │
        │       ├── Set channel                                  │
        │       └── Send deauth packets                          │
        │                                                         │
        ├── updateLCD()              ◄── Every 500ms             │
        │                                                         │
        ├── handleAlerts()           ◄── LED/Buzzer control      │
        │                                                         │
        └── yield()                  ◄── Allow WiFi processing   │
                │                                                 │
                └─────────────────────────────────────────────────┘


    ┌─────────────────────────────────────────────────────────────┐
    │                    HTTP ENDPOINTS                            │
    ├─────────────────────────────────────────────────────────────┤
    │  GET  /           → HTML status page                        │
    │  GET  /status     → JSON system status                      │
    │  GET  /radar      → JSON radar data (180 points)            │
    │  GET  /scan       → JSON WiFi networks                      │
    │  POST /deauth/start?bssid=XX&channel=X → Start attack      │
    │  GET  /deauth/stop → Stop attack                            │
    │  GET  /arm        → Arm system                              │
    │  GET  /disarm     → Disarm system                           │
    │  GET  /servo?angle=X → Manual servo control                 │
    └─────────────────────────────────────────────────────────────┘
```

### 3. Server Architecture

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                             SERVER ARCHITECTURE                                      │
│                              (Python aiohttp)                                        │
└─────────────────────────────────────────────────────────────────────────────────────┘

    main()
        │
        ├── print_banner()
        │
        └── init_app()
                │
                ├── Create DroneDefenseServer instance
                │       │
                │       ├── _setup_routes()
                │       │       │
                │       │       ├── Static files: /static/*
                │       │       ├── Dashboard: /
                │       │       ├── WebSocket: /ws
                │       │       └── API: /api/*
                │       │
                │       └── _setup_cors()
                │
                ├── on_startup()
                │       │
                │       ├── Create aiohttp ClientSession
                │       └── Start _poll_esp() background task
                │
                └── web.run_app()


    ┌─────────────────────────────────────────────────────────────┐
    │                  ASYNC TASK FLOW                             │
    └─────────────────────────────────────────────────────────────┘

         ┌────────────────┐         ┌────────────────┐
         │   Web Server   │         │   ESP Poller   │
         │   (aiohttp)    │         │   (async)      │
         └───────┬────────┘         └───────┬────────┘
                 │                          │
                 │ Handle HTTP              │ Poll every 100ms
                 │ requests                 │
                 │                          │
                 ▼                          ▼
    ┌───────────────────────────────────────────────────────────┐
    │                    SystemState                             │
    │                                                           │
    │   armed: bool           objects: List[DetectedObject]     │
    │   radar_enabled: bool   networks: List[WiFiNetwork]       │
    │   deauth_active: bool   logs: List[dict]                  │
    │   current_angle: int    radar_data: List[int]             │
    │   esp_connected: bool   start_time: datetime              │
    └───────────────────────────────────────────────────────────┘
                 │
                 │ Broadcast via WebSocket
                 │
                 ▼
    ┌───────────────────────────────────────────────────────────┐
    │                   Web Dashboard                            │
    │                   (JavaScript)                             │
    │                                                           │
    │   DroneDefenseSystem class                                │
    │   ├── Canvas radar rendering                              │
    │   ├── WebSocket connection                                │
    │   ├── UI state management                                 │
    │   └── User interaction handlers                           │
    └───────────────────────────────────────────────────────────┘
```

### 4. Dashboard Architecture

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                            DASHBOARD ARCHITECTURE                                    │
│                            (HTML/CSS/JavaScript)                                     │
└─────────────────────────────────────────────────────────────────────────────────────┘

    ┌─────────────────────────────────────────────────────────────────────────────┐
    │                              index.html                                      │
    │                                                                             │
    │   ┌─────────────────────────────────────────────────────────────────────┐   │
    │   │                          HEADER                                      │   │
    │   │   Logo  |  System Status  |  Connection Status  |  Uptime           │   │
    │   └─────────────────────────────────────────────────────────────────────┘   │
    │                                                                             │
    │   ┌─────────────────────────────────┐  ┌────────────────────────────────┐  │
    │   │                                 │  │        SIDEBAR PANELS          │  │
    │   │         RADAR CANVAS            │  │                                │  │
    │   │                                 │  │  ┌──────────────────────────┐  │  │
    │   │    <canvas id="radarCanvas">    │  │  │    System Controls       │  │  │
    │   │                                 │  │  │    ARM/DISARM, Scan      │  │  │
    │   │    • Semicircle grid            │  │  └──────────────────────────┘  │  │
    │   │    • Sweep line animation       │  │                                │  │
    │   │    • Detection markers          │  │  ┌──────────────────────────┐  │  │
    │   │    • Distance labels            │  │  │   Detected Objects       │  │  │
    │   │                                 │  │  │   Threat level badges    │  │  │
    │   │                                 │  │  └──────────────────────────┘  │  │
    │   ├─────────────────────────────────┤  │                                │  │
    │   │          RADAR INFO             │  │  ┌──────────────────────────┐  │  │
    │   │  Angle | Objects | Nearest | N  │  │  │    WiFi Networks         │  │  │
    │   └─────────────────────────────────┘  │  │    Click to attack       │  │  │
    │                                        │  └──────────────────────────┘  │  │
    │                                        │                                │  │
    │                                        │  ┌──────────────────────────┐  │  │
    │                                        │  │    Activity Log          │  │  │
    │                                        │  │    Time-stamped events   │  │  │
    │                                        │  └──────────────────────────┘  │  │
    │                                        └────────────────────────────────┘  │
    │                                                                             │
    │   ┌─────────────────────────────────────────────────────────────────────┐   │
    │   │                          FOOTER                                      │   │
    │   │   Version Info  |  Author: Kareem-3del  |  Legal Notice             │   │
    │   └─────────────────────────────────────────────────────────────────────┘   │
    └─────────────────────────────────────────────────────────────────────────────┘


    ┌─────────────────────────────────────────────────────────────────────────────┐
    │                            app.js Classes                                    │
    └─────────────────────────────────────────────────────────────────────────────┘

    class DroneDefenseSystem {
        │
        ├── constructor()
        │       ├── Initialize canvas
        │       ├── Setup configuration
        │       └── Initialize state
        │
        ├── init()
        │       ├── setupCanvas()
        │       ├── setupEventListeners()
        │       ├── startAnimation()
        │       └── startDataPolling()
        │
        ├── Rendering Methods
        │       ├── render()           → Main render loop
        │       ├── drawGrid()         → Radar grid circles/lines
        │       ├── drawSweepLine()    → Current angle indicator
        │       ├── drawSweepTrail()   → Fading trail effect
        │       ├── drawDetections()   → Object markers
        │       └── drawLabels()       → Distance/angle text
        │
        ├── Data Methods
        │       ├── fetchRadarData()   → Poll /api/radar
        │       ├── fetchStatus()      → Poll /api/status
        │       └── scanNetworks()     → POST /api/scan
        │
        ├── Control Methods
        │       ├── toggleArm()        → ARM/DISARM system
        │       ├── selectNetwork()    → Select deauth target
        │       ├── startDeauth()      → Begin attack
        │       └── stopDeauth()       → End attack
        │
        └── UI Methods
                ├── updateUI()
                ├── updateRadarStats()
                ├── updateObjectsList()
                ├── renderNetworks()
                ├── addLog()
                └── renderLogs()
    }
```

---

## Data Flow

### Detection Data Flow

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                             DETECTION DATA FLOW                                      │
└─────────────────────────────────────────────────────────────────────────────────────┘

    PHYSICAL WORLD                    ESP8266                        LAPTOP
    ═════════════                    ═══════                        ═══════

    ┌─────────┐                   ┌────────────┐                 ┌────────────┐
    │ OBJECT  │ ──── Sound ────► │ HC-SR04    │                 │            │
    │ (Drone) │      Waves       │ Ultrasonic │                 │            │
    └─────────┘                   └─────┬──────┘                 │            │
         │                              │                        │            │
         │                              │ Distance (cm)          │   Python   │
         │                              ▼                        │   Server   │
         │                        ┌────────────┐                 │            │
         │                        │  ESP8266   │                 │            │
         │                        │ Processing │ ─── HTTP ──────►│            │
         │                        └────────────┘   /radar        │            │
         │                              │                        │            │
         │                              │ radarBuffer[180]       │            │
         │                              ▼                        └─────┬──────┘
         │                        ┌────────────┐                       │
         │ ──── IR Radiation ───► │ HC-SR501   │                       │
         │                        │    PIR     │                       │ WebSocket
         │                        └─────┬──────┘                       │
         │                              │                              ▼
         │                              │ pirTriggered           ┌────────────┐
         │                              ▼                        │   Web      │
         │                        ┌────────────┐                 │ Dashboard  │
         │                        │  Object    │                 │            │
         │ ──── WiFi Signal ────► │ Detection  │ ─── JSON ──────►│  Canvas    │
         │                        │  Logic     │   /status       │  Render    │
         │                        └────────────┘                 │            │
         │                              │                        └────────────┘
         │                              │ alertLevel
         │                              ▼
         │                        ┌────────────┐
         │                        │   Alert    │
         │                        │  Handler   │
         │                        └────────────┘
         │                              │
         │                        ┌─────┴─────┐
         │                        ▼           ▼
         │                   ┌────────┐  ┌────────┐
         │                   │  LCD   │  │ Buzzer │
         │                   └────────┘  │  LED   │
         │                               └────────┘
         │
    ┌────┴────┐
    │ DRONE   │
    │ WiFi AP │ ─────────────────────────────────────────────────┐
    └─────────┘                                                   │
                                                                  │
                              ESP8266 WiFi Scan                   │
                                     │                            │
                                     ▼                            ▼
                              ┌────────────┐              ┌────────────┐
                              │   Drone    │              │  Deauth    │
                              │ Detection  │ ───────────► │   Attack   │
                              │  (SSID)    │              │  (Option)  │
                              └────────────┘              └────────────┘
```

---

## Security Considerations

### Network Security
```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                           SECURITY ARCHITECTURE                                      │
└─────────────────────────────────────────────────────────────────────────────────────┘

    ┌─────────────────────────────────────────────────────────────────────────────┐
    │                      AUTHORIZED USAGE ONLY                                   │
    │                                                                             │
    │   This system is designed for:                                              │
    │   ✓ Educational demonstrations                                              │
    │   ✓ Authorized security research                                            │
    │   ✓ Controlled laboratory environments                                      │
    │   ✓ Private property with owner consent                                     │
    │                                                                             │
    │   This system must NOT be used for:                                         │
    │   ✗ Attacking public WiFi networks                                          │
    │   ✗ Disrupting emergency communications                                     │
    │   ✗ Unauthorized network interference                                       │
    │   ✗ Any illegal activities                                                  │
    └─────────────────────────────────────────────────────────────────────────────┘

    Network Isolation:
    ┌─────────────────────────────────────────────────────────────────────────────┐
    │                                                                             │
    │   ESP8266 creates isolated Access Point (DroneDefense_AP)                  │
    │   Laptop connects directly to ESP8266                                       │
    │   No connection to public internet required                                 │
    │   All traffic stays within local network                                    │
    │                                                                             │
    │   ┌──────────┐                    ┌──────────┐                             │
    │   │  LAPTOP  │ ◄─── WiFi AP ───► │  ESP8266 │                             │
    │   │          │    192.168.4.x     │          │                             │
    │   └──────────┘                    └──────────┘                             │
    │                                        │                                    │
    │                                   No Internet                               │
    │                                   Connection                                │
    │                                                                             │
    └─────────────────────────────────────────────────────────────────────────────┘
```

---

## Performance Specifications

| Parameter | Value | Notes |
|-----------|-------|-------|
| Radar Sweep Speed | ~6°/second | 30ms delay per 2° step |
| Full Sweep Time | ~30 seconds | 0° to 180° and back |
| Detection Range | 2-400 cm | Ultrasonic limitation |
| PIR Range | Up to 7m | Adjustable sensitivity |
| WiFi Scan Time | ~3 seconds | 13 channels |
| Dashboard Update | 100ms | Real-time feel |
| Deauth Rate | ~100 packets/burst | Effective disruption |
| Power Consumption | ~3.5A max | With servo loaded |

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2024 | Initial release |

---

**Document Author:** Kareem-3del
**Project:** Drone Defense System - Engineering College
