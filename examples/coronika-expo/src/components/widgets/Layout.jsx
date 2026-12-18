import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import withColorScheme from '../../utils/withColorScheme';

const styles = StyleSheet.create({
  helperView: {
    bottom: 0,
    height: '50%',
    left: 0,
    right: 0,
    position: 'absolute',
    width: '100%',
    zIndex: -1,
  },
  safeAreaView: {
    flex: 1,
  },
});

const Layout = ({
  children,
  colorScheme,
  colors,
  backgroundColor,
  hideHelperViews = false,
  statusBarHidden = false,
  statusBarStyle,
}) => {
  const backgroundColorValue = backgroundColor || colors.SECONDARY;
  const statusBarStyleValue = statusBarStyle || (colorScheme === 'dark' ? 'light-content' : 'dark-content');

  return (
    // SafeAreaView is a plain View on Android. StatusBar backgroundColor has no effect edge-to-edge: the bar shows
    // what is drawn under it (the root's inset padding, SystemBarsView).
    <View style={{ ...styles.safeAreaView, backgroundColor: backgroundColorValue }}>
      <StatusBar animated={false} barStyle={statusBarStyleValue} hidden={statusBarHidden} />

      {!hideHelperViews && <View style={{ ...styles.helperView, backgroundColor: colors.BACKGROUND }} />}

      {children}
    </View>
  );
};

export default withColorScheme(Layout);
