import MapView from 'react-native-maps';
import { Camera } from 'expo-camera';
import { Canvas } from '@shopify/react-native-skia';
import { View } from 'react-native';
export default function Home() { return <View><MapView /><Camera /><Canvas /></View>; }
