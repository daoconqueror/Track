import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useBluetooth } from '../context/BluetoothContext';

export default function TrackingScreen() {
  const {
    isScanning,
    isAdvertising,
    detectedDevices,
    myDeviceId,
    startScanning,
    stopScanning,
    startAdvertising,
    stopAdvertising,
  } = useBluetooth();

  const isTracking = isScanning && isAdvertising;

  const handleToggleTracking = async () => {
    try {
      console.log('Toggle tracking clicked, current state:', { isScanning, isAdvertising });
      if (isTracking) {
        console.log('Stopping tracking...');
        await stopScanning();
        await stopAdvertising();
        console.log('✅ Tracking stopped');
      } else {
        console.log('Starting tracking...');
        console.log('Step 1: Starting advertising...');
        await startAdvertising();
        console.log('✅ Advertising started');

        console.log('Step 2: Starting scanning...');
        await startScanning();
        console.log('✅ Scanning started');

        console.log('✅ All tracking services started successfully');
      }
    } catch (error) {
      console.error('❌ Error in handleToggleTracking:', error);
      console.error('Error stack:', error.stack);
      console.error('Error message:', error.message);
      // Don't rethrow - let the app stay open so we can see the logs
    }
  };

  const getSignalStrength = (rssi) => {
    if (rssi > -60) return { label: 'Excellent', color: '#10b981' };
    if (rssi > -70) return { label: 'Good', color: '#3b82f6' };
    if (rssi > -80) return { label: 'Fair', color: '#f59e0b' };
    return { label: 'Weak', color: '#ef4444' };
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={isScanning} onRefresh={startScanning} />
        }
      >
        {/* Status Card */}
        <View style={[styles.card, styles.statusCard]}>
          <View style={styles.statusHeader}>
            <View>
              <Text style={styles.statusTitle}>Proximity Tracking</Text>
              <Text style={styles.statusSubtitle}>
                {isTracking ? 'Active' : 'Inactive'}
              </Text>
            </View>
            <Icon
              name={isTracking ? 'bluetooth-connected' : 'bluetooth-disabled'}
              size={40}
              color="#fff"
            />
          </View>

          <TouchableOpacity
            style={[styles.trackButton, isTracking ? styles.stopButton : styles.startButton]}
            onPress={handleToggleTracking}
          >
            <Icon name={isTracking ? 'stop' : 'play-arrow'} size={24} color="#fff" />
            <Text style={styles.trackButtonText}>
              {isTracking ? 'STOP TRACKING' : 'START TRACKING'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Device Info */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Device Information</Text>
            <Icon name="info-outline" size={20} color="#2563eb" />
          </View>

          <View style={styles.infoGrid}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Device ID</Text>
              <Text style={styles.infoValue}>{myDeviceId || 'Not set'}</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Mode</Text>
              <Text style={styles.infoValue}>Advertise + Scan</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Scanning</Text>
              <View style={styles.statusBadge}>
                <View style={[styles.statusDot, { backgroundColor: isScanning ? '#10b981' : '#ef4444' }]} />
                <Text style={styles.statusBadgeText}>{isScanning ? 'Active' : 'Inactive'}</Text>
              </View>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Advertising</Text>
              <View style={styles.statusBadge}>
                <View style={[styles.statusDot, { backgroundColor: isAdvertising ? '#10b981' : '#ef4444' }]} />
                <Text style={styles.statusBadgeText}>{isAdvertising ? 'Active' : 'Inactive'}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Detected Devices */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Nearby Workers ({detectedDevices.length})</Text>
            <Icon name="people" size={20} color="#2563eb" />
          </View>

          {detectedDevices.length === 0 ? (
            <View style={styles.emptyState}>
              <Icon name="bluetooth-searching" size={48} color="#9ca3af" />
              <Text style={styles.emptyText}>No workers detected nearby</Text>
              <Text style={styles.emptySubtext}>
                {isTracking ? 'Scanning...' : 'Start tracking to detect workers'}
              </Text>
            </View>
          ) : (
            detectedDevices.map((device) => {
              const signal = getSignalStrength(device.rssi);
              return (
                <View key={device.id} style={styles.deviceItem}>
                  <View style={styles.deviceIcon}>
                    <Icon name="person" size={24} color="#2563eb" />
                  </View>

                  <View style={styles.deviceInfo}>
                    <Text style={styles.deviceName}>{device.name}</Text>
                    <Text style={styles.deviceId}>{device.id}</Text>
                    <View style={styles.deviceMeta}>
                      <Text style={styles.deviceDistance}>{device.distance}m</Text>
                      <Text style={[styles.deviceSignal, { color: signal.color }]}>
                        • {signal.label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.deviceRssi}>
                    <Text style={styles.rssiValue}>{device.rssi}</Text>
                    <Text style={styles.rssiLabel}>dBm</Text>
                  </View>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f3f4f6' },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    margin: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statusCard: { backgroundColor: '#2563eb' },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  statusTitle: { fontSize: 20, fontWeight: 'bold', color: '#fff' },
  statusSubtitle: { fontSize: 16, color: '#93c5fd', marginTop: 4 },
  trackButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 8,
    gap: 8,
  },
  startButton: { backgroundColor: '#10b981' },
  stopButton: { backgroundColor: '#ef4444' },
  trackButtonText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  cardTitle: { fontSize: 18, fontWeight: 'bold', color: '#1f2937' },
  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  infoItem: { flex: 1, minWidth: '45%', backgroundColor: '#f9fafb', padding: 12, borderRadius: 8 },
  infoLabel: { fontSize: 12, color: '#6b7280', marginBottom: 4 },
  infoValue: { fontSize: 14, fontWeight: '600', color: '#1f2937' },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusBadgeText: { fontSize: 14, fontWeight: '600', color: '#1f2937' },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40 },
  emptyText: { fontSize: 16, fontWeight: '600', color: '#6b7280', marginTop: 16 },
  emptySubtext: { fontSize: 14, color: '#9ca3af', marginTop: 8, textAlign: 'center' },
  deviceItem: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  deviceIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#dbeafe', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  deviceInfo: { flex: 1 },
  deviceName: { fontSize: 16, fontWeight: '600', color: '#1f2937' },
  deviceId: { fontSize: 12, color: '#6b7280', marginTop: 2 },
  deviceMeta: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: 8 },
  deviceDistance: { fontSize: 14, fontWeight: '600', color: '#2563eb' },
  deviceSignal: { fontSize: 12, fontWeight: '500' },
  deviceRssi: { alignItems: 'flex-end' },
  rssiValue: { fontSize: 18, fontWeight: 'bold', color: '#1f2937' },
  rssiLabel: { fontSize: 10, color: '#6b7280' },
});
