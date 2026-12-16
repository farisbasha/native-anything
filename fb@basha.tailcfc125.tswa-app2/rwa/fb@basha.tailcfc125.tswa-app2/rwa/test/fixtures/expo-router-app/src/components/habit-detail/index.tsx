import Animated from 'react-native-reanimated';
import { GestureDetector } from 'react-native-gesture-handler';
import { ScrollView } from 'react-native';
import { useDb } from '../../lib/db';
import { Chart } from './chart';

export function HabitDetailScreen() {
  useDb();
  return <ScrollView><GestureDetector><Animated.View><Chart /></Animated.View></GestureDetector></ScrollView>;
}
