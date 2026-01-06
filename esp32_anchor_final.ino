#include <Arduino.h>
#include <BLEDevice.h>
#include <BLEScan.h>
#include <BLEAdvertisedDevice.h>
#include <BLEUtils.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <Preferences.h>

// Configuration
const char* ssid = "NEGGA";
const char* password = "READNIGGAREAD";
const char* serverUrl = "http://172.20.10.4:5000"; // Updated to match your actual IP

// ⚠️ IMPORTANT: Set this to ANCHOR-1, ANCHOR-2, or ANCHOR-3 before uploading
const char* ANCHOR_ID = "ANCHOR-1";  // ← Change this for each ESP32!

// Device ID for this anchor
String anchorId;
Preferences preferences;

// BLE Scanner
BLEScan* pBLEScan;
bool deviceDetected = false;
unsigned long lastDetectionTime = 0;
const unsigned long detectionTimeout = 30000; // 30 seconds between detections for same device

// Structure to store detected devices
struct DetectedDevice {
  String id;
  String name;
  int rssi;
  unsigned long lastSeen;
  unsigned long lastReported; // Added to track reporting separately
  bool reported;
};

// Simple array to track devices (limited to 20 to save memory)
DetectedDevice detectedDevices[20];
int deviceCount = 0;

// Function to calculate distance from RSSI
float calculateDistance(int rssi, int txPower = -69, float pathLossExp = 3.5) {
  if (rssi == 0) return 999.0;
  
  double ratio = (txPower - rssi) / (10 * pathLossExp);
  return max(0.1, min(20.0, pow(10, ratio)));
}

// Function to find a device in our tracking array
int findDeviceIndex(String deviceId) {
  for (int i = 0; i < deviceCount; i++) {
    if (detectedDevices[i].id == deviceId) {
      return i;
    }
  }
  return -1;
}

// Function to send data to server
void sendToServer(String deviceId, String deviceName, int rssi) {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi not connected");
    return;
  }

  HTTPClient http;
  String endpoint = String(serverUrl) + "/rssi";
  http.begin(endpoint);
  http.addHeader("Content-Type", "application/json");

  // Create JSON payload
  DynamicJsonDocument doc(1024);
  doc["anchor_id"] = anchorId;
  doc["mac"] = deviceId;
  doc["rssi"] = rssi;
  doc["name"] = deviceName;
  doc["timestamp"] = String(millis()); // Use millis for now, or set up NTP for real timestamp
  doc["distance"] = calculateDistance(rssi);

  String jsonString;
  serializeJson(doc, jsonString);

  Serial.println("Sending to server:");
  Serial.println(jsonString);

  int httpResponseCode = http.POST(jsonString);

  if (httpResponseCode > 0) {
    String response = http.getString();
    Serial.println("Server Response:");
    Serial.println(response);
    Serial.println("HTTP Response code: " + String(httpResponseCode));
  } else {
    Serial.println("Error sending to server. HTTP Response code: " + String(httpResponseCode));
  }

  http.end();
}

// BLE Scan Callback
class MyAdvertisedDeviceCallbacks: public BLEAdvertisedDeviceCallbacks {
  void onResult(BLEAdvertisedDevice advertisedDevice) {
    String deviceName = String(advertisedDevice.getName().c_str());
    
    // Check if the device name contains 'WORK-' (as used in the phone app)
    if (deviceName.indexOf("WORK-") != -1) {
      String deviceId = String(advertisedDevice.getAddress().toString().c_str());
      int rssi = advertisedDevice.getRSSI();
      
      Serial.println(">>> WORKER DETECTED <<<");
      Serial.println("Device Name: " + deviceName);
      Serial.println("Device ID: " + deviceId);
      Serial.println("RSSI: " + String(rssi) + " dBm");
      
      float distance = calculateDistance(rssi);
      Serial.println("Estimated Distance: " + String(distance) + " meters");

      // Find if this device is already in our tracking array
      int deviceIndex = findDeviceIndex(deviceId);
      
      if (deviceIndex == -1) {
        // New device detected
        if (deviceCount < 20) { // Don't exceed our array size
          detectedDevices[deviceCount].id = deviceId;
          detectedDevices[deviceCount].name = deviceName;
          detectedDevices[deviceCount].rssi = rssi;
          detectedDevices[deviceCount].lastSeen = millis();
          detectedDevices[deviceCount].lastReported = millis(); // Initialize
          detectedDevices[deviceCount].reported = true;
          deviceCount++;
          
          // Send to server
          sendToServer(deviceId, deviceName, rssi);
        }
      } else {
        // Existing device, update RSSI and time
        detectedDevices[deviceIndex].rssi = rssi;
        detectedDevices[deviceIndex].lastSeen = millis();
        
        // Report every 1 second (1000ms) to keep server data fresh
        if (millis() - detectedDevices[deviceIndex].lastReported > 1000) {
          sendToServer(deviceId, deviceName, rssi);
          detectedDevices[deviceIndex].lastReported = millis(); // Update report time
          detectedDevices[deviceIndex].reported = true;
        }
      }
      
      deviceDetected = true;
      lastDetectionTime = millis();
    }
  }
};

// Function to set up the ESP32 as a BLE advertiser (to work with the phone app)
void setupAdvertising() {
  // Create a BLE Server
  BLEServer* pServer = BLEDevice::createServer();
  BLEService *pService = pServer->createService("180F"); // Battery service as example
  pService->start();

  // Start advertising with custom name
  BLEAdvertisementData oAdvertisementData = BLEAdvertisementData();
  oAdvertisementData.setName(anchorId.c_str()); // Use the anchor ID as the name

  BLEAdvertising* advertising = BLEDevice::getAdvertising();
  advertising->addServiceUUID("180F");
  advertising->setAdvertisementData(oAdvertisementData);
  advertising->start();
  
  Serial.println("Started BLE advertising as " + anchorId);
}

void setup() {
  Serial.begin(115200);
  Serial.println("Starting ESP32 Anchor for Worker Detection...");

  // Use the configured anchor ID
  anchorId = String(ANCHOR_ID);
  Serial.println("Anchor ID: " + anchorId);

  // Connect to WiFi
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(1000);
    Serial.println("Connecting to WiFi...");
  }
  
  Serial.println("Connected to WiFi");
  Serial.println("IP address: " + WiFi.localIP());

  // Initialize BLE Device
  BLEDevice::init(anchorId.c_str());
  
  // Create scan and set callback
  pBLEScan = BLEDevice::getScan();
  pBLEScan->setAdvertisedDeviceCallbacks(new MyAdvertisedDeviceCallbacks());
  pBLEScan->setActiveScan(true);
  pBLEScan->setInterval(48);  // Scan interval (48*0.625ms = 30ms)
  pBLEScan->setWindow(24);    // Scan window (24*0.625ms = 15ms)
  // setMaxResults removed in v3.3.0 - results are now managed automatically

  // Set up advertising as anchor
  setupAdvertising();
}

void loop() {
  // Perform BLE scan
  BLEScan* pBLEScan = BLEDevice::getScan();
  
  // Start scanning for a short duration
  pBLEScan->start(3, false); // Scan for 3 seconds, don't continue indefinitely

  // Clean up old tracking entries (older than 5 minutes)
  unsigned long currentTime = millis();
  for (int i = 0; i < deviceCount; i++) {
    if (currentTime - detectedDevices[i].lastSeen > 300000) { // 5 minutes
      // Remove this device by shifting the array
      for (int j = i; j < deviceCount - 1; j++) {
        detectedDevices[j] = detectedDevices[j + 1];
      }
      deviceCount--;
      i--; // Check the same index again
    }
  }

  // Small delay before next scan
  delay(500);
}