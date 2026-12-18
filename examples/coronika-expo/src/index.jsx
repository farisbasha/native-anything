import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator, CardStyleInterpolators } from '@react-navigation/stack';
import React from 'react';
import { Appearance, Dimensions, StyleSheet, View } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { setColorScheme as setColorSchemeApp, setScreenDimensions } from './components/App/actions';
import App from './components/App/logic';
import screens from './components/screens';
import { COLOR_PRIMARY, SUPPORTED_LANGUAGES } from './constants';
import configureStore from './createStore';
import { changeLanguage, __ } from './i18n';
import * as RNLocalize from './localize';
import withColorScheme from './utils/withColorScheme';
import SystemBarsView from './utils/SystemBarsView';

// react-native-screens: enableScreens() is the default since 3.0

const styles = StyleSheet.create({
  appNavigatorWrapper: {
    flex: 1,
  },
  appNavigatorWrapperInner: {
    bottom: 0,
    height: '50%',
    left: 0,
    right: 0,
    position: 'absolute',
    width: '100%',
    // zIndex: -1 in the original. The view is already its parent's first child, so it is drawn under its siblings without it;
    // with it, React Native 0.88 drew it under the parent's own background (PORT-LOG entry 15).
  },
  loading: {
    backgroundColor: COLOR_PRIMARY,
    height: '100%',
    width: '100%',
  },
});

const Stack = createStackNavigator();

const AppNavigator = () => (
  <Stack.Navigator
    initialRouteName={'App'}
    screenOptions={{
      // v5 `headerMode='none'` and `mode='card'` are screen options in v7
      headerShown: false,
      presentation: 'card',
      cardStyleInterpolator: CardStyleInterpolators.forHorizontalIOS,
      gestureEnabled: true,
      gestureDirection: 'horizontal',
    }}>
    <Stack.Screen component={App} name={'App'} />
    <Stack.Screen component={screens.About} name={'About'} />
    {/* BjoernSteigerFoundation: iOS only in the original; this port targets Android */}
    <Stack.Screen component={screens.Day} name={'Day'} />
    <Stack.Screen component={screens.Encounter} name={'Encounter'} />
    <Stack.Screen component={screens.Export} name={'Export'} />
    <Stack.Screen component={screens.Legal} name={'Legal'} />
    <Stack.Screen component={screens.Menu} name={'Menu'} />
    <Stack.Screen component={screens.Settings} name={'Settings'} />
    <Stack.Screen component={screens.TipAmIInfected} name={'TipAmIInfected'} />
    <Stack.Screen component={screens.TipAvoidCrowdsOfPeople} name={'TipAvoidCrowdsOfPeople'} />
    <Stack.Screen component={screens.TipCoronaWarnApp} name={'TipCoronaWarnApp'} />
    <Stack.Screen component={screens.TipCoughingSneezing} name={'TipCoughingSneezing'} />
    <Stack.Screen component={screens.TipDistanceAndMouthguard} name={'TipDistanceAndMouthguard'} />
    <Stack.Screen component={screens.TipMouthguard} name={'TipMouthguard'} />
    <Stack.Screen component={screens.TipNotFeelingWell} name={'TipNotFeelingWell'} />
    <Stack.Screen component={screens.TipReliableSources} name={'TipReliableSources'} />
    <Stack.Screen component={screens.TipWashingHands} name={'TipWashingHands'} />
    <Stack.Screen component={screens.UpdateHints} name={'UpdateHints'} />
    <Stack.Screen component={screens.VentilationMode} name={'VentilationMode'} />
  </Stack.Navigator>
);

const AppNavigatorWrapper = withColorScheme(({ colors }) => (
  // RN's SafeAreaView is a plain View on Android (the insets are applied once at the root, SystemBarsView)
  <View style={{ ...styles.appNavigatorWrapper, backgroundColor: colors.SECONDARY }}>
    <View style={{ ...styles.appNavigatorWrapperInner, backgroundColor: colors.BACKGROUND }} />

    <AppNavigator />
  </View>
));

const Tab = createBottomTabNavigator();

const InitialNavigator = () => (
  // the original wrote `backBehaviour` (misspelt, ignored), so React Navigation 5's default applied: 'history'.
  // React Navigation 6+ defaults to 'firstRoute', which made Splash's history-length check exit the app (nav.04).
  // bottom tabs draw a header by default since React Navigation 6; version 5 had none (nav.07)
  <Tab.Navigator
    backBehavior={'history'}
    initialRouteName={'Splash'}
    screenOptions={{ headerShown: false }}
    tabBar={() => null}>
    <Tab.Screen component={AppNavigatorWrapper} name={'App'} options={{ gestureEnabled: false }} />
    <Tab.Screen component={screens.Splash} name={'Splash'} />
    <Tab.Screen component={screens.Welcome} name={'Welcome'} />
  </Tab.Navigator>
);

// both bars: 0.63's resource metrics ended below the status bar and above the navigation bar (system-bars.03)
const systemBarsHeight = () => (initialWindowMetrics?.insets?.top ?? 0) + (initialWindowMetrics?.insets?.bottom ?? 0);

const Loading = () => <View style={styles.loading} />;

class AppContainer extends React.PureComponent {
  constructor(props) {
    super(props);

    const { persistor, store } = configureStore();
    this.persistor = persistor;
    this.store = store;

    const { dispatch } = store;

    /* determine language */
    const bestAvailableLanguage = RNLocalize.findBestAvailableLanguage(SUPPORTED_LANGUAGES);

    if (bestAvailableLanguage) {
      dispatch(changeLanguage(bestAvailableLanguage.languageTag.substring(0, 2)));
    }

    /* determine color scheme */
    const scheme = Appearance.getColorScheme() || 'light';

    dispatch(setColorSchemeApp(scheme));

    /* determine screen dimensions */
    // React Native 0.63 read the window size from the app's resource metrics, which leave out both system bars;
    // 0.88 reports the whole edge-to-edge window. The modals size themselves in vh() of this height (system-bars.03).
    const screenHeight = Dimensions.get('window').height - systemBarsHeight();
    const screenWidth = Dimensions.get('window').width;

    dispatch(setScreenDimensions(screenHeight, screenWidth));

    this.appearanceListener = this.appearanceListener.bind(this);

    // react-native-keyboard-manager was configured for iOS only; nothing to do on Android
  }

  componentDidMount() {
    // RN 0.65+: listeners return a subscription; removeChangeListener / removeEventListener are gone
    this.appearanceSubscription = Appearance.addChangeListener(this.appearanceListener);

    this.dimensionsSubscription = Dimensions.addEventListener('change', (newDimensions) => {
      const { dispatch } = this.store;

      const screenHeight = newDimensions.window.height - systemBarsHeight();
      const screenWidth = newDimensions.window.width;

      dispatch(setScreenDimensions(screenHeight, screenWidth));
    });
  }

  componentWillUnmount() {
    this.appearanceSubscription?.remove();
    this.dimensionsSubscription?.remove();
  }

  appearanceListener() {
    const { dispatch, getState } = this.store;

    const {
      app: { colorScheme: appColorScheme },
    } = getState();

    const scheme = Appearance.getColorScheme() || appColorScheme || 'light';

    dispatch(setColorSchemeApp(scheme));
  }

  render() {
    return (
      <SafeAreaProvider>
        <SystemBarsView>
        <PersistGate loading={<Loading />} persistor={this.persistor}>
          <Provider store={this.store}>
            {/* React Navigation 7: navigateDeprecated() keeps v5's "go back to the route if it is in the stack";
                navigationInChildEnabled keeps v5's navigate() to a screen of a nested navigator by its name */}
            <NavigationContainer navigationInChildEnabled>
              <InitialNavigator />
            </NavigationContainer>
          </Provider>
        </PersistGate>
        </SystemBarsView>
      </SafeAreaProvider>
    );
  }
}

export default AppContainer;
