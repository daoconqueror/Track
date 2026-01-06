# BLE Indoor Positioning & Contact Tracing System

**Real-time indoor worker tracking using BLE technology with automated contact tracing.**

## Quick Start

### 1. Start the Python Server
```bash
python server_updated.py
```

### 2. Configure & Upload ESP32 Anchors
- Open `esp32_anchor_final.ino` in Arduino IDE
- Update WiFi credentials and server IP
- Set `ANCHOR_ID` to "ANCHOR-1", "ANCHOR-2", or "ANCHOR-3"
- Upload to each ESP32 board

### 3. Launch Mobile App
```bash
# Android
npm run android

# iOS
npm run ios
```

### 4. Open Web Dashboard
```bash
cd web
npm run dev
```

Access at `http://localhost:5173`

## System Components

- **Mobile App** (React Native): Worker tracking device
- **Python Server** (Flask): Position calculation & contact tracing
- **ESP32 Anchors**: Fixed BLE scanners (3 required minimum)
- **Web Dashboard** (React + Vite): Real-time visualization

## Project Structure

```
tracker/
├── App.jsx                      # Mobile app entry
├── screens/                     # Mobile app screens
├── context/BluetoothContext.js  # BLE state management
├── services/                    # Background services
├── server_updated.py            # Python Flask server
├── esp32_anchor_final.ino       # ESP32 firmware
├── web/                         # Web dashboard
│   └── src/BLEGridVisualization.jsx
├── PROJECT_DOCUMENTATION.md     # Complete documentation
└── README.md                    # This file
```

## Key Features

✅ **Real-time Positioning**: Grid-based localization using RSSI trilateration  
✅ **Contact Tracing**: Automatic logging of proximity events  
✅ **Web Visualization**: Live tracking dashboard  
✅ **Cross-platform**: Android & iOS support  
✅ **Background Tracking**: Continues when app minimized  
✅ **Contact History**: Full audit trail of interactions  

## Requirements

- **Mobile**: Android 5.0+ or iOS 11.0+
- **Server**: Python 3.8+, 1GB RAM
- **Hardware**: 3× ESP32 boards
- **Network**: WiFi 2.4GHz, all devices on same network

## Configuration

### Mobile App
Configure in Settings screen or edit default values in `App.jsx`:
- Server URL: `http://172.20.10.4:5000`
- Device name format: `WORK-<USERNAME>`
- TX Power, scan intervals, RSSI threshold

### Python Server
Edit `server_updated.py`:
```python
ROOM_WIDTH = 5.93  # meters
ROOM_LENGTH = 5.96  # meters
GRID_SIZE = 0.3  # 30cm cells
PROXIMITY_THRESHOLD = 2.0  # contact distance
```

### ESP32 Anchors
Edit `esp32_anchor_final.ino`:
```cpp
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";
const char* serverUrl = "http://YOUR_SERVER_IP:5000";
const char* ANCHOR_ID = "ANCHOR-1";  // Change for each anchor
```

## How It Works

1. **Mobile devices** advertise BLE signals with unique IDs
2. **ESP32 anchors** scan for devices and measure RSSI
3. **Python server** receives RSSI data from all anchors
4. **Positioning algorithm** calculates device location using grid-based probabilistic method
5. **Contact tracing** detects when devices are within 2m threshold
6. **Web dashboard** displays real-time positions and contact events

## API Endpoints

- `GET /health` - Server status
- `GET /config` - System configuration
- `GET /devices/positions` - All device positions
- `GET /contacts/active` - Active proximity contacts
- `GET /contacts/history` - Contact event history
- `POST /rssi` - Submit RSSI measurement (from anchors)

WebSocket events: `update_position`, `all_devices`, `active_contacts`, `contact_event`

## Troubleshooting

**No position calculated?**
- Ensure 3 anchors reporting RSSI
- Check device name has "WORK-" prefix
- Verify anchors connected to WiFi and server

**Mobile app not detecting anchors?**
- Grant Bluetooth and Location permissions
- Ensure anchors are powered and advertising
- Check anchor names match ANCHOR-1/2/3

**Web dashboard not updating?**
- Check WebSocket connection in browser console
- Verify server URL in `BLEGridVisualization.jsx`
- Ensure server is running

## Documentation

📖 **Full documentation**: See `PROJECT_DOCUMENTATION.md` for:
- Complete system architecture
- Detailed setup instructions
- File-by-file descriptions
- API reference
- Configuration parameters
- Troubleshooting guide

## Technical Specifications

- **Positioning Method**: Grid-based probabilistic localization
- **Algorithm**: RSSI-based trilateration with Gaussian likelihood
- **Accuracy**: ±1-2 meters typical
- **Grid Cell Size**: 30cm × 30cm
- **Contact Detection**: 2m threshold, 10s minimum duration
- **Update Rate**: ~1 second per device

## Support

For detailed information on any component, refer to `PROJECT_DOCUMENTATION.md`.

---

**Last Updated**: January 6, 2026  
**Version**: 1.0.0
