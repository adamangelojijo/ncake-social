import React from 'react';
import { View, StyleSheet } from 'react-native';

interface CameraCrosshairProps {
  isLocked: boolean;
}

export default function CameraCrosshair({ isLocked }: CameraCrosshairProps) {
  return (
    <View style={styles.overlay} pointerEvents="none">
      <View
        style={[
          styles.dot,
          {
            backgroundColor: isLocked ? '#38bdf8' : 'rgba(148, 163, 184, 0.55)',
            transform: [{ scale: isLocked ? 1.25 : 1 }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
});