package com.tracker;

import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.le.AdvertiseCallback;
import android.bluetooth.le.AdvertiseData;
import android.bluetooth.le.AdvertiseSettings;
import android.bluetooth.le.BluetoothLeAdvertiser;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanFilter;
import android.bluetooth.le.ScanRecord;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.Context;
import android.os.ParcelUuid;
import android.util.Log;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.modules.core.DeviceEventManagerModule;

import java.util.ArrayList;
import java.util.List;

public class BluetoothAdvertiser extends ReactContextBaseJavaModule {
    private static final String TAG = "BluetoothAdvertiser";
    private static final String DEFAULT_SERVICE_UUID = "0000FFFF-0000-1000-8000-00805F9B34FB";
    
    private BluetoothLeAdvertiser advertiser;
    private AdvertiseCallback advertiseCallback;
    private boolean isAdvertising = false;
    
    private BluetoothLeScanner scanner;
    private ScanCallback scanCallback;
    private boolean isScanning = false;
    
    private ReactApplicationContext reactContext;
    
    public BluetoothAdvertiser(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
    }

    @Override
    public String getName() {
        return "BluetoothAdvertiser";
    }

    private void sendEvent(String eventName, WritableMap params) {
        if (reactContext.hasActiveCatalystInstance()) {
            reactContext
                .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
                .emit(eventName, params);
        }
    }

    @ReactMethod
    public void startAdvertising(ReadableMap options, Promise promise) {
        try {
            if (isAdvertising) {
                promise.reject("ALREADY_ADVERTISING", "Already advertising");
                return;
            }

            BluetoothManager bluetoothManager = 
                (BluetoothManager) getReactApplicationContext()
                    .getSystemService(Context.BLUETOOTH_SERVICE);
            
            if (bluetoothManager == null) {
                promise.reject("NO_BLUETOOTH", "Bluetooth not available");
                return;
            }

            BluetoothAdapter bluetoothAdapter = bluetoothManager.getAdapter();
            if (bluetoothAdapter == null || !bluetoothAdapter.isEnabled()) {
                promise.reject("BLUETOOTH_DISABLED", "Bluetooth is disabled");
                return;
            }

            advertiser = bluetoothAdapter.getBluetoothLeAdvertiser();
            if (advertiser == null) {
                promise.reject("NO_ADVERTISER", "BLE advertising not supported");
                return;
            }

            String deviceName = options.hasKey("deviceName") ? 
                options.getString("deviceName") : "WORK-DEFAULT";
            int txPower = options.hasKey("txPower") ? 
                options.getInt("txPower") : AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM;
            String serviceUUID = options.hasKey("serviceUUID") ?
                options.getString("serviceUUID") : DEFAULT_SERVICE_UUID;

            try {
                bluetoothAdapter.setName(deviceName);
                Log.d(TAG, "Bluetooth name set to: " + deviceName);
            } catch (Exception e) {
                Log.w(TAG, "Failed to set Bluetooth name: " + e.getMessage());
            }

            AdvertiseSettings settings = new AdvertiseSettings.Builder()
                .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_LOW_LATENCY)
                .setTxPowerLevel(txPower)
                .setConnectable(false)
                .setTimeout(0)
                .build();

            ParcelUuid pUuid;
            try {
                pUuid = ParcelUuid.fromString(serviceUUID);
            } catch (IllegalArgumentException e) {
                Log.e(TAG, "Invalid UUID format: " + serviceUUID);
                pUuid = ParcelUuid.fromString(DEFAULT_SERVICE_UUID);
            }

            AdvertiseData data = new AdvertiseData.Builder()
                .setIncludeDeviceName(true)
                .addServiceUuid(pUuid)
                .setIncludeTxPowerLevel(true)
                .build();

            AdvertiseData scanResponse = new AdvertiseData.Builder()
                .setIncludeDeviceName(true)
                .addServiceUuid(pUuid)
                .build();

            advertiseCallback = new AdvertiseCallback() {
                @Override
                public void onStartSuccess(AdvertiseSettings settingsInEffect) {
                    super.onStartSuccess(settingsInEffect);
                    isAdvertising = true;
                    Log.d(TAG, "Advertising started successfully");
                }

                @Override
                public void onStartFailure(int errorCode) {
                    super.onStartFailure(errorCode);
                    isAdvertising = false;
                    Log.e(TAG, "Advertising failed: " + getAdvertiseErrorMessage(errorCode));
                }
            };

            advertiser.startAdvertising(settings, data, scanResponse, advertiseCallback);
            promise.resolve("Advertising started");
            
        } catch (Exception e) {
            Log.e(TAG, "Error starting advertising", e);
            promise.reject("ADVERTISE_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void stopAdvertising(Promise promise) {
        try {
            if (!isAdvertising || advertiser == null || advertiseCallback == null) {
                promise.reject("NOT_ADVERTISING", "Not currently advertising");
                return;
            }

            advertiser.stopAdvertising(advertiseCallback);
            isAdvertising = false;
            advertiseCallback = null;
            
            Log.d(TAG, "Advertising stopped");
            promise.resolve("Advertising stopped");
            
        } catch (Exception e) {
            Log.e(TAG, "Error stopping advertising", e);
            promise.reject("STOP_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void startScanning(Promise promise) {
        try {
            if (isScanning) {
                promise.reject("ALREADY_SCANNING", "Already scanning");
                return;
            }

            BluetoothManager bluetoothManager = 
                (BluetoothManager) getReactApplicationContext()
                    .getSystemService(Context.BLUETOOTH_SERVICE);
            
            if (bluetoothManager == null) {
                promise.reject("NO_BLUETOOTH", "Bluetooth not available");
                return;
            }

            BluetoothAdapter bluetoothAdapter = bluetoothManager.getAdapter();
            if (bluetoothAdapter == null || !bluetoothAdapter.isEnabled()) {
                promise.reject("BLUETOOTH_DISABLED", "Bluetooth is disabled");
                return;
            }

            scanner = bluetoothAdapter.getBluetoothLeScanner();
            if (scanner == null) {
                promise.reject("NO_SCANNER", "BLE scanning not supported");
                return;
            }

            ScanSettings scanSettings = new ScanSettings.Builder()
                .setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY)
                .build();

            scanCallback = new ScanCallback() {
                @Override
                public void onScanResult(int callbackType, ScanResult result) {
                    super.onScanResult(callbackType, result);
                    handleScanResult(result);
                }

                @Override
                public void onBatchScanResults(List<ScanResult> results) {
                    super.onBatchScanResults(results);
                    for (ScanResult result : results) {
                        handleScanResult(result);
                    }
                }

                @Override
                public void onScanFailed(int errorCode) {
                    super.onScanFailed(errorCode);
                    isScanning = false;
                    Log.e(TAG, "Scan failed with error: " + errorCode);
                }
            };

            scanner.startScan(null, scanSettings, scanCallback);
            isScanning = true;
            Log.d(TAG, "Scanning started");
            promise.resolve("Scanning started");
            
        } catch (Exception e) {
            Log.e(TAG, "Error starting scan", e);
            promise.reject("SCAN_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void stopScanning(Promise promise) {
        try {
            if (!isScanning || scanner == null || scanCallback == null) {
                promise.reject("NOT_SCANNING", "Not currently scanning");
                return;
            }

            scanner.stopScan(scanCallback);
            isScanning = false;
            scanCallback = null;
            
            Log.d(TAG, "Scanning stopped");
            promise.resolve("Scanning stopped");
            
        } catch (Exception e) {
            Log.e(TAG, "Error stopping scan", e);
            promise.reject("STOP_SCAN_ERROR", e.getMessage());
        }
    }

    private void handleScanResult(ScanResult result) {
        BluetoothDevice device = result.getDevice();
        String deviceName = device.getName();
        
        // Only process devices with "WORK-" in the name
        if (deviceName == null || !deviceName.contains("WORK-")) {
            return;
        }

        int rssi = result.getRssi();
        String address = device.getAddress();
        
        WritableMap deviceData = Arguments.createMap();
        deviceData.putString("id", address);
        deviceData.putString("name", deviceName);
        deviceData.putInt("rssi", rssi);
        deviceData.putDouble("timestamp", System.currentTimeMillis());
        
        Log.d(TAG, "Device discovered: " + deviceName + " (" + address + ") RSSI: " + rssi);
        sendEvent("onDeviceDiscovered", deviceData);
    }

    @ReactMethod
    public void isAdvertising(Promise promise) {
        promise.resolve(isAdvertising);
    }

    @ReactMethod
    public void isScanning(Promise promise) {
        promise.resolve(isScanning);
    }

    private String getAdvertiseErrorMessage(int errorCode) {
        switch (errorCode) {
            case AdvertiseCallback.ADVERTISE_FAILED_DATA_TOO_LARGE:
                return "Data too large";
            case AdvertiseCallback.ADVERTISE_FAILED_TOO_MANY_ADVERTISERS:
                return "Too many advertisers";
            case AdvertiseCallback.ADVERTISE_FAILED_ALREADY_STARTED:
                return "Already started";
            case AdvertiseCallback.ADVERTISE_FAILED_INTERNAL_ERROR:
                return "Internal error";
            case AdvertiseCallback.ADVERTISE_FAILED_FEATURE_UNSUPPORTED:
                return "Feature unsupported";
            default:
                return "Unknown error: " + errorCode;
        }
    }
}