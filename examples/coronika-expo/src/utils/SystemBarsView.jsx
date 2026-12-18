import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// The original targets SDK 29 and is not edge-to-edge: Android lays its window out between the status bar and the
// navigation bar, and draws the navigation bar in the theme's navigationBarColor (black for Theme.AppCompat, with light
// buttons). An Expo app is always edge-to-edge on Android, so the port pads the top once by the status-bar inset and draws
// the navigation-bar inset itself, black (the light buttons are set in index.js). RN's SafeAreaView, used by the original,
// is a plain View on Android and adds nothing.
const NAVIGATION_BAR_COLOR = '#000000';

const SystemBarsView = ({ children, style }) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[{ flex: 1, paddingTop: insets.top }, style]}>
      <View style={{ flex: 1 }}>{children}</View>
      <View style={{ backgroundColor: NAVIGATION_BAR_COLOR, height: insets.bottom }} />
    </View>
  );
};

export default SystemBarsView;
