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
    // zIndex: -1 in the original. The view is already its parent's first child, so it is drawn under its siblings without it;
    // with it, React Native 0.88 drew it under the parent's own background (PORT-LOG entry 15).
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
