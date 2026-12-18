import 'node-libs-react-native/globals';
import './src/polyfills';
import { registerRootComponent } from 'expo';
import * as NavigationBar from 'expo-navigation-bar';
import * as SplashScreen from 'expo-splash-screen';
import App from './src/index';

// light navigation-bar buttons on the black bar the original's theme drew (SystemBarsView draws the black)
NavigationBar.setStyle('dark');
// the original's MainActivity showed react-native-splash-screen until the Splash screen hid it
SplashScreen.preventAutoHideAsync().catch(() => {});
registerRootComponent(App);
