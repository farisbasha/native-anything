// react-native-localize findBestAvailableLanguage() on expo-localization: the first device locale whose language (or
// full tag) is in the list wins, in the device's order of preference. Returns { languageTag, isRTL } like the original.
import { getLocales } from 'expo-localization';

export const findBestAvailableLanguage = (languageTags) => {
  for (const { languageTag, languageCode, textDirection } of getLocales()) {
    const match = languageTags.find((tag) => tag === languageTag) || languageTags.find((tag) => tag === languageCode);
    if (match) return { languageTag: match, isRTL: textDirection === 'rtl' };
  }
  return undefined;
};
