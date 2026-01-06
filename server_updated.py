from flask import Flask, request, jsonify
from flask_socketio import SocketIO
from flask_cors import CORS
import numpy as np
import time
from datetime import datetime
from collections import defaultdict, deque
import json
import os

# ====== Flask Setup ======
app = Flask(__name__)
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*")

# ====== CONFIG ======
# Updated to work with the app-generated device IDs instead of fixed MAC
TARGET_DEVICE_PATTERNS = ["WORK-"]  # Devices with names starting with "WORK-"
RSSI_WINDOW_SIZE = 10
RSSI_TIMEOUT = 3000

# Path-loss model parameters
RSSI_AT_1M = -69
PATH_LOSS_EXP = 3.5

# Room dimensions (meters)
ROOM_WIDTH = 5.93
ROOM_LENGTH = 5.96

# Grid configuration
GRID_SIZE = 0.3  # 30cm grid cells (adjust for accuracy vs performance)

# Contact tracing configuration
PROXIMITY_THRESHOLD = 2.0  # meters - devices within this distance are considered "in contact"
CONTACT_DURATION_MIN = 10  # seconds - minimum duration to log as contact event
CONTACT_HISTORY_LIMIT = 1000  # maximum contact events to store
CONTACT_TIMEOUT = 30000  # milliseconds - time before contact is considered ended

# Anchors - Updated to match your ESP32 anchor IDs
# In your ESP32 code, anchors are auto-generated as ANCHOR-{unique_id}
# You can also hardcode your 3 specific ESP32 anchor IDs
ANCHORS = {
    "ANCHOR-1": np.array([0.0, 0.0]),      # Anchor 1 (bottom-left)
    "ANCHOR-2": np.array([ROOM_WIDTH, 0.0]),  # Anchor 2 (bottom-right)
    "ANCHOR-3": np.array([ROOM_WIDTH / 2, ROOM_LENGTH])  # Anchor 3 (top-center)
}

# ====== Data Storage ======
RSSI_DATA = defaultdict(lambda: defaultdict(lambda: deque(maxlen=RSSI_WINDOW_SIZE)))
DEVICE_INFO = {}
DEVICE_POSITIONS = {}  # Store latest position for each device {mac: {position_data}}
CONTACT_EVENTS = []  # Store contact events [{device1, device2, start_time, end_time, distance}]
ACTIVE_CONTACTS = {}  # Currently active contacts {(device1, device2): {start_time, last_seen}}


# ====== Grid Setup ======
def create_grid():
    """Create grid of points covering the room."""
    x_cells = int(np.ceil(ROOM_WIDTH / GRID_SIZE))
    y_cells = int(np.ceil(ROOM_LENGTH / GRID_SIZE))

    grid_points = []
    grid_ids = []

    for i in range(x_cells):
        for j in range(y_cells):
            # Center of each grid cell
            x = (i + 0.5) * GRID_SIZE
            y = (j + 0.5) * GRID_SIZE

            if x <= ROOM_WIDTH and y <= ROOM_LENGTH:
                grid_points.append([x, y])
                grid_ids.append(f"G{i}_{j}")

    return np.array(grid_points), grid_ids, x_cells, y_cells


GRID_POINTS, GRID_IDS, X_CELLS, Y_CELLS = create_grid()

print(f"📊 Grid created: {len(GRID_POINTS)} cells ({X_CELLS}×{Y_CELLS})")
print(f"   Cell size: {GRID_SIZE}m × {GRID_SIZE}m")


# ====== Utility Functions ======
def rssi_to_distance(rssi, A=RSSI_AT_1M, n=PATH_LOSS_EXP):
    """Convert RSSI to distance."""
    if rssi == 0 or rssi > -10:
        return 999.0
    rssi = max(min(rssi, -30), -100)
    distance = 10 ** ((A - rssi) / (10 * n))
    return max(min(distance, 20.0), 0.1)


def distance_to_rssi(distance, A=RSSI_AT_1M, n=PATH_LOSS_EXP):
    """Convert distance to expected RSSI."""
    return A - 10 * n * np.log10(max(distance, 0.1))


def get_active_devices(timeout_ms=30000):
    """Get all devices that have been seen recently."""
    current_time = time.time() * 1000
    active = {}
    
    for mac, pos_data in list(DEVICE_POSITIONS.items()):
        if current_time - pos_data.get('timestamp_ms', 0) < timeout_ms:
            active[mac] = pos_data
        else:
            # Clean up stale device
            del DEVICE_POSITIONS[mac]
    
    return active


def cleanup_stale_devices(timeout_ms=30000):
    """Remove devices that haven't been seen recently."""
    current_time = time.time() * 1000
    stale_devices = []
    
    for mac, info in list(DEVICE_INFO.items()):
        if current_time - info.get('last_seen', 0) > timeout_ms:
            stale_devices.append(mac)
    
    for mac in stale_devices:
        if mac in DEVICE_INFO:
            del DEVICE_INFO[mac]
        if mac in RSSI_DATA:
            del RSSI_DATA[mac]
        if mac in DEVICE_POSITIONS:
            del DEVICE_POSITIONS[mac]
    
    return len(stale_devices)


def calculate_distance(pos1, pos2):
    """Calculate Euclidean distance between two positions."""
    return np.sqrt((pos1['x'] - pos2['x'])**2 + (pos1['y'] - pos2['y'])**2)


def detect_proximity_events():
    """Detect when devices are within proximity threshold and manage contact events."""
    current_time = time.time() * 1000
    active_devices = get_active_devices()
    
    if len(active_devices) < 2:
        return []
    
    device_list = list(active_devices.items())
    new_contacts = []
    
    # Check all pairs of devices
    for i in range(len(device_list)):
        for j in range(i + 1, len(device_list)):
            device1_id, device1_data = device_list[i]
            device2_id, device2_data = device_list[j]
            
            # Calculate distance between devices
            distance = calculate_distance(device1_data['position'], device2_data['position'])
            
            # Create sorted tuple for consistent key
            contact_key = tuple(sorted([device1_id, device2_id]))
            
            if distance <= PROXIMITY_THRESHOLD:
                # Devices are in proximity
                if contact_key in ACTIVE_CONTACTS:
                    # Update existing contact
                    ACTIVE_CONTACTS[contact_key]['last_seen'] = current_time
                    ACTIVE_CONTACTS[contact_key]['min_distance'] = min(
                        ACTIVE_CONTACTS[contact_key].get('min_distance', distance),
                        distance
                    )
                else:
                    # New contact detected
                    ACTIVE_CONTACTS[contact_key] = {
                        'device1_id': device1_id,
                        'device1_name': device1_data['device_name'],
                        'device2_id': device2_id,
                        'device2_name': device2_data['device_name'],
                        'start_time': current_time,
                        'last_seen': current_time,
                        'min_distance': distance,
                        'start_timestamp': datetime.now().strftime("%Y-%m-%d %H:%M:%S")
                    }
                    new_contacts.append(ACTIVE_CONTACTS[contact_key])
                    print(f"🤝 Contact detected: {device1_data['device_name']} ↔ {device2_data['device_name']} ({distance:.2f}m)")
    
    # Check for ended contacts
    ended_contacts = []
    for contact_key, contact_data in list(ACTIVE_CONTACTS.items()):
        if current_time - contact_data['last_seen'] > CONTACT_TIMEOUT:
            # Contact has ended
            duration_seconds = (contact_data['last_seen'] - contact_data['start_time']) / 1000
            
            # Only log if duration meets minimum
            if duration_seconds >= CONTACT_DURATION_MIN:
                contact_event = {
                    'device1_id': contact_data['device1_id'],
                    'device1_name': contact_data['device1_name'],
                    'device2_id': contact_data['device2_id'],
                    'device2_name': contact_data['device2_name'],
                    'start_time': contact_data['start_timestamp'],
                    'end_time': datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                    'duration_seconds': duration_seconds,
                    'min_distance': contact_data['min_distance']
                }
                
                CONTACT_EVENTS.append(contact_event)
                ended_contacts.append(contact_event)
                
                # Limit history size
                if len(CONTACT_EVENTS) > CONTACT_HISTORY_LIMIT:
                    CONTACT_EVENTS.pop(0)
                
                print(f"✅ Contact ended: {contact_data['device1_name']} ↔ {contact_data['device2_name']} (Duration: {duration_seconds:.0f}s)")
            
            del ACTIVE_CONTACTS[contact_key]
    
    return {
        'active': list(ACTIVE_CONTACTS.values()),
        'new': new_contacts,
        'ended': ended_contacts
    }

def calculate_grid_probabilities(rssi_measurements):
    """
    Calculate probability for each grid cell based on RSSI from all anchors.
    Uses Gaussian likelihood model.
    """
    probabilities = np.zeros(len(GRID_POINTS))

    # Standard deviation for RSSI measurements (typical BLE variance)
    rssi_std = 5.0  # dBm

    for idx, grid_point in enumerate(GRID_POINTS):
        log_likelihood = 0

        for anchor_id, measured_rssi in rssi_measurements.items():
            if anchor_id in ANCHORS:
                # Calculate expected distance from this grid point to anchor
                expected_distance = np.linalg.norm(grid_point - ANCHORS[anchor_id])

                # Calculate expected RSSI at this distance
                expected_rssi = distance_to_rssi(expected_distance)

                # Gaussian likelihood
                error = (measured_rssi - expected_rssi) ** 2
                log_likelihood -= error / (2 * rssi_std ** 2)

        probabilities[idx] = np.exp(log_likelihood)

    # Normalize to probability distribution
    if probabilities.sum() > 0:
        probabilities /= probabilities.sum()

    return probabilities


def get_top_grid_cells(probabilities, top_n=5):
    """Get the most likely grid cells."""
    top_indices = np.argsort(probabilities)[-top_n:][::-1]

    results = []
    for idx in top_indices:
        if probabilities[idx] > 0:
            results.append({
                "grid_id": GRID_IDS[idx],
                "position": {
                    "x": float(GRID_POINTS[idx][0]),
                    "y": float(GRID_POINTS[idx][1])
                },
                "probability": float(probabilities[idx]),
                "confidence_pct": float(probabilities[idx] * 100)
            })

    return results


def get_weighted_position(probabilities):
    """Calculate weighted average position based on probabilities."""
    if probabilities.sum() == 0:
        return None

    weighted_pos = np.sum(GRID_POINTS * probabilities[:, np.newaxis], axis=0)
    return weighted_pos


# ====== API Endpoints ======
@app.route("/rssi", methods=["POST"])
def rssi():
    """Receive RSSI data from anchors and perform grid-based localization."""
    try:
        data = request.get_json(force=True)
        anchor_id = data.get("anchor_id")
        mac = data.get("mac", "").lower()
        rssi = data.get("rssi")
        name = data.get("name", "Unknown")

        server_ts = time.time() * 1000

        if not (anchor_id and mac and rssi is not None):
            return jsonify({"error": "missing fields"}), 400

        DEVICE_INFO[mac] = {"name": name, "last_seen": server_ts, "anchor": anchor_id}
        RSSI_DATA[mac][anchor_id].append((rssi, server_ts))

        # Check if this is a target device (has "WORK-" in the name)
        is_target_device = any(pattern in name for pattern in TARGET_DEVICE_PATTERNS)

        if not is_target_device:
            return jsonify({"status": "not_target", "mac": mac, "name": name}), 200

        # Compute median RSSI per anchor
        rssi_measurements = {}
        distances = {}

        for aid, samples in RSSI_DATA[mac].items():
            recent = [r for r, t in samples if server_ts - t < RSSI_TIMEOUT]
            if recent:
                median_rssi = int(np.median(recent))
                rssi_measurements[aid] = median_rssi
                distances[aid] = rssi_to_distance(median_rssi)

        if len(rssi_measurements) < 3:
            return jsonify({
                "status": "waiting",
                "device_id": mac,
                "device_name": name,
                "anchors_received": len(rssi_measurements),
                "anchors": list(rssi_measurements.keys()),
                "rssi": {k: float(v) for k, v in rssi_measurements.items()},
            }), 200

        # Calculate grid probabilities
        probabilities = calculate_grid_probabilities(rssi_measurements)

        # Get top likely cells
        top_cells = get_top_grid_cells(probabilities, top_n=5)

        # Get weighted average position
        weighted_pos = get_weighted_position(probabilities)

        timestamp = datetime.now().strftime("%H:%M:%S")

        if top_cells and weighted_pos is not None:
            best_cell = top_cells[0]

            print(f"\n🎯 {timestamp} | Grid Localization")
            print(f"   Device: {name} ({mac})")
            print(f"   Most Likely: {best_cell['grid_id']} ({best_cell['confidence_pct']:.1f}%)")
            print(f"   Position: ({best_cell['position']['x']:.2f}, {best_cell['position']['y']:.2f})")
            print(f"   Weighted Avg: ({weighted_pos[0]:.2f}, {weighted_pos[1]:.2f})")
            print(f"   RSSI: {', '.join([f'{aid}={rssi_measurements[aid]:.0f}dBm' for aid in sorted(rssi_measurements.keys())])}")
            print(f"   Dist: {', '.join([f'{aid}={d:.2f}m' for aid, d in sorted(distances.items())])}")

            payload = {
                "timestamp": timestamp,
                "device_id": mac,
                "device_name": name,
                "best_cell": best_cell,
                "top_cells": top_cells,
                "weighted_position": {
                    "x_m": float(weighted_pos[0]),
                    "y_m": float(weighted_pos[1])
                },
                "rssi": {k: float(v) for k, v in rssi_measurements.items()},
                "distances": {k: float(v) for k, v in distances.items()},
                "grid_config": {
                    "cell_size": GRID_SIZE,
                    "total_cells": len(GRID_POINTS)
                }
            }

            # Store position data for this device
            DEVICE_POSITIONS[mac] = {
                "device_id": mac,
                "device_name": name,
                "position": {
                    "x": float(weighted_pos[0]),
                    "y": float(weighted_pos[1])
                },
                "best_cell": best_cell,
                "confidence": best_cell['confidence_pct'],
                "timestamp": timestamp,
                "timestamp_ms": server_ts,
                "distances": {k: float(v) for k, v in distances.items()}
            }

            # Emit individual device update (for backward compatibility)
            socketio.emit("update_position", payload)
            
            # Emit all active devices
            active_devices = get_active_devices()
            socketio.emit("all_devices", {
                "devices": list(active_devices.values()),
                "count": len(active_devices),
                "timestamp": timestamp
            })
            
            # Detect proximity events and emit contact updates
            contact_data = detect_proximity_events()
            if contact_data['new']:
                # Emit new contact events
                socketio.emit("contact_event", {
                    "type": "new",
                    "contacts": contact_data['new'],
                    "timestamp": timestamp
                })
            
            if contact_data['ended']:
                # Emit ended contact events
                socketio.emit("contact_event", {
                    "type": "ended",
                    "contacts": contact_data['ended'],
                    "timestamp": timestamp
                })
            
            # Always emit active contacts
            socketio.emit("active_contacts", {
                "contacts": contact_data['active'],
                "count": len(contact_data['active']),
                "timestamp": timestamp
            })
            
            return jsonify(payload), 200
        else:
            return jsonify({"error": "localization_failed"}), 500

    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({"error": str(e)}), 500


@app.route("/grid/heatmap", methods=["GET"])
def get_heatmap():
    """Get full probability heatmap for visualization."""
    try:
        # Get the latest target device
        target_devices = [mac for mac, info in DEVICE_INFO.items() 
                         if any(pattern in info.get('name', '') for pattern in TARGET_DEVICE_PATTERNS)]
        
        if not target_devices:
            return jsonify({"error": "no_target_devices"}), 400

        # Use the most recently seen target device
        target_mac = target_devices[0]
        for mac in target_devices:
            if DEVICE_INFO[mac].get('last_seen', 0) > DEVICE_INFO[target_mac].get('last_seen', 0):
                target_mac = mac

        server_ts = time.time() * 1000

        rssi_measurements = {}
        for aid, samples in RSSI_DATA[target_mac].items():
            recent = [r for r, t in samples if server_ts - t < RSSI_TIMEOUT]
            if recent:
                rssi_measurements[aid] = int(np.median(recent))

        if len(rssi_measurements) < 3:
            return jsonify({"error": "insufficient_data"}), 400

        probabilities = calculate_grid_probabilities(rssi_measurements)

        heatmap_data = []
        for idx, prob in enumerate(probabilities):
            heatmap_data.append({
                "grid_id": GRID_IDS[idx],
                "x": float(GRID_POINTS[idx][0]),
                "y": float(GRID_POINTS[idx][1]),
                "probability": float(prob)
            })

        return jsonify({
            "heatmap": heatmap_data,
            "device_id": target_mac,
            "device_name": DEVICE_INFO[target_mac].get('name', 'Unknown'),
            "grid_size": GRID_SIZE,
            "x_cells": X_CELLS,
            "y_cells": Y_CELLS
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/config", methods=["GET"])
def config():
    return jsonify({
        "room": {"width": ROOM_WIDTH, "length": ROOM_LENGTH},
        "anchors": {k: {"x": float(v[0]), "y": float(v[1])} for k, v in ANCHORS.items()},
        "target_patterns": TARGET_DEVICE_PATTERNS,
        "grid": {
            "cell_size": GRID_SIZE,
            "x_cells": X_CELLS,
            "y_cells": Y_CELLS,
            "total_cells": len(GRID_POINTS)
        },
        "rssi_at_1m": RSSI_AT_1M,
        "path_loss_exp": PATH_LOSS_EXP
    }), 200


@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "devices_tracked": len(DEVICE_INFO),
        "grid_cells": len(GRID_POINTS),
        "active_anchors": list(set([info.get('anchor') for info in DEVICE_INFO.values() if info.get('anchor')])),
        "target_devices": [mac for mac, info in DEVICE_INFO.items() 
                          if any(pattern in info.get('name', '') for pattern in TARGET_DEVICE_PATTERNS)]
    }), 200


@app.route("/devices", methods=["GET"])
def get_devices():
    """Get list of all detected devices"""
    devices = []
    for mac, info in DEVICE_INFO.items():
        devices.append({
            "id": mac,
            "name": info.get('name', 'Unknown'),
            "anchor": info.get('anchor', 'Unknown'),
            "last_seen": info.get('last_seen', 0),
            "is_target": any(pattern in info.get('name', '') for pattern in TARGET_DEVICE_PATTERNS)
        })
    
    return jsonify({"devices": devices}), 200


@app.route("/devices/positions", methods=["GET"])
def get_device_positions():
    """Get all currently tracked device positions"""
    # Clean up stale devices first
    cleanup_stale_devices()
    
    # Get active devices
    active_devices = get_active_devices()
    
    return jsonify({
        "devices": list(active_devices.values()),
        "count": len(active_devices),
        "timestamp": datetime.now().strftime("%H:%M:%S")
    }), 200


@app.route("/contacts/history", methods=["GET"])
def get_contact_history():
    """Get all contact events history"""
    return jsonify({
        "contacts": CONTACT_EVENTS,
        "count": len(CONTACT_EVENTS),
        "timestamp": datetime.now().strftime("%H:%M:%S")
    }), 200


@app.route("/contacts/active", methods=["GET"])
def get_active_contacts():
    """Get currently active proximity events"""
    active = list(ACTIVE_CONTACTS.values())
    return jsonify({
        "contacts": active,
        "count": len(active),
        "timestamp": datetime.now().strftime("%H:%M:%S")
    }), 200


@app.route("/contacts/by-device/<device_id>", methods=["GET"])
def get_contacts_by_device(device_id):
    """Get contact history for a specific device"""
    device_contacts = [
        event for event in CONTACT_EVENTS
        if event['device1_id'] == device_id or event['device2_id'] == device_id
    ]
    
    return jsonify({
        "device_id": device_id,
        "contacts": device_contacts,
        "count": len(device_contacts),
        "timestamp": datetime.now().strftime("%H:%M:%S")
    }), 200




@socketio.on('connect')
def handle_connect():
    print('✅ Client connected')


@socketio.on('disconnect')
def handle_disconnect():
    print('❌ Client disconnected')


if __name__ == "__main__":
    print("\n" + "=" * 60)
    print("🚀 BLE Grid-Based Localization Server (Updated for ESP32 + Phone App)")
    print("=" * 60)
    print(f"   Target Patterns: {TARGET_DEVICE_PATTERNS}")
    print(f"   Room: {ROOM_WIDTH}m × {ROOM_LENGTH}m")
    print(f"   Grid: {X_CELLS}×{Y_CELLS} cells ({GRID_SIZE}m each)")
    print(f"   Total Cells: {len(GRID_POINTS)}")
    print(f"   RSSI @1m: {RSSI_AT_1M:.1f} dBm, n={PATH_LOSS_EXP:.2f}")
    print("   Anchors:")
    for anchor_id, pos in ANCHORS.items():
        print(f"     - {anchor_id}: ({pos[0]}m, {pos[1]}m)")
    print("=" * 60 + "\n")

    socketio.run(app, host="0.0.0.0", port=5000, debug=True, allow_unsafe_werkzeug=True)