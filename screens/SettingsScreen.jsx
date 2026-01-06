import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, Switch, Alert, Platform } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useBluetooth } from '../context/BluetoothContext';
import Share from 'react-native-share';
import RNFS from 'react-native-fs';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function SettingsScreen() {
  const { settings, updateSettings, myDeviceId, contactHistory, clearHistory } = useBluetooth();
  const [localSettings, setLocalSettings] = useState(settings);
  const [autoStart, setAutoStart] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const [isTesting, setIsTesting] = useState(false);

  // Sync local settings when context settings change
  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  // Load app preferences
  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      const autoStartValue = await AsyncStorage.getItem('autoStart');
      const notificationsValue = await AsyncStorage.getItem('notifications');

      if (autoStartValue !== null) setAutoStart(JSON.parse(autoStartValue));
      if (notificationsValue !== null) setNotifications(JSON.parse(notificationsValue));
    } catch (error) {
      console.log('Error loading preferences:', error);
    }
  };

  const handleSave = async () => {
    try {
      await updateSettings(localSettings);

      // Save app preferences
      await AsyncStorage.setItem('autoStart', JSON.stringify(autoStart));
      await AsyncStorage.setItem('notifications', JSON.stringify(notifications));

      Alert.alert('Success', 'Settings saved successfully!');
    } catch (error) {
      Alert.alert('Error', 'Failed to save settings');
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const response = await fetch(`${localSettings.serverUrl}/health`, {
        method: 'GET',
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        Alert.alert('Success', 'Server connection successful!');
      } else {
        Alert.alert('Error', `Server returned status: ${response.status}`);
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        Alert.alert('Timeout', 'Server connection timed out');
      } else {
        Alert.alert('Error', `Connection failed: ${error.message}`);
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleExportData = async () => {
    try {
      const exportData = {
        deviceId: myDeviceId,
        settings: localSettings,
        contactHistory: contactHistory,
        exportDate: new Date().toISOString(),
      };

      const jsonData = JSON.stringify(exportData, null, 2);
      const fileName = `proximity_data_${Date.now()}.json`;
      const filePath = `${RNFS.DocumentDirectoryPath}/${fileName}`;

      await RNFS.writeFile(filePath, jsonData, 'utf8');

      await Share.open({
        title: 'Export Proximity Data',
        url: `file://${filePath}`,
        type: 'application/json',
      });

      Alert.alert('Success', 'Data exported successfully!');
    } catch (error) {
      if (error.message !== 'User did not share') {
        Alert.alert('Error', 'Failed to export data');
      }
    }
  };

  const handleReset = () => {
    Alert.alert(
      'Reset Settings',
      'Are you sure you want to reset all settings to default values?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            const defaultSettings = {
              deviceName: 'WORK-001',  // Changed to match ESP32 search pattern
              txPower: 0,
              advertisingInterval: 100,
              scanInterval: 3000,
              serverUrl: 'http://192.168.1.100:5000',
              rssiThreshold: -90,
            };
            setLocalSettings(defaultSettings);
            setAutoStart(false);
            setNotifications(true);
            Alert.alert('Success', 'Settings reset to default values');
          },
        },
      ]
    );
  };

  const handleClearHistory = () => {
    Alert.alert(
      'Clear History',
      'Are you sure you want to clear all contact history?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            clearHistory();
            Alert.alert('Success', 'Contact history cleared');
          },
        },
      ]
    );
  };

  const SettingItem = ({ icon, label, children }) => (
    <View style={styles.settingItem}>
      <View style={styles.settingLabel}>
        <Icon name={icon} size={20} color="#2563eb" />
        <Text style={styles.settingText}>{label}</Text>
      </View>
      {children}
    </View>
  );

  return (
    <View style={styles.container}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.scrollContent}
        enableOnAndroid={true}
        enableAutomaticScroll={true}
        extraScrollHeight={Platform.OS === 'ios' ? 20 : 100}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        keyboardOpeningTime={0}
        resetScrollToCoords={{ x: 0, y: 0 }}
      >
        {/* Device Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Device Settings</Text>

          <SettingItem icon="badge" label="Device Name">
            <TextInput
              style={styles.input}
              value={localSettings.deviceName}
              onChangeText={(text) => setLocalSettings({ ...localSettings, deviceName: text })}
              placeholder="Enter device name"
              autoCorrect={false}
              returnKeyType="done"
              blurOnSubmit={true}
            />
          </SettingItem>

          <SettingItem icon="fingerprint" label="Device ID">
            <Text style={styles.readOnlyValue}>{myDeviceId || 'Not set'}</Text>
          </SettingItem>

          <SettingItem icon="signal-cellular-alt" label="TX Power (dBm)">
            <TextInput
              style={styles.input}
              value={String(localSettings.txPower)}
              onChangeText={(text) => setLocalSettings({ ...localSettings, txPower: parseInt(text) || 0 })}
              keyboardType="number-pad"
              placeholder="0"
              returnKeyType="done"
              blurOnSubmit={true}
            />
          </SettingItem>

          <SettingItem icon="av-timer" label="Advertising Interval (ms)">
            <TextInput
              style={styles.input}
              value={String(localSettings.advertisingInterval)}
              onChangeText={(text) => setLocalSettings({ ...localSettings, advertisingInterval: parseInt(text) || 100 })}
              keyboardType="number-pad"
              placeholder="100"
              returnKeyType="done"
              blurOnSubmit={true}
            />
          </SettingItem>
        </View>

        {/* Scanning Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Scanning Settings</Text>

          <SettingItem icon="timer" label="Scan Interval (ms)">
            <TextInput
              style={styles.input}
              value={String(localSettings.scanInterval)}
              onChangeText={(text) => setLocalSettings({ ...localSettings, scanInterval: parseInt(text) || 3000 })}
              keyboardType="number-pad"
              placeholder="3000"
              returnKeyType="done"
              blurOnSubmit={true}
            />
          </SettingItem>

          <SettingItem icon="signal-wifi-off" label="RSSI Threshold (dBm)">
            <TextInput
              style={styles.input}
              value={String(localSettings.rssiThreshold)}
              onChangeText={(text) => setLocalSettings({ ...localSettings, rssiThreshold: parseInt(text) || -90 })}
              keyboardType="number-pad"
              placeholder="-90"
              returnKeyType="done"
              blurOnSubmit={true}
            />
          </SettingItem>
        </View>

        {/* Server Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Server Settings</Text>

          <SettingItem icon="cloud" label="Server URL">
            <TextInput
              style={styles.input}
              value={localSettings.serverUrl}
              onChangeText={(text) => setLocalSettings({ ...localSettings, serverUrl: text })}
              placeholder="http://172.20.10.4:5000"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="done"
              blurOnSubmit={true}
            />
          </SettingItem>

          <TouchableOpacity
            style={[styles.testButton, isTesting && styles.testButtonDisabled]}
            onPress={handleTestConnection}
            disabled={isTesting}
          >
            <Icon name="wifi-tethering" size={20} color="#fff" />
            <Text style={styles.testButtonText}>
              {isTesting ? 'Testing...' : 'Test Connection'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* App Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>App Settings</Text>

          <SettingItem icon="power-settings-new" label="Auto-start on boot">
            <Switch
              value={autoStart}
              onValueChange={setAutoStart}
              trackColor={{ false: '#d1d5db', true: '#93c5fd' }}
              thumbColor={autoStart ? '#2563eb' : '#f3f4f6'}
            />
          </SettingItem>

          <SettingItem icon="notifications" label="Enable Notifications">
            <Switch
              value={notifications}
              onValueChange={setNotifications}
              trackColor={{ false: '#d1d5db', true: '#93c5fd' }}
              thumbColor={notifications ? '#2563eb' : '#f3f4f6'}
            />
          </SettingItem>
        </View>

        {/* Actions */}
        <View style={styles.section}>
          <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
            <Icon name="save" size={20} color="#fff" />
            <Text style={styles.saveButtonText}>Save Settings</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.exportButton} onPress={handleExportData}>
            <Icon name="file-download" size={20} color="#2563eb" />
            <Text style={styles.exportButtonText}>Export Data</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.clearButton} onPress={handleClearHistory}>
            <Icon name="delete-outline" size={20} color="#f59e0b" />
            <Text style={styles.clearButtonText}>Clear History</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.resetButton} onPress={handleReset}>
            <Icon name="restore" size={20} color="#ef4444" />
            <Text style={styles.resetButtonText}>Reset to Default</Text>
          </TouchableOpacity>
        </View>

        {/* About */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>About</Text>
          <Text style={styles.aboutText}>Proximity Tracking App v1.0.0</Text>
          <Text style={styles.aboutText}>Built with React Native</Text>
          <Text style={styles.aboutSubtext}>© 2025 All Rights Reserved</Text>
        </View>
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    paddingTop: Platform.OS === 'android' ? 0 : 0,
  },
  scrollContent: {
    paddingBottom: 150,
    paddingTop: 16,
  },
  section: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 8,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  settingItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  settingLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  settingText: {
    fontSize: 14,
    color: '#1f2937',
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: '#1f2937',
    minWidth: 120,
    textAlign: 'right',
  },
  readOnlyValue: {
    fontSize: 12,
    color: '#6b7280',
    fontFamily: 'monospace',
  },
  testButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 12,
    gap: 8,
  },
  testButtonDisabled: {
    backgroundColor: '#93c5fd',
  },
  testButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10b981',
    paddingVertical: 14,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#2563eb',
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  exportButtonText: {
    color: '#2563eb',
    fontSize: 14,
    fontWeight: '600',
  },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#f59e0b',
    paddingVertical: 12,
    borderRadius: 8,
    marginBottom: 12,
    gap: 8,
  },
  clearButtonText: {
    color: '#f59e0b',
    fontSize: 14,
    fontWeight: '600',
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#ef4444',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
  },
  resetButtonText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '600',
  },
  aboutText: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
    textAlign: 'center',
  },
  aboutSubtext: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 8,
    textAlign: 'center',
  },
});