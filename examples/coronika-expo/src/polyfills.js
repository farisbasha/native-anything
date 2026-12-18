// uuid v4 needs crypto.getRandomValues. The original installed react-native-get-random-values; the port takes the
// function from expo-crypto (an Expo module, no extra native package).
import { getRandomValues } from 'expo-crypto';

if (typeof global.crypto !== 'object') global.crypto = {};
if (typeof global.crypto.getRandomValues !== 'function') global.crypto.getRandomValues = getRandomValues;
