import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Switch,
  Alert,
  PermissionsAndroid,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import * as IntentLauncher from 'expo-intent-launcher';
import { BleManager, Device } from 'react-native-ble-plx';
import './global.css';

// Initialize the real Native Bluetooth Manager
const manager = new BleManager();

const BluetoothIcon = () => <Text className="text-xl font-bold text-white">ᛒ</Text>;
const GpsIcon = () => <Text className="text-xl font-bold text-white">📍</Text>;
const AppIcon = () => <Text className="text-xl font-bold text-white">📱</Text>;

export default function App() {
  const [isBluetoothOn, setIsBluetoothOn] = useState(false);
  const [isGpsActive, setIsGpsActive] = useState(true);
  const [scannedDevices, setScannedDevices] = useState<Device[]>([]);

  // 1. Android Bluetooth Permissions Request Function
  const requestBluetoothPermissions = async () => {
    if (Platform.OS === 'android') {
      const apiLevel = Platform.Version;

      // Android 12 (API 31) and higher require specific runtime permissions
      if (apiLevel >= 31) {
        const granted = await PermissionsAndroid.requestMultiple([
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        ]);
        return (
          granted[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] ===
            PermissionsAndroid.RESULTS.GRANTED &&
          granted[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] ===
            PermissionsAndroid.RESULTS.GRANTED
        );
      } else {
        // Older Android versions (like standard Redmi 9C setups) just need Location
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      }
    }
    return true;
  };

  // 2. Real Bluetooth Scanning Core Logic
  const startBluetoothScan = async () => {
    const hasPermission = await requestBluetoothPermissions();
    if (!hasPermission) {
      Alert.alert('Permission Denied', 'Bluetooth scanning requires location/scan permissions.');
      setIsBluetoothOn(false);
      return;
    }

    setScannedDevices([]); // Clear previous list

    // Tell the antenna to start scanning
    manager.startDeviceScan(null, null, (error, device) => {
      if (error) {
        Alert.alert('Bluetooth Error', error.message);
        manager.stopDeviceScan();
        setIsBluetoothOn(false);
        return;
      }

      // If a device has a name, add it to our state list
      if (device && device.name) {
        setScannedDevices((prevDevices) => {
          if (prevDevices.some((d) => d.id === device.id)) return prevDevices;
          return [...prevDevices, device];
        });
      }
    });
  };

  const stopBluetoothScan = () => {
    manager.stopDeviceScan();
  };

  // Handle toggle switch changes
  const handleBluetoothToggle = async (value: boolean) => {
    if (value) {
      try {
        // Check the current state of the Bluetooth radio
        const state = await manager.state();

        if (state === 'PoweredOff' && Platform.OS === 'android') {
          // Trigger the native Android turn-on popup dialog
          await IntentLauncher.startActivityAsync(
            'android.bluetooth.adapter.action.REQUEST_ENABLE'
          );

          // Give the phone a brief second to initialize the radio chip, then start scanning
          setTimeout(() => {
            setIsBluetoothOn(true);
            startBluetoothScan();
          }, 1500);
        } else if (state === 'PoweredOn') {
          setIsBluetoothOn(true);
          startBluetoothScan();
        } else {
          Alert.alert('Bluetooth Error', `Bluetooth is currently: ${state}`);
        }
      } catch (error) {
        Alert.alert('Intent Error', 'Could not trigger system Bluetooth prompt.');
      }
    } else {
      setIsBluetoothOn(false);
      stopBluetoothScan();
    }
  };

  // 3. System Settings Redirect Function (Android Native)
  const openSystemSettings = async () => {
    try {
      if (Platform.OS === 'android') {
        // Bypasses the app settings and opens the main system settings screen
        await IntentLauncher.startActivityAsync('android.settings.SETTINGS');
      } else {
        // Fallback for iOS (goes to main Settings app on modern iOS versions)
        await Linking.openURL('App-Prefs:root=Settings');
      }
    } catch (error) {
      Alert.alert('Error', 'An error occurred while trying to open the system settings app.');
    }
  };

  // Clean up scanning when component unmounts
  useEffect(() => {
    return () => {
      manager.stopDeviceScan();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <SafeAreaView className="flex-1 bg-slate-950">
        <StatusBar style="light" />

        <ScrollView className="flex-1 px-6 pt-4" showsVerticalScrollIndicator={false}>
          {/* Header Section */}
          <View className="mb-8">
            <Text className="text-xs font-semibold uppercase tracking-wider text-teal-400">
              Hardware Console
            </Text>
            <Text className="mt-1 text-3xl font-black tracking-tight text-white">
              Device Controls
            </Text>
            <Text className="mt-2 text-sm text-slate-400">
              Running via <Text className="font-semibold text-amber-400">dev-client</Text>. Fully
              native hardware integration active.
            </Text>
          </View>

          {/* Network Connection Status Card */}
          <View className="mb-6 rounded-3xl border border-slate-800 bg-slate-900 p-5 shadow-xl">
            <View className="mb-2 flex-row items-center justify-between">
              <Text className="text-sm font-medium text-slate-400">Environment Mode</Text>
              <View className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1">
                <Text className="text-xs font-semibold text-emerald-400">Active Node</Text>
              </View>
            </View>
            <Text className="mb-1 text-2xl font-bold text-white">Local Development</Text>
            <Text className="text-xs text-slate-500">Connected to phone radios</Text>
          </View>

          {/* Device Controls Grid */}
          <Text className="mb-4 text-lg font-bold text-white">Hardware Integrations</Text>
          <View className="mb-4 flex-row flex-wrap justify-between">
            {/* Bluetooth Module Card */}
            <View className="mb-4 min-h-[140px] w-[48%] justify-between rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <View className="flex-row items-start justify-between">
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-blue-600 p-2.5">
                  <BluetoothIcon />
                </View>
                <Switch
                  value={isBluetoothOn}
                  onValueChange={handleBluetoothToggle}
                  trackColor={{ false: '#334155', true: '#2563eb' }}
                  thumbColor="#f8fafc"
                />
              </View>
              <View className="mt-4">
                <Text className="text-base font-bold text-white">Bluetooth</Text>
                <Text className="mt-0.5 text-xs text-slate-400">
                  {isBluetoothOn ? 'Scanning for gadgets...' : 'Disabled'}
                </Text>
              </View>
            </View>

            {/* GPS Location Module Card */}
            <View className="mb-4 min-h-[140px] w-[48%] justify-between rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <View className="flex-row items-start justify-between">
                <View className="h-10 w-10 items-center justify-center rounded-xl bg-red-600 p-2.5">
                  <GpsIcon />
                </View>
                <Switch
                  value={isGpsActive}
                  onValueChange={setIsGpsActive}
                  trackColor={{ false: '#334155', true: '#dc2626' }}
                  thumbColor="#f8fafc"
                />
              </View>
              <View className="mt-4">
                <Text className="text-base font-bold text-white">GPS Engine</Text>
                <Text className="mt-0.5 text-xs text-slate-400">
                  {isGpsActive ? 'Tracking background' : 'Disabled'}
                </Text>
              </View>
            </View>

            {/* System Apps Button Link */}
            <TouchableOpacity
              onPress={openSystemSettings}
              activeOpacity={0.7}
              className="mb-4 min-h-[140px] w-[48%] justify-between rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <View className="h-10 w-10 items-center justify-center self-start rounded-xl bg-purple-600 p-2.5">
                <AppIcon />
              </View>
              <View className="mt-4">
                <Text className="text-base font-bold text-white">System Settings</Text>
                <Text className="mt-0.5 text-xs font-medium text-purple-400">
                  Trigger App Settings →
                </Text>
              </View>
            </TouchableOpacity>

            {/* Web Subsystem Link */}
            <TouchableOpacity
              onPress={() => Linking.openURL('https://google.com')}
              activeOpacity={0.7}
              className="mb-4 min-h-[140px] w-[48%] justify-between rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <View className="h-10 w-10 items-center justify-center self-start rounded-xl bg-amber-600 p-2.5">
                <Text className="text-xl font-bold text-white">🌐</Text>
              </View>
              <View className="mt-4">
                <Text className="text-base font-bold text-white">Web Browser</Text>
                <Text className="mt-0.5 text-xs font-medium text-amber-400">
                  Launch System Browser →
                </Text>
              </View>
            </TouchableOpacity>
          </View>

          {/* Real-time Scanned Devices Results Box */}
          {isBluetoothOn && (
            <View className="mb-6 rounded-2xl border border-slate-800 bg-slate-900 p-4">
              <Text className="mb-2 text-sm font-bold uppercase tracking-wide text-teal-400">
                Live Airspace Feed
              </Text>
              {scannedDevices.length === 0 ? (
                <Text className="text-xs italic text-slate-500">
                  Listening for local BLE peripheral beacons...
                </Text>
              ) : (
                scannedDevices.map((device) => (
                  <View
                    key={device.id}
                    className="flex-row justify-between border-b border-slate-800/60 py-2">
                    <Text className="text-sm font-semibold text-white">{device.name}</Text>
                    <Text className="font-mono text-xs text-slate-500">{device.id}</Text>
                  </View>
                ))
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
