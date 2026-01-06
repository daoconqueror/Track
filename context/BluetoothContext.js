import React, { createContext, useState, useContext, useEffect } from 'react';
import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import BackgroundTrackingService from '../services/BackgroundService';

const BluetoothContext = createContext();
const { BluetoothAdvertiser } = NativeModules;
const backgroundService = BackgroundTrackingService;

export const BluetoothProvider = ({ children }) => {
  const [isScanning, setIsScanning] = useState(false);
  const [isAdvertising, setIsAdvertising] = useState(false);
  const [detectedDevices, setDetectedDevices] = useState([]);
  const [myDeviceId, setMyDeviceId] = useState('');
  const [contactHistory, setContactHistory] = useState([]);
  const [settings, setSettings] = useState({
    deviceName: 'WORK-001',
    txPower: 0,
    advertisingInterval: 100,
    scanInterval: 3000,
    serverUrl: 'http://172.20.10.4:5000',
    rssiThreshold: -90,
  });

  useEffect(() => {
    initializeBluetooth();
    loadSettings();
    loadContactHistory();

    backgroundService.setContext({
      setDetectedDevices,
      setIsAdvertising,
      setIsScanning,
    });

    return () => {
      stopTracking();
    };
  }, []);

  const initializeBluetooth = async () => {
    try {
      if (Platform.OS === 'android' && Platform.Version >= 23) {
        const permissions = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_ADVERTISE,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);

        const allGranted = Object.values(permissions).every(
          status => status === PermissionsAndroid.RESULTS.GRANTED
        );

        if (!allGranted) {
          console.log('Permissions denied');
          return;
        }
      }

      // Load or generate device ID
      let deviceId = await AsyncStorage.getItem('myDeviceId');
      if (!deviceId) {
        deviceId = await generateDeviceId();
        await AsyncStorage.setItem('myDeviceId', deviceId);
      }
      setMyDeviceId(deviceId);
    } catch (error) {
      console.error('Bluetooth initialization error:', error);
    }
  };

  const generateDeviceId = async () => {
    // Check if user has already set their name
    const userName = await AsyncStorage.getItem('userName');
    if (userName) {
      return `WORK-${userName.replace(/\s+/g, '-').toUpperCase()}`;
    }
    // Fallback to timestamp-based ID
    const timestamp = Date.now().toString(36);
    const random = Math.random().toString(36).substring(2, 7);
    return `WORK-${timestamp}-${random}`.toUpperCase();
  };

  const loadSettings = async () => {
    try {
      const stored = await AsyncStorage.getItem('settings');
      if (stored) {
        setSettings(JSON.parse(stored));
      }
    } catch (error) {
      console.log('Error loading settings:', error);
    }
  };

  const loadContactHistory = async () => {
    try {
      const history = await AsyncStorage.getItem('contactHistory');
      if (history) {
        setContactHistory(JSON.parse(history));
      }
    } catch (error) {
      console.log('Error loading history:', error);
    }
  };

  const startTracking = async () => {
    try {
      await backgroundService.start();
    } catch (error) {
      console.log('Error starting tracking:', error);
    }
  };

  const stopTracking = async () => {
    try {
      await backgroundService.stop();
      setDetectedDevices([]);
      setIsAdvertising(false);
      setIsScanning(false);
    } catch (error) {
      console.log('Error stopping tracking:', error);
    }
  };

  // Aliases for screen compatibility
  const startScanning = startTracking;
  const stopScanning = stopTracking;
  const startAdvertising = startTracking;
  const stopAdvertising = stopTracking;

  const clearHistory = async () => {
    setContactHistory([]);
    await AsyncStorage.removeItem('contactHistory');
  };

  const updateSettings = async (newSettings) => {
    const updated = { ...settings, ...newSettings };
    setSettings(updated);
    await AsyncStorage.setItem('settings', JSON.stringify(updated));
    backgroundService.settings = updated;
  };

  const refreshHistory = async () => {
    await loadContactHistory();
  };

  return (
    <BluetoothContext.Provider
      value={{
        isScanning,
        isAdvertising,
        detectedDevices,
        myDeviceId,
        contactHistory,
        settings,
        startTracking,
        stopTracking,
        startScanning,
        stopScanning,
        startAdvertising,
        stopAdvertising,
        clearHistory,
        updateSettings,
        refreshHistory,
      }}
    >
      {children}
    </BluetoothContext.Provider>
  );
};

export const useBluetooth = () => {
  const context = useContext(BluetoothContext);
  if (!context) throw new Error('useBluetooth must be used within BluetoothProvider');
  return context;
};