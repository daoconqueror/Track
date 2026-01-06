# BLE Indoor Positioning & Contact Tracing System

## Executive Summary

This project implements a comprehensive **Bluetooth Low Energy (BLE) Indoor Positioning System** with **real-time contact tracing capabilities**. The system uses trilateration-based grid localization to track worker movements within indoor spaces and automatically logs proximity events for contact tracing purposes.

### Key Features

- ✅ Real-time indoor positioning using BLE RSSI measurements
- ✅ Grid-based probabilistic localization algorithm
- ✅ Automated contact tracing and proximity detection
- ✅ Cross-platform mobile application (Android/iOS)
- ✅ Web-based visualization dashboard
- ✅ ESP32-based anchor nodes for positioning
- ✅ Historical tracking and contact history

### Technology Stack

- **Mobile App**: React Native 0.82.1
- **Backend Server**: Python Flask + SocketIO
- **Web Dashboard**: React 18 + Vite + TailwindCSS
- **Hardware**: ESP32 Development Boards
- **Communication**: BLE 4.0+, WebSocket, REST API

---

## System Architecture

### Overview

The system consists of four main components:

```
┌─────────────────┐
│  Mobile App     │ ◄─── BLE ───► ┌─────────────────┐
│  (React Native) │                │  ESP32 Anchors  │
└────────┬────────┘                └────────┬────────┘
         │                                  │
         │ HTTP/WebSocket                   │ HTTP
         │                                  │
         ▼                                  ▼
    ┌────────────────────────────────────────┐
    │     Python Flask Server                │
    │  - Position Calculation                │
    │  - Contact Tracing Logic               │
    │  - Real-time Broadcasting              │
    └────────┬───────────────────────────────┘
             │
             │ WebSocket
             ▼
    ┌─────────────────┐
    │  Web Dashboard  │
    │  (React + Vite) │
    └─────────────────┘
```

### Component Descriptions

#### 1. **Mobile Application (React Native)**

The mobile app runs on worker devices and:
- Advertises BLE signals with unique device ID (format: `WORK-<USERNAME>`)
- Scans for anchor nodes and other workers
- Communicates with the server
- Displays tracking status and contact history
- Manages user settings and configuration

#### 2. **ESP32 Anchor Nodes**

Fixed position nodes that:
- Scan for mobile devices
- Measure RSSI values
- Report measurements to the server
- Advertise their presence for device discovery

**Anchor Positions** (configured for 5.93m × 5.96m room):
- ANCHOR-1: (0.0, 0.0) - Bottom-left
- ANCHOR-2: (5.93, 0.0) - Bottom-right
- ANCHOR-3: (2.97, 5.96) - Top-center

#### 3. **Python Server**

Central processing unit that:
- Receives RSSI data from anchors
- Calculates device positions using grid-based localization
- Detects proximity events (devices within 2m)
- Manages contact tracing logic
- Broadcasts real-time updates via WebSocket
- Provides REST API endpoints

**Algorithm**: Grid-based probabilistic localization
- Divides room into 30cm × 30cm cells
- Calculates probability for each cell using Gaussian likelihood
- Uses weighted average for final position estimate
- Path-loss model: RSSI @ 1m = -69dBm, n = 3.5

#### 4. **Web Dashboard**

Real-time visualization interface showing:
- Live device positions on grid
- Active proximity contacts
- Contact history timeline
- Device tracking statistics
- Heatmap visualization

---

## Project Structure

```
tracker/
├── mobile app (React Native)
│   ├── App.jsx                      # Main app entry point
│   ├── screens/                     # Application screens
│   │   ├── SetupScreen.jsx          # Initial user setup
│   │   ├── TrackingScreen.jsx       # Main tracking interface
│   │   ├── ContactsScreen.jsx       # Active contacts view
│   │   ├── HistoryScreen.jsx        # Contact history
│   │   └── SettingsScreen.jsx       # App configuration
│   ├── context/
│   │   └── BluetoothContext.js      # BLE state management
│   ├── services/
│   │   └── BackgroundService.js     # Background tracking
│   ├── package.json                 # Mobile dependencies
│   ├── android/                     # Android build config
│   ├── ios/                         # iOS build config
│   └── ...config files
│
├── backend server (Python)
│   └── server_updated.py            # Flask server + positioning logic
│
├── hardware (ESP32)
│   └── esp32_anchor_final.ino       # Arduino code for anchors
│
├── web dashboard (React + Vite)
│   ├── web/
│   │   ├── src/
│   │   │   ├── main.jsx             # Web app entry
│   │   │   ├── BLEGridVisualization.jsx  # Main dashboard component
│   │   │   └── index.css            # Styles
│   │   ├── index.html               # HTML template
│   │   ├── package.json             # Web dependencies
│   │   ├── vite.config.js           # Vite configuration
│   │   └── tailwind.config.js       # Tailwind CSS config
│
├── PROJECT_DOCUMENTATION.md         # This file
└── README.md                        # Basic React Native guide
```

---

## Detailed File Descriptions

### Mobile Application Files

#### **`App.jsx`**
Main application component that:
- Manages navigation between screens
- Handles initial setup flow
- Configures bottom tab navigation
- Stores user preferences in AsyncStorage
- Generates unique device IDs (WORK-USERNAME format)

#### **`screens/SetupScreen.jsx`**
Initial onboarding screen:
- Collects user's name
- Creates device identifier
- Initializes default settings
- One-time setup (stored in AsyncStorage)

#### **`screens/TrackingScreen.jsx`**
Primary tracking interface:
- Displays BLE scanning status
- Shows nearby anchors
- Lists detected workers
- Real-time RSSI values
- Distance estimates
- Start/stop tracking controls

#### **`screens/ContactsScreen.jsx`**
Active contacts view:
- Shows current proximity events
- Lists workers within 2m threshold
- Real-time contact duration
- Distance information
- Contact timestamps

#### **`screens/HistoryScreen.jsx`**
Historical data view:
- Past contact events
- Duration and distance logs
- Filterable timeline
- Export functionality
- Date-based grouping

#### **`screens/SettingsScreen.jsx`**
Configuration panel:
- Device name management
- Server URL configuration
- BLE parameters (TX power, scan interval)
- RSSI threshold settings
- App information
- Reset options

#### **`context/BluetoothContext.js`**
Global BLE state management (177 lines):

**Core Functionality**:
- React Context for sharing Bluetooth state across the app
- Permission handling
 for Android (BLUETOOTH_SCAN, BLUETOOTH_CONNECT, BLUETOOTH_ADVERTISE, ACCESS_FINE_LOCATION)
- Device ID generation and management
- Settings persistence via AsyncStorage
- Integration with custom native Bluetooth module

**Critical Implementation**:
The app uses a **custom native Android module** (`BluetoothAdvertiser`) because React Native's standard BLE libraries didn't support simultaneous advertising and scanning, which is essential for this use case. This was a major challenge that required writing native Java code.

**Permission Handling**:
```javascript
// Android 12+ (API 31+) requires these specific permissions
const permissions = await PermissionsAndroid.requestMultiple([
  PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
  PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
  PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
  PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
]);
```

**Key Methods**:
- `initializeBluetooth()` - Request permissions and initialize BLE
- `generateDeviceId()` - Create unique ID in format `WORK-<USERNAME>`
- `startTracking()` - Start background BLE service
- `stopTracking()` - Stop all BLE operations
- `updateSettings()` - Persist configuration changes

**Native Module Integration**:
```javascript
const { BluetoothAdvertiser } = NativeModules;
```

This references the custom native module at [`android/app/src/main/java/com/tracker/BluetoothAdvertiser.java`](file:///home/Arktech/Track/tracker/android/app/src/main/java/com/tracker/BluetoothAdvertiser.java).

#### **`services/BackgroundService.js`**
Background task service (268 lines):

**Purpose**:
Continues tracking when app is minimized using `react-native-background-actions`.

**Core Operations**:
1. **Start Advertising**: Makes device discoverable
   ```javascript
   await BluetoothAdvertiser.startAdvertising({
     deviceName: settings.deviceName,
     txPower: settings.txPower,
     serviceUUID: SERVICE_UUID,
   });
   ```

2. **Start Scanning**: Detect other devices
   ```javascript
   await BluetoothAdvertiser.startScanning();
   ```

3. **Listen for Discoveries**: Handle scan results
   ```javascript
   advertiserEmitter.addListener('onDeviceDiscovered', handleDeviceDiscovery);
   ```

**Device Discovery Flow**:
- Receives BLE scan results from native module
- Filters devices by RSSI threshold
- Calculates distance using RSSI
- Saves to contact history
- Sends data to Flask server
- Updates UI context

**Battery Optimization**:
- Periodic cleanup of stale devices (10s timeout)
- Configurable scan intervals
- Low-latency scanning mode for accuracy

---

### Native Android Module

#### **`android/app/src/main/java/com/tracker/BluetoothAdvertiser.java`**

**THIS IS THE CRITICAL PIECE** - Custom native Android module (315 lines) created to solve the fundamental challenge of this project.

**The Problem**:
Standard React Native BLE libraries (like `react-native-ble-plx`) don't support **simultaneous BLE advertising AND scanning**. The mobile devices need to:
1. **Advertise** their presence (so anchors and other workers can detect them)
2. **Scan** for other devices (to detect nearby workers and anchors)

This requires low-level Android BLE API access that wasn't available in existing React Native libraries.

**The Solution**:
Created a custom `ReactContextBaseJavaModule` that directly interfaces with Android's BLE APIs:

```java
import android.bluetooth.le.BluetoothLeAdvertiser;  // For advertising
import android.bluetooth.le.BluetoothLeScanner;     // For scanning
```

**Key Components**:

1. **BLE Advertising** (Lines 64-156):
   ```java
   @ReactMethod
   public void startAdvertising(ReadableMap options, Promise promise) {
       // Set device name to WORK-USERNAME
       bluetoothAdapter.setName(deviceName);
       
       // Configure advertising settings
       AdvertiseSettings settings = new AdvertiseSettings.Builder()
           .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
           .setTxPowerLevel(txPower)
           .setConnectable(false)
           .setTimeout(0)
           .build();
       
       // Start advertising with service UUID
       advertiser.startAdvertising(settings, data, scanResponse, advertiseCallback);
   }
   ```

2. **BLE Scanning** (Lines 179-244):
   ```java
   @ReactMethod
   public void startScanning(Promise promise) {
       ScanSettings scanSettings = new ScanSettings.Builder()
           .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
           .build();
       
       scanner.startScan(null, scanSettings, scanCallback);
   }
   ```

3. **Device Discovery Handler** (Lines 267-287):
   ```java
   private void handleScanResult(ScanResult result) {
       String deviceName = device.getName();
       
       // Filter: Only process WORK- devices
       if (deviceName == null || !deviceName.contains("WORK-")) {
           return;
       }
       
       // Extract RSSI and send to React Native
       int rssi = result.getRssi();
       sendEvent("onDeviceDiscovered", deviceData);
   }
   ```

**React Native Bridge**:
- Exposes methods to JavaScript via `@ReactMethod` annotations
- Sends scan results back via `DeviceEventManagerModule`
- Handles promises for async operations

**Challenge Solved**:
This module enables the mobile app to act as both a **beacon** (advertising) and a **scanner** simultaneously, which is the foundation of the entire peer-to-peer tracking system. Without this custom native code, the project wouldn't work.

#### **`android/app/src/main/AndroidManifest.xml`**

**Permissions Required** (Lines 10-33):

The app requires extensive permissions for BLE functionality, which was another challenge to configure correctly:

```xml
<!-- Core Bluetooth Permissions -->
<uses-permission android:name="android.permission.BLUETOOTH" />
<uses-permission android:name="android.permission.BLUETOOTH_ADMIN" />

<!-- Android 12+ (API 31+) New BLE Permissions -->
<uses-permission android:name="android.permission.BLUETOOTH_SCAN"
                 android:usesPermissionFlags="neverForLocation" />
<uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
<uses-permission android:name="android.permission.BLUETOOTH_ADVERTISE" />

<!-- Location Permissions (Required for BLE on Android) -->
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION" />

<!-- Background Service Permissions -->
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_CONNECTED_DEVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />
```

**Why So Many Permissions?**
- **BLUETOOTH_SCAN/CONNECT/ADVERTISE**: Android 12+ split Bluetooth permissions into granular types
- **Location Permissions**: Android requires location permissions for BLE scanning (even though we're not using GPS)
- **Foreground Service**: Needed to keep BLE running when app is in background
- **neverForLocation flag**: Indicates we're not using BLE for location tracking, helps with Play Store approval

**Hardware Requirements** (Line 38):
```xml
<uses-feature android:name="android.hardware.bluetooth_le" android:required="true" />
```

**Foreground Service Declaration** (Lines 94-98):
```xml
<service
    android:name="com.asterinet.react.bgactions.RNBackgroundActionsTask"
    android:foregroundServiceType="connectedDevice|location" />
```

This allows the app to continue BLE operations in the background with a persistent notification.

---

### Backend Server Files

#### **`server_updated.py`**
Complete server implementation (610 lines):

**Core Functionality**:
- Flask REST API server
- SocketIO for real-time communication
- CORS enabled for web dashboard

**Key Endpoints**:
- `POST /rssi` - Receive RSSI data from anchors
- `GET /config` - Get system configuration
- `GET /devices` - List all detected devices
- `GET /devices/positions` - Get current device positions
- `GET /contacts/history` - Get contact event history
- `GET /contacts/active` - Get active proximity contacts
- `GET /contacts/by-device/<id>` - Get contacts for specific device
- `GET /grid/heatmap` - Get probability heatmap data
- `GET /health` - Server health check

**Positioning Algorithm**:
```python
1. Receive RSSI from all 3 anchors
2. Create grid of cells (30cm spacing)
3. For each cell:
   - Calculate expected RSSI to each anchor
   - Compare with measured RSSI
   - Compute Gaussian likelihood
4. Normalize probabilities
5. Calculate weighted average position
```

**Contact Tracing Logic**:
```python
1. Monitor all active device positions
2. Calculate pairwise distances
3. If distance ≤ 2m:
   - Create/update active contact
   - Track minimum distance
4. If not seen for 30s:
   - End contact event
   - Save to history (if duration ≥ 10s)
5. Emit real-time events via WebSocket
```

**Configuration**:
- Room: 5.93m × 5.96m
- Grid cell size: 0.3m (30cm)
- RSSI @ 1m: -69 dBm
- Path loss exponent: 3.5
- Proximity threshold: 2.0m
- Contact duration minimum: 10s
- Device timeout: 30s

---

### Hardware Files

#### **`esp32_anchor_final.ino`**
ESP32 firmware (230 lines):

**Configuration**:
```cpp
WiFi SSID: "NEGGA"
WiFi Password: "READNIGGAREAD"
Server URL: "http://172.20.10.4:5000"
Anchor ID: "ANCHOR-1" // Change for each device
```

**Core Functions**:
- `setup()` - Initialize WiFi, BLE, advertising
- `loop()` - Continuous scanning and reporting
- `sendToServer()` - HTTP POST to Flask server
- `calculateDistance()` - RSSI to distance conversion
- `MyAdvertisedDeviceCallbacks` - Handle BLE scan results

**Operation**:
1. Connect to WiFi network
2. Initialize BLE scanner
3. Advertise anchor presence
4. Scan for devices with "WORK-" prefix
5. Calculate RSSI and distance
6. Send data to server every 1 second
7. Clean up stale entries (5 min timeout)

**Important Notes**:
- Set unique `ANCHOR_ID` before uploading
- Update WiFi credentials for your network
- Adjust `serverUrl` to match your server IP
- Uses active scanning for better detection

---

### Web Dashboard Files

#### **`web/src/BLEGridVisualization.jsx`**
Main dashboard component (1450+ lines):

**Features**:
- **Grid View**: Visual representation of room with device positions
- **Live Tracking Tab**: Real-time device positions with confidence indicators
- **Contact Tracing Tab**: Active and historical contact events
- **Device List**: All tracked devices with status
- **Statistics**: Device count, active contacts, update frequency

**Visualizations**:
- Anchor positions marked
- Device positions with user avatars
- Proximity circles showing contact zones
- Heatmap overlay (optional)
- Real-time position updates

**Socket Events Handled**:
- `update_position` - Individual device updates
- `all_devices` - Batch device positions
- `active_contacts` - Current proximity events
- `contact_event` - New/ended contact notifications

#### **`web/src/main.jsx`**
React app entry point:
- Renders root component
- Mounts to DOM
- Configures React StrictMode

#### **`web/src/index.css`**
Global styles with Tailwind directives

#### **`web/index.html`**
HTML template with meta tags

#### **`web/vite.config.js`**
Vite build configuration:
- React plugin enabled
- Development server settings
- Build optimizations

#### **`web/tailwind.config.js`**
Tailwind CSS configuration:
- Content paths
- Theme customization
- Plugin setup

#### **`web/package.json`**
Dependencies:
- react: ^18.2.0
- react-dom: ^18.2.0
- socket.io-client: ^4.7.2
- lucide-react: ^0.294.0
- vite: ^5.0.8
- tailwindcss: ^3.4.0

---

## Setup Instructions

### Prerequisites

- **Node.js**: v20 or higher
- **Python**: 3.8 or higher
- **React Native CLI**: Installed globally
- **Android Studio** (for Android) or **Xcode** (for iOS)
- **Arduino IDE**: For ESP32 programming
- **ESP32 Boards**: 3 units minimum

---

### 1. Mobile App Setup

#### Installation

```bash
cd /home/Arktech/Track/tracker

# Install dependencies
npm install

# iOS specific (macOS only)
bundle install
cd ios && bundle exec pod install && cd ..
```

#### Configuration

The app will prompt for initial setup on first launch:
1. Enter your name
2. Device ID will be auto-generated as `WORK-<YOUR-NAME>`
3. Default server URL: `http://172.20.10.4:5000`

To manually configure settings:
- Open Settings screen in the app
- Update server URL to match your Flask server
- Adjust BLE parameters if needed

#### Running the App

**Android**:
```bash
npm run android
# or
npx react-native run-android
```

**iOS** (macOS only):
```bash
npm run ios
# or
npx react-native run-ios
```

#### Important Notes

- Grant all Bluetooth and Location permissions when prompted
- Location permission is required for BLE scanning on Android
- Keep app in foreground for best performance
- Background service will continue tracking when minimized

---

### 2. Python Server Setup

#### Installation

```bash
cd /home/Arktech/Track/tracker

# Create virtual environment (recommended)
python3 -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate

# Install dependencies
pip install flask flask-socketio flask-cors numpy
```

#### Configuration

Edit `server_updated.py` if needed:

```python
# Room dimensions (meters)
ROOM_WIDTH = 5.93
ROOM_LENGTH = 5.96

# Grid size (meters)
GRID_SIZE = 0.3  # 30cm cells

# Anchor positions
ANCHORS = {
    "ANCHOR-1": np.array([0.0, 0.0]),
    "ANCHOR-2": np.array([ROOM_WIDTH, 0.0]),
    "ANCHOR-3": np.array([ROOM_WIDTH / 2, ROOM_LENGTH])
}

# Contact tracing
PROXIMITY_THRESHOLD = 2.0  # meters
CONTACT_DURATION_MIN = 10  # seconds

# RSSI model
RSSI_AT_1M = -69  # dBm
PATH_LOSS_EXP = 3.5
```

#### Running the Server

```bash
python server_updated.py
```

The server will start on `http://0.0.0.0:5000`

**Expected Output**:
```
============================================================
🚀 BLE Grid-Based Localization Server (Updated for ESP32 + Phone App)
============================================================
   Target Patterns: ['WORK-']
   Room: 5.93m × 5.96m
   Grid: 20×20 cells (0.3m each)
   Total Cells: 396
   RSSI @1m: -69.0 dBm, n=3.50
   Anchors:
     - ANCHOR-1: (0.0m, 0.0m)
     - ANCHOR-2: (5.93m, 0.0m)
     - ANCHOR-3: (2.965m, 5.96m)
============================================================
```

---

### 3. ESP32 Anchor Setup

#### Hardware Requirements

- 3× ESP32 Development Boards
- USB cables for programming
- Power supplies (can be USB power banks)

#### Software Installation

1. Install Arduino IDE 2.0+
2. Install ESP32 board support:
   - File → Preferences
   - Additional Board Manager URLs: `https://dl.espressif.com/dl/package_esp32_index.json`
   - Tools → Board → Board Manager → Search "ESP32" → Install

3. Install required libraries:
   - ArduinoJson (v6.x)
   - HTTPClient (built-in)
   - WiFi (built-in)
   - BLE (built-in)

#### Configuration

Open `esp32_anchor_final.ino` and update:

```cpp
// WiFi Configuration
const char* ssid = "YOUR_WIFI_SSID";
const char* password = "YOUR_WIFI_PASSWORD";

// Server Configuration
const char* serverUrl = "http://YOUR_SERVER_IP:5000";

// Anchor ID - CHANGE FOR EACH ESP32
const char* ANCHOR_ID = "ANCHOR-1";  // Use ANCHOR-2, ANCHOR-3 for others
```

#### Uploading Firmware

For each ESP32:

1. Connect ESP32 via USB
2. Select board: Tools → Board → ESP32 Dev Module
3. Select port: Tools → Port → (your COM port)
4. **Update ANCHOR_ID** ("ANCHOR-1", "ANCHOR-2", or "ANCHOR-3")
5. Click Upload
6. Monitor Serial output (115200 baud)

**Expected Serial Output**:
```
Starting ESP32 Anchor for Worker Detection...
Anchor ID: ANCHOR-1
Connecting to WiFi...
Connected to WiFi
IP address: 192.168.1.x
Started BLE advertising as ANCHOR-1
>>> WORKER DETECTED <<<
Device Name: WORK-JOHN
Device ID: aa:bb:cc:dd:ee:ff
RSSI: -65 dBm
Estimated Distance: 1.23 meters
Sending to server:
{"anchor_id":"ANCHOR-1","mac":"aa:bb:cc:dd:ee:ff","rssi":-65,...}
```

#### Physical Placement

Position anchors as configured in server:
- **ANCHOR-1**: Bottom-left corner of room
- **ANCHOR-2**: Bottom-right corner of room
- **ANCHOR-3**: Top-center of room

Mount at consistent height (1.5-2m recommended) for best accuracy.

---

### 4. Web Dashboard Setup

#### Installation

```bash
cd /home/Arktech/Track/tracker/web

# Install dependencies
npm install
```

#### Configuration

Update server URL if needed in `web/src/BLEGridVisualization.jsx`:

```javascript
const socket = io('http://YOUR_SERVER_IP:5000');
```

#### Running Development Server

```bash
npm run dev
```

Access dashboard at: `http://localhost:5173`

#### Building for Production

```bash
npm run build
```

Output will be in `web/dist/` directory. Serve with any static file server.

---

## Usage Guide

### Starting the System

1. **Start Python Server**:
   ```bash
   python server_updated.py
   ```

2. **Power on ESP32 Anchors**:
   - All 3 anchors should connect to WiFi
   - They will start scanning automatically

3. **Launch Mobile App**:
   - Open app on worker devices
   - Complete setup if first time
   - Grant all permissions
   - Tap "Start Tracking"

4. **Open Web Dashboard**:
   - Navigate to `http://localhost:5173`
   - Should see live device positions

### Monitoring

**Server Logs**:
```
🎯 12:34:56 | Grid Localization
   Device: WORK-JOHN (aa:bb:cc:dd:ee:ff)
   Most Likely: G5_8 (67.3%)
   Position: (1.65, 2.55)
   Weighted Avg: (1.67, 2.53)
   RSSI: ANCHOR-1=-65dBm, ANCHOR-2=-72dBm, ANCHOR-3=-68dBm
   Dist: ANCHOR-1=1.32m, ANCHOR-2=3.45m, ANCHOR-3=2.15m

🤝 Contact detected: WORK-JOHN ↔ WORK-JANE (1.85m)
```

**Mobile App**:
- Tracking screen shows active scanning
- Contacts screen displays proximity events
- History screen logs past contacts

**Web Dashboard**:
- Live grid visualization
- Device positions update in real-time
- Contact events appear in dedicated tab

---

## API Reference

### REST Endpoints

#### `GET /health`
Check server status

**Response**:
```json
{
  "status": "ok",
  "devices_tracked": 5,
  "grid_cells": 396,
  "active_anchors": ["ANCHOR-1", "ANCHOR-2", "ANCHOR-3"],
  "target_devices": ["aa:bb:cc:dd:ee:ff", "11:22:33:44:55:66"]
}
```

#### `GET /config`
Get system configuration

**Response**:
```json
{
  "room": {"width": 5.93, "length": 5.96},
  "anchors": {
    "ANCHOR-1": {"x": 0.0, "y": 0.0},
    "ANCHOR-2": {"x": 5.93, "y": 0.0},
    "ANCHOR-3": {"x": 2.965, "y": 5.96}
  },
  "grid": {
    "cell_size": 0.3,
    "x_cells": 20,
    "y_cells": 20,
    "total_cells": 396
  },
  "rssi_at_1m": -69,
  "path_loss_exp": 3.5
}
```

#### `POST /rssi`
Submit RSSI measurement (from anchors)

**Request**:
```json
{
  "anchor_id": "ANCHOR-1",
  "mac": "aa:bb:cc:dd:ee:ff",
  "rssi": -65,
  "name": "WORK-JOHN",
  "timestamp": "1234567890"
}
```

**Response** (when position calculated):
```json
{
  "timestamp": "12:34:56",
  "device_id": "aa:bb:cc:dd:ee:ff",
  "device_name": "WORK-JOHN",
  "best_cell": {
    "grid_id": "G5_8",
    "position": {"x": 1.65, "y": 2.55},
    "probability": 0.673,
    "confidence_pct": 67.3
  },
  "weighted_position": {"x_m": 1.67, "y_m": 2.53},
  "rssi": {
    "ANCHOR-1": -65,
    "ANCHOR-2": -72,
    "ANCHOR-3": -68
  },
  "distances": {
    "ANCHOR-1": 1.32,
    "ANCHOR-2": 3.45,
    "ANCHOR-3": 2.15
  }
}
```

#### `GET /devices/positions`
Get all active device positions

**Response**:
```json
{
  "devices": [
    {
      "device_id": "aa:bb:cc:dd:ee:ff",
      "device_name": "WORK-JOHN",
      "position": {"x": 1.67, "y": 2.53},
      "best_cell": {...},
      "confidence": 67.3,
      "timestamp": "12:34:56",
      "timestamp_ms": 1234567890
    }
  ],
  "count": 1,
  "timestamp": "12:34:56"
}
```

#### `GET /contacts/active`
Get active proximity contacts

**Response**:
```json
{
  "contacts": [
    {
      "device1_id": "aa:bb:cc:dd:ee:ff",
      "device1_name": "WORK-JOHN",
      "device2_id": "11:22:33:44:55:66",
      "device2_name": "WORK-JANE",
      "start_time": 1234567890,
      "last_seen": 1234567900,
      "min_distance": 1.45,
      "start_timestamp": "2026-01-06 12:30:00"
    }
  ],
  "count": 1,
  "timestamp": "12:34:56"
}
```

#### `GET /contacts/history`
Get contact event history

**Response**:
```json
{
  "contacts": [
    {
      "device1_id": "aa:bb:cc:dd:ee:ff",
      "device1_name": "WORK-JOHN",
      "device2_id": "11:22:33:44:55:66",
      "device2_name": "WORK-JANE",
      "start_time": "2026-01-06 12:30:00",
      "end_time": "2026-01-06 12:35:00",
      "duration_seconds": 300,
      "min_distance": 1.45
    }
  ],
  "count": 1,
  "timestamp": "12:34:56"
}
```

### WebSocket Events

#### Client → Server

- `connect` - Client connected
- `disconnect` - Client disconnected

#### Server → Client

- `update_position` - Single device position update
- `all_devices` - Batch device positions update
- `active_contacts` - Active proximity contacts update
- `contact_event` - New or ended contact event

---

## Configuration Parameters

### Mobile App Settings

| Parameter | Default | Description |
|-----------|---------|-------------|
| Device Name | WORK-USERNAME | BLE advertised name |
| TX Power | 0 dBm | Bluetooth transmission power |
| Advertising Interval | 100 ms | BLE advertisement frequency |
| Scan Interval | 3000 ms | BLE scan frequency |
| Server URL | http://172.20.10.4:5000 | Backend server address |
| RSSI Threshold | -90 dBm | Minimum signal strength |

### Server Configuration

| Parameter | Default | Description |
|-----------|---------|-------------|
| Room Width | 5.93 m | Room width dimension |
| Room Length | 5.96 m | Room length dimension |
| Grid Size | 0.3 m | Grid cell size (30cm) |
| RSSI @ 1m | -69 dBm | Reference RSSI at 1 meter |
| Path Loss Exp | 3.5 | Signal propagation exponent |
| RSSI Window Size | 10 | Samples for median calculation |
| RSSI Timeout | 3000 ms | Sample validity period |
| Proximity Threshold | 2.0 m | Contact detection distance |
| Contact Duration Min | 10 s | Min duration to log contact |
| Contact Timeout | 30000 ms | Contact considered ended after |
| Device Timeout | 30000 ms | Device considered inactive after |

### ESP32 Settings

| Parameter | Default | Description |
|-----------|---------|-------------|
| Scan Interval | 30 ms | BLE scan interval (48×0.625ms) |
| Scan Window | 15 ms | BLE scan window (24×0.625ms) |
| Report Interval | 1000 ms | Server update frequency |
| Cleanup Timeout | 300000 ms | Remove stale devices after 5 min |

---

## Troubleshooting

### Mobile App Issues

**Problem**: App crashes on startup
- **Solution**: Grant all permissions (Bluetooth, Location)
- Check Android version supports BLE (4.3+)
- Verify React Native environment setup

**Problem**: Not detecting anchors
- **Solution**: 
  - Ensure Bluetooth is enabled
  - Check anchors are powered and advertising
  - Verify anchor names match pattern (ANCHOR-1/2/3)
  - Try restarting BLE: Settings → Toggle BLE off/on

**Problem**: Server connection failed
- **Solution**:
  - Verify server URL in Settings
  - Check server is running
  - Ensure devices on same network
  - Check firewall settings

### Server Issues

**Problem**: Position not calculating
- **Solution**:
  - Need RSSI from all 3 anchors
  - Check anchors are reporting
  - Verify device name has "WORK-" prefix
  - Monitor server logs for errors

**Problem**: Contact events not detected
- **Solution**:
  - Ensure multiple devices being tracked
  - Check positions are being calculated
  - Verify proximity threshold (default 2m)
  - Check contact duration minimum (default 10s)

### ESP32 Issues

**Problem**: Won't connect to WiFi
- **Solution**:
  - Verify SSID and password correct
  - Check 2.4GHz network (ESP32 doesn't support 5GHz)
  - Power cycle the ESP32
  - Check Serial monitor for errors

**Problem**: Not detecting workers
- **Solution**:
  - Verify mobile app is advertising
  - Check device name matches "WORK-" pattern
  - Ensure mobile app permissions granted
  - Try moving worker closer to anchor

**Problem**: Server HTTP errors
- **Solution**:
  - Verify server URL and port
  - Check server is running and accessible
  - Ensure network connectivity
  - Check serial output for HTTP response codes

### Web Dashboard Issues

**Problem**: No live updates
- **Solution**:
  - Check WebSocket connection in browser console
  - Verify server URL in code
  - Ensure server is running
  - Check CORS settings

**Problem**: Devices not displaying on grid
- **Solution**:
  - Check if server receiving position data
  - Verify positions within room bounds
  - Monitor browser console for errors
  - Check Socket.IO connection status

---

## Performance Optimization

### Battery Life (Mobile App)

- Reduce scan interval (default 3000ms, increase to 5000ms+)
- Lower TX power if shorter range acceptable
- Use background service sparingly
- Enable battery optimization exceptions

### Positioning Accuracy

- Position anchors at room perimeter
- Mount at consistent height
- Minimize obstacles between anchors and workers
- Calibrate RSSI_AT_1M for your environment
- Adjust PATH_LOSS_EXP based on room characteristics

### Server Performance

- Reduce grid cell size for faster computation (trade-off: less accuracy)
- Increase RSSI_TIMEOUT for less frequent updates
- Limit CONTACT_HISTORY_LIMIT to prevent memory growth
- Use production WSGI server (gunicorn) instead of Flask dev server

---

## Future Enhancements

### Planned Features

- [ ] Multi-floor support
- [ ] Advanced path prediction
- [ ] Machine learning-based positioning
- [ ] Battery optimization dashboard
- [ ] Data export functionality
- [ ] Customizable contact thresholds per zone
- [ ] Email/SMS alerts for contact events
- [ ] Historical heatmap playback
- [ ] Multi-language support
- [ ] Cloud deployment with database

### Known Limitations

- Accuracy limited by BLE RSSI variance (±1-2m typical)
- Requires line-of-sight for best results
- Performance degrades with obstacles (walls, furniture)
- Battery drain on mobile devices
- Limited to configured room dimensions

---

## Technical Specifications

### System Requirements

**Mobile App**:
- Android 5.0+ (API 21+) or iOS 11.0+
- Bluetooth 4.0+ support
- 50MB free storage
- Network connectivity

**Server**:
- Python 3.8+
- 1GB RAM minimum
- Network accessible to anchors and mobile devices

**ESP32 Anchors**:
- ESP32 Dev Module (or compatible)
- WiFi 2.4GHz network
- 5V power supply (500mA+)

### Network Requirements

- All devices must be on same network (or have routing configured)
- Server ports: 5000 (HTTP/WebSocket)
- Recommended bandwidth: 1 Mbps per 10 devices

---

## Security Considerations

### Current Implementation

- No authentication on server endpoints
- Unencrypted HTTP communication
- BLE advertising is open (no pairing)
- Contact data stored in-memory only

### Recommendations for Production

1. **Add authentication**: JWT or API keys for server access
2. **Use HTTPS**: TLS/SSL for encrypted communication
3. **Database**: Persist data with encryption at rest
4. **Access control**: Role-based permissions
5. **Privacy**: Anonymize device identifiers
6. **Audit logging**: Track all data access
7. **BLE security**: Consider encrypted BLE advertisements

---

## Support & Maintenance

### Logs

**Mobile App**: Use React Native debugger or Flipper

**Server**: Console output or redirect to file:
```bash
python server_updated.py > server.log 2>&1
```

**ESP32**: Serial monitor at 115200 baud

### Backup

Important data to backup:
- Server configuration (anchor positions, room dimensions)
- Contact history (if persisted to database)
- Mobile app settings (exported from Settings screen)

---

## License & Credits

This project was developed for indoor worker tracking and contact tracing purposes.

**Technologies Used**:
- React Native
- Python Flask
- ESP32 Arduino
- Socket.IO
- TailwindCSS

---

## Contact Information

For technical support or questions about this system, please contact your system administrator.

**Last Updated**: January 6, 2026
**Version**: 1.0.0
