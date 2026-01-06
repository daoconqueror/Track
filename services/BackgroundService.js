import BackgroundActions from 'react-native-background-actions';
import { NativeModules, NativeEventEmitter } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { BluetoothAdvertiser } = NativeModules;
const advertiserEmitter = new NativeEventEmitter(BluetoothAdvertiser);

// Custom Service UUID for the application
const SERVICE_UUID = '0000FFFF-0000-1000-8000-00805F9B34FB';

class BackgroundTrackingService {
  constructor() {
    this.isRunning = false;
    this.detectedDevices = new Map();
    this.contextSetters = null;
    this.settings = null;
    this.deviceDiscoveryListener = null;
  }

  setContext(setters) {
    this.contextSetters = setters;
  }

  sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  calculateDistance = (rssi, txPower = -69, pathLossExp = 3.5) => {
    if (rssi === 0) return 999;
    const ratio = (txPower - rssi) / (10 * pathLossExp);
    return Math.max(0.1, Math.min(20, Math.pow(10, ratio))).toFixed(2);
  };

  getSettings = async () => {
    if (this.settings) return this.settings;

    try {
      const stored = await AsyncStorage.getItem('settings');
      this.settings = stored
        ? JSON.parse(stored)
        : {
          deviceName: 'WORK-001',
          txPower: 0,
          advertisingInterval: 100,
          scanInterval: 3000,
          serverUrl: 'http://172.20.10.4:5000',
          rssiThreshold: -90,
        };
      return this.settings;
    } catch (error) {
      console.log('Error loading settings:', error);
      return this.settings;
    }
  };

  sendToServer = async (device) => {
    try {
      const settings = await this.getSettings();
      const myDeviceId = await AsyncStorage.getItem('myDeviceId');

      await fetch(`${settings.serverUrl}/rssi`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          anchor_id: myDeviceId,
          mac: device.id,
          rssi: device.rssi,
          name: device.name,
          timestamp: device.timestamp,
        }),
      });
    } catch (error) {
      console.log('Failed to send to server:', error);
    }
  };

  saveDetection = async (device) => {
    try {
      const history = await AsyncStorage.getItem('contactHistory');
      const contacts = history ? JSON.parse(history) : [];

      const existing = contacts.findIndex(c => c.id === device.id);
      if (existing >= 0) {
        contacts[existing] = {
          ...contacts[existing],
          lastSeen: Date.now(),
          rssi: device.rssi,
          distance: device.distance
        };
      } else {
        contacts.unshift({
          ...device,
          firstSeen: Date.now(),
          lastSeen: Date.now()
        });
      }

      await AsyncStorage.setItem('contactHistory', JSON.stringify(contacts.slice(0, 500)));
    } catch (error) {
      console.log('Error saving detection:', error);
    }
  };

  handleDeviceDiscovery = async (deviceData) => {
    const settings = await this.getSettings();
    const rssi = deviceData.rssi || -100;

    if (rssi < settings.rssiThreshold) return;

    const distance = this.calculateDistance(rssi);
    const device = {
      id: deviceData.id,
      name: deviceData.name,
      rssi,
      distance,
      timestamp: new Date(deviceData.timestamp).toISOString(),
      lastSeen: Date.now(),
    };

    this.detectedDevices.set(device.id, device);

    // Update context
    if (this.contextSetters) {
      this.contextSetters.setDetectedDevices(
        Array.from(this.detectedDevices.values())
      );
    }

    await this.saveDetection(device);
    await this.sendToServer(device);

    console.log(`Detected: ${device.name} at ${device.distance}m`);
  };

  cleanupOldDetections = () => {
    const now = Date.now();
    const timeout = 10000;
    for (const [id, device] of this.detectedDevices.entries()) {
      if (now - device.lastSeen > timeout) {
        this.detectedDevices.delete(id);
      }
    }
  };

  taskOptions = {
    taskName: 'ProximityTracking',
    taskTitle: 'Proximity Tracking Active',
    taskDesc: 'Detecting nearby workers',
    taskIcon: { name: 'ic_launcher', type: 'mipmap' },
    color: '#2563eb',
    linkingURI: 'proximitytracking://',
    parameters: { delay: 1000 },
  };

  backgroundTask = async () => {
    try {
      console.log('📱 Background task started');
      const settings = await this.getSettings();
      console.log('⚙️ Settings loaded:', settings);

      // Start advertising
      try {
        console.log('📢 Attempting to start advertising...');
        await BluetoothAdvertiser.startAdvertising({
          deviceName: settings.deviceName,
          txPower: settings.txPower,
          serviceUUID: SERVICE_UUID,
        });
        console.log('✅ Advertising started successfully');
        if (this.contextSetters) this.contextSetters.setIsAdvertising(true);
      } catch (error) {
        console.error('❌ Advertising error:', error);
        console.error('Advertising error details:', {
          message: error.message,
          code: error.code,
          stack: error.stack
        });
        if (this.contextSetters) this.contextSetters.setIsAdvertising(false);
      }

      // Start scanning
      try {
        console.log('🔍 Attempting to start scanning...');
        await BluetoothAdvertiser.startScanning();
        console.log('✅ Scanning started successfully');
        if (this.contextSetters) this.contextSetters.setIsScanning(true);
      } catch (error) {
        console.error('❌ Scanning error:', error);
        console.error('Scanning error details:', {
          message: error.message,
          code: error.code,
          stack: error.stack
        });
        if (this.contextSetters) this.contextSetters.setIsScanning(false);
      }

      // Listen for device discoveries
      console.log('👂 Setting up device discovery listener...');
      this.deviceDiscoveryListener = advertiserEmitter.addListener(
        'onDeviceDiscovered',
        this.handleDeviceDiscovery
      );
      console.log('✅ Device discovery listener active');

      // Periodic cleanup
      while (BackgroundActions.isRunning()) {
        await this.sleep(settings.scanInterval);
        this.cleanupOldDetections();

        // Only update notification if still running
        if (BackgroundActions.isRunning()) {
          await BackgroundActions.updateNotification({
            taskDesc: `Tracking ${this.detectedDevices.size} nearby workers`,
          });
        }
      }

      // Cleanup
      console.log('🔄 Stopping background task...');
      if (this.deviceDiscoveryListener) {
        this.deviceDiscoveryListener.remove();
        console.log('✅ Device discovery listener removed');
      }

      try {
        await BluetoothAdvertiser.stopAdvertising();
        console.log('✅ Advertising stopped');
      } catch (error) {
        console.log('⚠️ Error stopping advertising:', error.message);
      }

      try {
        await BluetoothAdvertiser.stopScanning();
        console.log('✅ Scanning stopped');
      } catch (error) {
        console.log('⚠️ Error stopping scanning:', error.message);
      }

      console.log('✅ Background task stopped cleanly');
    } catch (error) {
      console.error('❌ FATAL: Background task error:', error);
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        name: error.name
      });
    }
  };

  start = async () => {
    if (this.isRunning) return;
    await BackgroundActions.start(this.backgroundTask, this.taskOptions);
    this.isRunning = true;
  };

  stop = async () => {
    if (!this.isRunning) return;
    await BackgroundActions.stop();
    this.isRunning = false;
    this.detectedDevices.clear();
    if (this.contextSetters) {
      this.contextSetters.setDetectedDevices([]);
      this.contextSetters.setIsScanning(false);
      this.contextSetters.setIsAdvertising(false);
    }
  };
}

export default new BackgroundTrackingService();
