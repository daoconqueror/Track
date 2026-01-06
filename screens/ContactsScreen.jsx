import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, TextInput, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useBluetooth } from '../context/BluetoothContext';

export default function ContactsScreen() {
  const { detectedDevices, contactHistory, refreshHistory } = useBluetooth();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('current'); // current or all
  const [refreshing, setRefreshing] = useState(false);

  const currentContacts = detectedDevices;
  const allContacts = contactHistory || [];

  const filteredContacts = (activeTab === 'current' ? currentContacts : allContacts)
    .filter(contact => 
      contact.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      contact.id?.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const handleRefresh = async () => {
    setRefreshing(true);
    if (refreshHistory) {
      await refreshHistory();
    }
    setRefreshing(false);
  };

  const formatDuration = (firstSeen, lastSeen) => {
    if (!firstSeen || !lastSeen) return '-';
    const duration = Math.floor((lastSeen - firstSeen) / 1000);
    if (duration < 60) return `${duration}s`;
    if (duration < 3600) return `${Math.floor(duration / 60)}m`;
    return `${Math.floor(duration / 3600)}h`;
  };

  const formatTime = (timestamp) => {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (timestamp) => {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    const today = new Date();
    const isToday = date.toDateString() === today.toDateString();
    
    if (isToday) {
      return 'Today';
    }
    
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    }
    
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  const getSignalStrength = (rssi) => {
    if (!rssi) return { label: 'Unknown', color: '#9ca3af' };
    if (rssi > -60) return { label: 'Excellent', color: '#10b981' };
    if (rssi > -70) return { label: 'Good', color: '#3b82f6' };
    if (rssi > -80) return { label: 'Fair', color: '#f59e0b' };
    return { label: 'Weak', color: '#ef4444' };
  };

  const renderContact = ({ item }) => {
    const signal = getSignalStrength(item.rssi);
    const isCurrentContact = activeTab === 'current';
    
    return (
      <TouchableOpacity style={styles.contactItem}>
        <View style={styles.contactAvatar}>
          <Icon name="person" size={32} color="#2563eb" />
          {isCurrentContact && (
            <View style={styles.activeBadge}>
              <View style={styles.activeDot} />
            </View>
          )}
        </View>
        
        <View style={styles.contactInfo}>
          <Text style={styles.contactName}>{item.name}</Text>
          <Text style={styles.contactId}>{item.id}</Text>
          
          <View style={styles.contactMeta}>
            {isCurrentContact ? (
              <>
                <View style={[styles.signalBadge, { backgroundColor: signal.color + '20' }]}>
                  <Text style={[styles.signalText, { color: signal.color }]}>
                    {signal.label}
                  </Text>
                </View>
                {item.distance && (
                  <>
                    <Text style={styles.contactSeparator}>•</Text>
                    <Icon name="place" size={14} color="#6b7280" />
                    <Text style={styles.contactDistance}>{item.distance}m</Text>
                  </>
                )}
              </>
            ) : (
              <>
                <Icon name="schedule" size={14} color="#6b7280" />
                <Text style={styles.contactTime}>
                  {formatDate(item.lastSeen)} at {formatTime(item.lastSeen)}
                </Text>
                {item.firstSeen && item.lastSeen && (
                  <>
                    <Text style={styles.contactSeparator}>•</Text>
                    <Icon name="timer" size={14} color="#2563eb" />
                    <Text style={styles.contactDuration}>
                      {formatDuration(item.firstSeen, item.lastSeen)}
                    </Text>
                  </>
                )}
              </>
            )}
          </View>
          
          {item.rssi && (
            <View style={styles.rssiContainer}>
              <Text style={styles.rssiText}>{item.rssi} dBm</Text>
            </View>
          )}
        </View>
        
        <View style={styles.contactAction}>
          <Icon name="chevron-right" size={24} color="#9ca3af" />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Icon name="search" size={20} color="#9ca3af" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search contacts..."
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Icon name="close" size={20} color="#9ca3af" />
          </TouchableOpacity>
        )}
      </View>

      {/* Tabs */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'current' && styles.activeTab]}
          onPress={() => setActiveTab('current')}
        >
          <Text style={[styles.tabText, activeTab === 'current' && styles.activeTabText]}>
            Current ({currentContacts.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'all' && styles.activeTab]}
          onPress={() => setActiveTab('all')}
        >
          <Text style={[styles.tabText, activeTab === 'all' && styles.activeTabText]}>
            All Contacts ({allContacts.length})
          </Text>
        </TouchableOpacity>
      </View>

      {/* Contact List */}
      <FlatList
        data={filteredContacts}
        renderItem={renderContact}
        keyExtractor={(item, index) => `${item.id}-${index}`}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#2563eb']}
            tintColor="#2563eb"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Icon name="people-outline" size={64} color="#d1d5db" />
            <Text style={styles.emptyText}>
              {searchQuery ? 'No contacts found' : 'No contacts yet'}
            </Text>
            <Text style={styles.emptySubtext}>
              {searchQuery
                ? 'Try a different search term'
                : activeTab === 'current' 
                  ? 'Start tracking to detect nearby workers'
                  : 'Contact history will appear here'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f3f4f6',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    margin: 16,
    paddingHorizontal: 12,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1f2937',
  },
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginBottom: 16,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 6,
  },
  activeTab: {
    backgroundColor: '#2563eb',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
  },
  activeTabText: {
    color: '#fff',
  },
  listContent: {
    paddingBottom: 16,
  },
  contactItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 12,
    borderRadius: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  contactAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    position: 'relative',
  },
  activeBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 2,
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  contactId: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
  contactMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 4,
    flexWrap: 'wrap',
  },
  signalBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  signalText: {
    fontSize: 11,
    fontWeight: '600',
  },
  contactTime: {
    fontSize: 12,
    color: '#6b7280',
  },
  contactDistance: {
    fontSize: 12,
    color: '#2563eb',
    fontWeight: '600',
  },
  contactSeparator: {
    fontSize: 12,
    color: '#d1d5db',
    marginHorizontal: 4,
  },
  contactDuration: {
    fontSize: 12,
    color: '#2563eb',
    fontWeight: '500',
  },
  rssiContainer: {
    marginTop: 4,
  },
  rssiText: {
    fontSize: 11,
    color: '#9ca3af',
    fontFamily: 'monospace',
  },
  contactAction: {
    marginLeft: 8,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 32,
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