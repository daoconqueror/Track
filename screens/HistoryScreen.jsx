import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useBluetooth } from '../context/BluetoothContext';

export default function HistoryScreen() {
  const { contactHistory, clearHistory } = useBluetooth();
  const [selectedPeriod, setSelectedPeriod] = useState('today'); // today, week, month, all

  const filterByPeriod = (history) => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    
    return history.filter(item => {
      const timestamp = new Date(item.timestamp).getTime();
      switch (selectedPeriod) {
        case 'today': return now - timestamp < day;
        case 'week': return now - timestamp < 7 * day;
        case 'month': return now - timestamp < 30 * day;
        default: return true;
      }
    });
  };

  const filteredHistory = filterByPeriod(contactHistory);

  const groupByDate = (history) => {
    const groups = {};
    history.forEach(item => {
      const date = new Date(item.timestamp).toLocaleDateString();
      if (!groups[date]) groups[date] = [];
      groups[date].push(item);
    });
    return groups;
  };

  const groupedHistory = groupByDate(filteredHistory);

  const handleClearHistory = () => {
    if (confirm('Are you sure you want to clear all history?')) {
      clearHistory();
    }
  };

  const renderHistoryItem = ({ item }) => (
    <View style={styles.historyItem}>
      <View style={styles.historyIcon}>
        <Icon name="person-outline" size={20} color="#2563eb" />
      </View>
      
      <View style={styles.historyInfo}>
        <Text style={styles.historyName}>{item.name}</Text>
        <Text style={styles.historyTime}>
          {new Date(item.timestamp).toLocaleTimeString()} • {item.distance}m
        </Text>
      </View>
      
      <View style={styles.historyMeta}>
        <Text style={styles.historyRssi}>{item.rssi} dBm</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Period Filters */}
      <View style={styles.filterContainer}>
        {['today', 'week', 'month', 'all'].map(period => (
          <TouchableOpacity
            key={period}
            style={[styles.filterButton, selectedPeriod === period && styles.activeFilter]}
            onPress={() => setSelectedPeriod(period)}
          >
            <Text style={[styles.filterText, selectedPeriod === period && styles.activeFilterText]}>
              {period.charAt(0).toUpperCase() + period.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Icon name="people" size={24} color="#2563eb" />
          <Text style={styles.statValue}>{filteredHistory.length}</Text>
          <Text style={styles.statLabel}>Contacts</Text>
        </View>
        <View style={styles.statCard}>
          <Icon name="access-time" size={24} color="#10b981" />
          <Text style={styles.statValue}>
            {Math.floor(filteredHistory.reduce((sum, item) => sum + (item.duration || 0), 0) / 60)}m
          </Text>
          <Text style={styles.statLabel}>Total Duration</Text>
        </View>
        <View style={styles.statCard}>
          <Icon name="trending-up" size={24} color="#f59e0b" />
          <Text style={styles.statValue}>
            {new Set(filteredHistory.map(item => item.id)).size}
          </Text>
          <Text style={styles.statLabel}>Unique Workers</Text>
        </View>
      </View>

      {/* History List */}
      <View style={styles.historyContainer}>
        <View style={styles.historyHeader}>
          <Text style={styles.historyTitle}>Contact History</Text>
          {contactHistory.length > 0 && (
            <TouchableOpacity onPress={handleClearHistory}>
              <Text style={styles.clearButton}>Clear All</Text>
            </TouchableOpacity>
          )}
        </View>

        {Object.keys(groupedHistory).length === 0 ? (
          <View style={styles.emptyState}>
            <Icon name="history" size={64} color="#d1d5db" />
            <Text style={styles.emptyText}>No history available</Text>
            <Text style={styles.emptySubtext}>Contact history will appear here</Text>
          </View>
        ) : (
          <FlatList
            data={Object.entries(groupedHistory)}
            keyExtractor={([date]) => date}
            renderItem={({ item: [date, items] }) => (
              <View>
                <Text style={styles.dateHeader}>{date}</Text>
                {items.map((item, index) => (
                  <View key={`${item.id}-${index}`}>
                    {renderHistoryItem({ item })}
                  </View>
                ))}
              </View>
            )}
            contentContainerStyle={styles.listContent}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  filterContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    gap: 8,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    backgroundColor: '#fff',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  activeFilter: {
    backgroundColor: '#2563eb',
    borderColor: '#2563eb',
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
  },
  activeFilterText: {
    color: '#fff',
  },
  statsContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginVertical: 8,
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 11,
    color: '#6b7280',
    marginTop: 4,
    textAlign: 'center',
  },
  historyContainer: {
    flex: 1,
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 8,
    padding: 16,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  historyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  clearButton: {
    fontSize: 14,
    color: '#ef4444',
    fontWeight: '600',
  },
  dateHeader: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#2563eb',
    marginTop: 16,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  historyIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  historyInfo: {
    flex: 1,
  },
  historyName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1f2937',
  },
  historyTime: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  historyMeta: {
    alignItems: 'flex-end',
  },
  historyRssi: {
    fontSize: 12,
    color: '#2563eb',
    fontWeight: '500',
  },
  listContent: {
    paddingBottom: 16,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#9ca3af',
    marginTop: 8,
    textAlign: 'center',
  },
});