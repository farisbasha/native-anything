import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import HomeScreen from './screens/Home';
import { ProfileScreen } from './screens/Profile';

const Stack = createNativeStackNavigator();

const linking = {
  prefixes: ['demoapp://'],
  config: { screens: { Home: '', Profile: 'user/:id' } },
};

export default function App() {
  return (
    <NavigationContainer linking={linking}>
      <Stack.Navigator>
        <Stack.Screen name="Home" component={HomeScreen} />
        <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Me' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
