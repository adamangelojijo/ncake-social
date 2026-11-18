import React from 'react';
import { StyleSheet, View, LogBox } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import SocialMapView from './MapView';

// Suppress non-breaking Reanimated warnings
LogBox.ignoreLogs(['[Reanimated] Dependencies should only be used on the web']);

export default function App() {
  return (
    <GestureHandlerRootView style={styles.container}>
      <View style={styles.container}>
        <SocialMapView />
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090d16',
  },
});