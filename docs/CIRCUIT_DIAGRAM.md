# Circuit Diagram & Wiring Guide

## Author: Kareem-3del
## Drone Defense System - Hardware Connections

---

## ASCII Circuit Diagram

```
                                    ┌─────────────────────────────────────────┐
                                    │         DRONE DEFENSE SYSTEM            │
                                    │         Hardware Architecture           │
                                    └─────────────────────────────────────────┘


    ┌─────────────────┐                     ┌─────────────────────────────────────────────────┐
    │  POWER SUPPLY   │                     │              NodeMCU ESP8266                    │
    │   5V 30A        │                     │                                                 │
    │                 │                     │    3V3 ─────────────────┐                       │
    │   (+) ──────────┼──────┬──────────────┼── VIN                   │                       │
    │                 │      │              │                         │                       │
    │   (-) ──────────┼──────┼──────────────┼── GND                   │                       │
    │                 │      │              │                         │                       │
    └─────────────────┘      │              │    D0  (GPIO16) ────────┼───── LED_ALERT        │
                             │              │    D1  (GPIO5)  ────────┼───── I2C SCL (LCD)    │
                             │              │    D2  (GPIO4)  ────────┼───── I2C SDA (LCD)    │
                             │              │    D3  (GPIO0)  ────────┼───── (Reserved)       │
                             │              │    D4  (GPIO2)  ────────┼───── SERVO_SIGNAL     │
                             │              │    D5  (GPIO14) ────────┼───── ULTRASONIC_TRIG  │
                             │              │    D6  (GPIO12) ────────┼───── ULTRASONIC_ECHO  │
                             │              │    D7  (GPIO13) ────────┼───── PIR_SIGNAL       │
                             │              │    D8  (GPIO15) ────────┼───── BUZZER           │
                             │              │                         │                       │
                             │              └─────────────────────────┼───────────────────────┘
                             │                                        │
                             │                                        │
        ┌────────────────────┼────────────────────────────────────────┼────────────────────────────┐
        │                    │                                        │                            │
        │                    │                                        │                            │
        ▼                    ▼                                        ▼                            │
┌───────────────┐   ┌───────────────────┐                   ┌─────────────────┐                   │
│   MG996R      │   │   HC-SR04         │                   │   I2C LCD 16x2  │                   │
│   SERVO       │   │   ULTRASONIC      │                   │   or 20x4       │                   │
│               │   │                   │                   │                 │                   │
│ ┌───┐ ┌───┐  │   │  ┌───────────┐    │                   │ ┌─────────────┐ │                   │
│ │VCC│ │GND│  │   │  │ TRIG  VCC │    │                   │ │ VCC GND SDA │ │                   │
│ │   │ │   │  │   │  │           │    │                   │ │     SCL     │ │                   │
│ │SIG│ │   │  │   │  │ ECHO  GND │    │                   │ └──┬──┬──┬──┬─┘ │                   │
│ └─┬─┘ └─┬─┘  │   │  └──┬──┬──┬──┬┘   │                   │    │  │  │  │   │                   │
│   │     │    │   │     │  │  │  │    │                   └────┼──┼──┼──┼───┘                   │
└───┼─────┼────┘   └─────┼──┼──┼──┼────┘                        │  │  │  │                       │
    │     │              │  │  │  │                             │  │  │  │                       │
    │     │              │  │  │  │                             │  │  │  │                       │
    │     │              │  │  │  └───────────────── GND ───────┼──┘  │  └──────── D1 (SCL)     │
    │     │              │  │  │                                │     │                          │
    │     │              │  │  └──────────────────── 5V ────────┘     └─────────── D2 (SDA)     │
    │     │              │  │                                                                    │
    │     │              │  └─────────────────────── D6 (ECHO)                                  │
    │     │              │                                                                       │
    │     │              └────────────────────────── D5 (TRIG)                                  │
    │     │                                                                                      │
    │     └──────────────────────────────────────── GND ────────────────────────────────────────┤
    │                                                                                            │
    └────────────────────────────────────────────── D4 (Signal)                                 │
                                                                                                 │
                                                                                                 │
┌───────────────┐            ┌───────────────┐           ┌───────────────┐                      │
│  PIR SENSOR   │            │    BUZZER     │           │   ALERT LED   │                      │
│  HC-SR501     │            │   (Active)    │           │   (Red/Green) │                      │
│               │            │               │           │               │                      │
│ ┌───────────┐ │            │ ┌───────────┐ │           │ ┌───────────┐ │                      │
│ │VCC SIG GND│ │            │ │ (+)   (-) │ │           │ │ A     K   │ │                      │
│ └─┬───┬───┬─┘ │            │ └──┬─────┬──┘ │           │ └─┬─────┬───┘ │                      │
│   │   │   │   │            │    │     │    │           │   │     │     │                      │
└───┼───┼───┼───┘            └────┼─────┼────┘           └───┼─────┼─────┘                      │
    │   │   │                     │     │                    │     │                            │
    │   │   │                     │     │                    │ 220Ω│                            │
    │   │   │                     │     │                    └──┬──┘                            │
    │   │   │                     │     │                       │                               │
    │   │   └──────── GND ────────┼─────┼───────────────────────┼───────────────────────────────┘
    │   │                         │     │                       │
    │   └───────────── D7 ────────┘     │                       │
    │                                   │                       │
    └──────────────── 5V ───────────────┤                       │
                                        │                       │
                                        └─── D8 ────────────────┘
                                                                │
                                                                └─── D0 (through 220Ω resistor)


```

---

## Component Details & Connections

### 1. NodeMCU ESP8266 (Main Controller)

| Pin | GPIO | Function | Connected To |
|-----|------|----------|--------------|
| VIN | - | 5V Input | Power Supply (+) |
| GND | - | Ground | Power Supply (-), All GND |
| D0 | GPIO16 | Alert LED | LED Anode (through 220Ω) |
| D1 | GPIO5 | I2C SCL | LCD SCL Pin |
| D2 | GPIO4 | I2C SDA | LCD SDA Pin |
| D4 | GPIO2 | Servo Signal | MG996R Signal (Orange) |
| D5 | GPIO14 | Ultrasonic Trigger | HC-SR04 TRIG |
| D6 | GPIO12 | Ultrasonic Echo | HC-SR04 ECHO |
| D7 | GPIO13 | PIR Signal | HC-SR501 OUT |
| D8 | GPIO15 | Buzzer | Buzzer (+) |
| 3V3 | - | 3.3V Output | (Available for 3.3V devices) |

---

### 2. MG996R Servo Motor

```
        ┌─────────────────┐
        │    MG996R       │
        │                 │
        │  ┌───────────┐  │
        │  │           │  │
        │  │  MOTOR    │  │
        │  │           │  │
        │  └───────────┘  │
        │                 │
        │   [==GEAR==]    │
        │                 │
        └────────┬────────┘
                 │
          ┌──────┴──────┐
          │  3 WIRES    │
          │             │
          │  Brown: GND │────► GND (Power Supply)
          │  Red:   VCC │────► 5V (Power Supply)
          │  Orange:SIG │────► D4 (GPIO2)
          │             │
          └─────────────┘
```

**Important Notes:**
- Connect servo VCC directly to 5V 30A power supply, NOT to ESP8266
- Servo draws up to 2.5A under load
- Use short, thick wires for power connections

---

### 3. HC-SR04 Ultrasonic Sensor

```
         ┌─────────────────────┐
         │      HC-SR04        │
         │   ┌───┐    ┌───┐    │
         │   │ T │    │ R │    │
         │   │   │    │   │    │
         │   └───┘    └───┘    │
         │  Transmit  Receive  │
         │                     │
         │  VCC TRIG ECHO GND  │
         └──┬───┬────┬────┬────┘
            │   │    │    │
            │   │    │    └────► GND
            │   │    └─────────► D6 (GPIO12)
            │   └──────────────► D5 (GPIO14)
            └──────────────────► 5V
```

**Mounting Position:**
- Mount on servo horn facing outward
- Keep wires flexible for rotation
- Use 4-pin JST connector for easy assembly

---

### 4. PIR Motion Sensor (HC-SR501)

```
         ┌─────────────────────┐
         │      HC-SR501       │
         │                     │
         │    ┌───────────┐    │
         │    │  FRESNEL  │    │
         │    │   LENS    │    │
         │    └───────────┘    │
         │                     │
         │  ┌─────────────┐    │
         │  │ Sensitivity │    │ ◄── Adjust for range
         │  │   Trimpot   │    │
         │  └─────────────┘    │
         │                     │
         │  ┌─────────────┐    │
         │  │  Time Delay │    │ ◄── Adjust for hold time
         │  │   Trimpot   │    │
         │  └─────────────┘    │
         │                     │
         │   VCC  OUT  GND     │
         └────┬───┬────┬───────┘
              │   │    │
              │   │    └───────► GND
              │   └────────────► D7 (GPIO13)
              └────────────────► 5V
```

**Calibration:**
- Sensitivity: Turn clockwise for longer range (up to 7m)
- Time Delay: Set to minimum (~3 sec) for faster response
- Allow 60 seconds warm-up time after power on

---

### 5. I2C LCD Display (16x2 or 20x4)

```
         ┌─────────────────────────────────┐
         │           LCD 16x2              │
         │  ┌───────────────────────────┐  │
         │  │                           │  │
         │  │    DRONE DEFENSE          │  │
         │  │    Armed: YES  Obj: 2     │  │
         │  │                           │  │
         │  └───────────────────────────┘  │
         │                                 │
         │        I2C BACKPACK             │
         │  ┌─────────────────────────┐    │
         │  │  GND VCC SDA SCL        │    │
         │  └───┬───┬───┬───┬─────────┘    │
         └──────┼───┼───┼───┼──────────────┘
                │   │   │   │
                │   │   │   └──────────► D1 (GPIO5/SCL)
                │   │   └──────────────► D2 (GPIO4/SDA)
                │   └──────────────────► 5V
                └──────────────────────► GND
```

**I2C Address:** Usually 0x27 or 0x3F
- Scan with I2C scanner sketch if display doesn't work

---

### 6. Buzzer & LED Alert

```
    BUZZER (Active Type)                    LED (5mm)

         ┌─────┐                              │
         │  +  │                             ╱│╲
         │     │                            ╱ │ ╲
         │  -  │                           ╱  │  ╲
         └──┬──┘                          ────┴────
            │                               │   │
    (+) ────┼────► D8 (GPIO15)             │   │
            │                               │   │
    (-) ────┴────► GND                     ╱    │
                                         ╱     │
                                    220Ω       │
                                        │      │
                                        └──────┼───► D0 (GPIO16)
                                               │
                                               └───► GND
```

---

## Complete Wiring Table

| Component | Wire Color | From | To |
|-----------|------------|------|-----|
| **POWER** |
| Power Supply | Red | (+) | VIN, Servo VCC, Sensors VCC |
| Power Supply | Black | (-) | GND Rail |
| **SERVO** |
| MG996R | Brown | GND | GND Rail |
| MG996R | Red | VCC | 5V (Power Supply Direct) |
| MG996R | Orange | Signal | D4 (GPIO2) |
| **ULTRASONIC** |
| HC-SR04 | Red | VCC | 5V Rail |
| HC-SR04 | Black | GND | GND Rail |
| HC-SR04 | Yellow | TRIG | D5 (GPIO14) |
| HC-SR04 | Green | ECHO | D6 (GPIO12) |
| **PIR** |
| HC-SR501 | Red | VCC | 5V Rail |
| HC-SR501 | Black | GND | GND Rail |
| HC-SR501 | Yellow | OUT | D7 (GPIO13) |
| **LCD** |
| LCD I2C | Red | VCC | 5V Rail |
| LCD I2C | Black | GND | GND Rail |
| LCD I2C | Yellow | SDA | D2 (GPIO4) |
| LCD I2C | Blue | SCL | D1 (GPIO5) |
| **BUZZER** |
| Buzzer | Red | (+) | D8 (GPIO15) |
| Buzzer | Black | (-) | GND Rail |
| **LED** |
| Alert LED | Red | Anode | D0 via 220Ω |
| Alert LED | Black | Cathode | GND Rail |

---

## Power Distribution

```
                    POWER SUPPLY 5V 30A
                    ═══════════════════
                            │
                            │
              ┌─────────────┼─────────────┐
              │             │             │
              ▼             ▼             ▼
         ┌────────┐    ┌────────┐    ┌────────┐
         │ ESP8266│    │ SERVO  │    │SENSORS │
         │  ~500mA│    │ ~2.5A  │    │ ~200mA │
         └────────┘    └────────┘    └────────┘

         Total Max: ~3.5A (You have 30A - plenty of headroom!)
```

**Power Tips:**
- Use thick wires (18 AWG or lower) for main power lines
- Add 100µF capacitor near servo for stability
- Keep power wires as short as possible

---

## Mechanical Assembly

### Radar Mount Structure

```
                    ┌───────────────────┐
                    │   ULTRASONIC      │ ◄── HC-SR04 mounted here
                    │   SENSOR          │     (on rotating platform)
                    │   ┌───┐  ┌───┐    │
                    │   │ T │  │ R │    │
                    │   └───┘  └───┘    │
                    └─────────┬─────────┘
                              │
                    ┌─────────┴─────────┐
                    │   SERVO HORN      │ ◄── Attach sensor to servo horn
                    │   (Aluminum)      │
                    └─────────┬─────────┘
                              │
                    ┌─────────┴─────────┐
                    │      MG996R       │ ◄── Servo motor
                    │      SERVO        │
                    │                   │
                    └─────────┬─────────┘
                              │
                    ┌─────────┴─────────┐
                    │    BASE MOUNT     │ ◄── Fixed to enclosure
                    │    (3D Printed    │
                    │     or Wood)      │
                    └───────────────────┘


        TOP VIEW OF SWEEP:

                     0° ─────────────────────── 180°
                        ╲                     ╱
                         ╲                   ╱
                          ╲                 ╱
                           ╲               ╱
                            ╲             ╱
                             ╲           ╱
                              ╲         ╱
                               ╲       ╱
                                ╲     ╱
                                 ╲   ╱
                                  ╲ ╱
                                   │
                                 SERVO
                                 (90° = Center)
```

---

## Recommended Additions

Based on your 5V 30A power supply, you can add these components:

### 1. **RF Antenna Module (nRF24L01+PA+LNA)**
   - Extends detection range
   - Can detect drone RF communications
   - Connect: VCC→3.3V, GND→GND, CE→D3, CSN→D8, SCK→D5, MOSI→D7, MISO→D6

### 2. **GPS Module (NEO-6M)**
   - Log detection locations
   - Track movement patterns
   - Connect: VCC→5V, GND→GND, TX→RX, RX→TX

### 3. **SD Card Module**
   - Store detection logs
   - Record WiFi signatures
   - Connect via SPI

### 4. **OLED Display (SSD1306)**
   - More detailed graphics
   - Better visibility
   - Uses same I2C as LCD

### 5. **External WiFi Antenna**
   - Better signal for deauth
   - Extended scanning range
   - Requires ESP8266 with U.FL connector

---

## Safety Notes

1. **Power Safety**
   - Never short circuit the power supply
   - Use fuses on main power lines
   - Keep away from water

2. **Legal Compliance**
   - Only use in authorized laboratory environment
   - Deauthentication is illegal on public networks
   - For educational demonstration only

3. **RF Safety**
   - Keep away from medical devices
   - Do not interfere with emergency communications
   - Use in shielded environment if available

---

## Troubleshooting

| Issue | Possible Cause | Solution |
|-------|---------------|----------|
| Servo jitters | Insufficient power | Connect servo directly to power supply |
| LCD not showing | Wrong I2C address | Run I2C scanner sketch |
| Ultrasonic returns max | Wiring issue | Check TRIG/ECHO connections |
| PIR always triggered | Sensitivity too high | Adjust trimpot counter-clockwise |
| ESP8266 resets | Power brownout | Add capacitors, check connections |
| No WiFi networks found | Interference | Move away from metal objects |

---

**Document Version:** 1.0
**Author:** Kareem-3del
**Project:** Drone Defense System - Engineering College
