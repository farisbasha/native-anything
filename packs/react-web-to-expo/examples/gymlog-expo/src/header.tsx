import { Link, usePathname, useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { base, bold, C, T } from './ui';

// The original's <header className="topbar"> (flex, gap 16, padding 10 16, wraps). At 384 dp it wraps into two lines: brand, then
// the nav with the unit button; the two lines are written out instead of relying on a wrap that fits to the last 0.1 dp. Plus the mock-mode banner.
// Active link: NavLink adds a #e3e6ea background (the brand link is active on "/" only).
const NAV: Array<[string, string]> = [
  ['Workouts', '/workouts'],
  ['Records', '/records'],
  ['Lessons', '/lessons'],
];

export function Header() {
  const path = usePathname();
  const router = useRouter();
  const active = (to: string) => (to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`));
  const linkBox = (to: string) => ({
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: 6,
    backgroundColor: active(to) ? C.border : 'transparent',
  });
  return (
    <>
      <View
        style={{
          rowGap: 16,
          paddingVertical: 10,
          paddingHorizontal: 16,
          backgroundColor: C.surface,
          borderBottomWidth: 1,
          borderBottomColor: C.border,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable accessibilityRole="link" accessibilityLabel="🏋️ Gymlog" onPress={() => router.navigate('/')} style={linkBox('/')}>
            <T style={bold}>🏋️ Gymlog</T>
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', columnGap: 16 }}>
          <View style={{ flex: 1, flexDirection: 'row', columnGap: 12 }}>
            {NAV.map(([label, to]) => (
              <Pressable key={to} accessibilityRole="link" accessibilityLabel={label} onPress={() => router.navigate(to as never)} style={linkBox(to)}>
                <T>{label}</T>
              </Pressable>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="KG"
            style={{ paddingVertical: 7, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: C.border, backgroundColor: 'transparent' }}
          >
            <T>KG</T>
          </Pressable>
        </View>
      </View>
      <View style={{ paddingVertical: 6, paddingHorizontal: 16, backgroundColor: '#fff3bf' }}>
        <Text style={{ fontSize: 14, lineHeight: 21, color: '#5c4400', textAlign: 'center' }}>
          Mock mode: data is fake and resets on reload (npm run dev:mock).
        </Text>
      </View>
    </>
  );
}
