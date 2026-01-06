import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import TrackingScreen from './screens/TrackingScreen';
import ContactsScreen from './screens/ContactsScreen';
import HistoryScreen from './screens/HistoryScreen';
import SettingsScreen from './screens/SettingsScreen';
import SetupScreen from './screens/SetupScreen';
import { BluetoothProvider } from './context/BluetoothContext';

const Tab = createBottomTabNavigator();

export default function App() {
  const [isSetupComplete, setIsSetupComplete] = useState(null);

  useEffect(() => {
    checkSetup();
  }, []);

  const checkSetup = async () => {
    try {
      const userName = await AsyncStorage.getItem('userName');
      setIsSetupComplete(!!userName);
    } catch (error) {
      console.error('Error checking setup:', error);
      setIsSetupComplete(false);
    }
  };

  const handleSetupComplete = async (name) => {
    try {
      await AsyncStorage.setItem('userName', name);
      // Generate device ID with user's name
      const deviceId = `WORK-${name.replace(/\s+/g, '-').toUpperCase()}`;
      await AsyncStorage.setItem('myDeviceId', deviceId);
      await AsyncStorage.setItem('settings', JSON.stringify({
        deviceName: deviceId,
        txPower: 0,
        advertisingInterval: 100,
        scanInterval: 3000,
        serverUrl: 'http://172.20.10.4:5000',
        rssiThreshold: -90,
      }));
      setIsSetupComplete(true);
    } catch (error) {
      console.error('Error completing setup:', error);
    }
  };

  if (isSetupComplete === null) {
    return null; // Loading
  }

  if (!isSetupComplete) {
    return (
      <SafeAreaProvider>
        <SetupScreen onComplete={handleSetupComplete} />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <BluetoothProvider>
        <NavigationContainer>
          <Tab.Navigator
            screenOptions={({ route }) => ({
              tabBarIcon: ({ focused, color, size }) => {
                let iconName;
                if (route.name === 'Tracking') iconName = 'bluetooth-searching';
                else if (route.name === 'Contacts') iconName = 'people';
                else if (route.name === 'History') iconName = 'history';
                else if (route.name === 'Settings') iconName = 'settings';
                return <Icon name={iconName} size={size} color={color} />;
              },
              tabBarActiveTintColor: '#2563eb',
              tabBarInactiveTintColor: 'gray',
              headerStyle: { backgroundColor: '#2563eb' },
              headerTintColor: '#fff',
              headerTitleStyle: { fontWeight: 'bold' },
            })}
          >
            <Tab.Screen name="Tracking" component={TrackingScreen} />
            <Tab.Screen name="Contacts" component={ContactsScreen} />
            <Tab.Screen name="History" component={HistoryScreen} />
            <Tab.Screen name="Settings" component={SettingsScreen} />
          </Tab.Navigator>
        </NavigationContainer>
      </BluetoothProvider>
    </SafeAreaProvider>
  );
}