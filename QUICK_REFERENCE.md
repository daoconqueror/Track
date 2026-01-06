# Quick Reference Guide

## Essential Commands

### Server
```bash
# Start server
python server_updated.py

# With logging
python server_updated.py > server.log 2>&1
```

### Mobile App
```bash
# Install dependencies
npm install

# Run Android
npm run android

# Run iOS (macOS only)
cd ios && bundle exec pod install && cd ..
npm run ios

# Start Metro bundler
npm start
```

### Web Dashboard
```bash
cd web
npm install
npm run dev        # Development
npm run build      # Production build
```

### ESP32
```bash
# Arduino IDE:
1. Open esp32_anchor_final.ino
2. Update ANCHOR_ID ("ANCHOR-1", "ANCHOR-2", or "ANCHOR-3")
3. Update WiFi credentials
4. Update server URL
5. Upload to board
6. Open Serial Monitor (115200 baud)
```

## Configuration Quick Reference

### Mobile App Settings
| Setting | Default | Purpose |
|---------|---------|---------|
| Server URL | http://172.20.10.4:5000 | Backend server address |
| Device Name | WORK-USERNAME | BLE advertisement name |
| TX Power | 0 dBm | Bluetooth signal strength |
| Scan Interval | 3000 ms | How often to scan for devices |
| RSSI Threshold | -90 dBm | Minimum signal to detect |

### Server Configuration
| Parameter | Value | Location |
|-----------|-------|----------|
| Room Width | 5.93 m | Line 27 |
| Room Length | 5.96 m | Line 28 |
| Grid Size | 0.3 m | Line 31 |
| RSSI @ 1m | -69 dBm | Line 23 |
| Path Loss Exp | 3.5 | Line 24 |
| Proximity Threshold | 2.0 m | Line 34 |
| Contact Min Duration | 10 s | Line 35 |

### ESP32 Configuration
| Parameter | Default | Line |
|-----------|---------|------|
| WiFi SSID | "NEGGA" | 12 |
| WiFi Password | "READNIGGAREAD" | 13 |
| Server URL | "http://172.20.10.4:5000" | 14 |
| Anchor ID | "ANCHOR-1" | 17 |

## API Quick Reference

### GET Endpoints
```
/health                        # Server status
/config                        # System configuration
/devices                       # All detected devices
/devices/positions             # Current device positions
/contacts/active               # Active contacts
/contacts/history              # Contact history
/contacts/by-device/<id>       # Contacts for specific device
/grid/heatmap                  # Probability heatmap
```

### POST Endpoints
```
/rssi                          # Submit RSSI data (from anchors)
```

### WebSocket Events
```javascript
// Incoming (Server → Client)
socket.on('update_position', callback)   // Single device update
socket.on('all_devices', callback)       // All devices update
socket.on('active_contacts', callback)   // Active contacts
socket.on('contact_event', callback)     # New/ended contact

// Outgoing (Client → Server)
socket.emit('connect')
socket.emit('disconnect')
```

## Common Issues & Fixes

| Issue | Quick Fix |
|-------|-----------|
| Position not calculating | Check all 3 anchors reporting RSSI |
| Mobile app crashes | Grant Bluetooth + Location permissions |
| ESP32 won't connect | Verify WiFi credentials, use 2.4GHz network |
| No web updates | Check WebSocket connection, verify server URL |
| Poor accuracy | Adjust RSSI_AT_1M and PATH_LOSS_EXP for your environment |

## File Locations

| File | Purpose |
|------|---------|
| `PROJECT_DOCUMENTATION.md` | Complete system documentation |
| `README.md` | Project overview & quick start |
| `QUICK_REFERENCE.md` | This file - commands & settings |
| `server_updated.py` | Python Flask server |
| `esp32_anchor_final.ino` | ESP32 firmware |
| `App.jsx` | Mobile app entry point |
| `web/src/BLEGridVisualization.jsx` | Web dashboard |

## Default Credentials & URLs

| Component | Default Value |
|-----------|---------------|
| WiFi SSID | "NEGGA" |
| WiFi Password | "READNIGGAREAD" |
| Server IP | 172.20.10.4 |
| Server Port | 5000 |
| Web Dashboard Dev | http://localhost:5173 |
| Device ID Format | WORK-<USERNAME> |

## Anchor Positions

| Anchor | Position (x, y) | Location |
|--------|-----------------|----------|
| ANCHOR-1 | (0.0, 0.0) | Bottom-left corner |
| ANCHOR-2 | (5.93, 0.0) | Bottom-right corner |
| ANCHOR-3 | (2.97, 5.96) | Top-center |

## Required Permissions

### Android
- Bluetooth
- Bluetooth Admin
- Bluetooth Scan
- Bluetooth Connect
- Bluetooth Advertise
- Location (Fine & Coarse)
- Foreground Service

### iOS
- Bluetooth (NSBluetoothAlwaysUsageDescription)
- Bluetooth Peripheral (NSBluetoothPeripheralUsageDescription)

## Status Indicators

### Server Logs
```
🚀 Server started
🎯 Position calculated
🤝 Contact detected
✅ Contact ended
❌ Error occurred
```

### ESP32 Serial Output
```
>>> WORKER DETECTED <<<   # Device found
Sending to server:        # RSSI data sent
Server Response:          # Server acknowledged
HTTP Response code: 200   # Success
```

## Performance Tips

| Aspect | Recommendation |
|--------|----------------|
| Battery Life | Increase scan interval to 5000ms+ |
| Accuracy | Position anchors at perimeter, minimize obstacles |
| Server Load | Increase grid size to 0.5m for faster computation |
| Update Rate | Adjust RSSI_TIMEOUT (default 3000ms) |

---

For full details, see `PROJECT_DOCUMENTATION.md`
