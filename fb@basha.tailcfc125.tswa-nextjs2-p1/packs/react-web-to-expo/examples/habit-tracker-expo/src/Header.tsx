import { Link, usePathname, type Href } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';

import { is } from './rwa-defects';
import { c, ts } from './theme';

/** web: layout/Header.tsx (sticky bar: logo link, three NavLinks, theme button; the coin pill is `hidden sm:flex`). */
export function Header() {
  const path = usePathname();
  const active = (to: string) => (to === '/' ? path === '/' : path.startsWith(to));
  const item = (to: Href, label: string, on: boolean) => {
    const style = { backgroundColor: on ? c.indigo50 : c.header, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 };
    const text = <Text style={[ts.sm, { fontWeight: '500', color: on ? c.indigo700 : c.gray600 }]}>{label}</Text>;
    // defect: a nav link that is plain text (an actionable turned into static text)
    if (is('link-to-text') && label === 'Stats') return <View key={label} style={style}>{text}</View>;
    // defect: a link exposed as a button (undetectable against Android by design, see docs/web-to-expo.md)
    const role = is('link-as-button') && label === 'Stats' ? 'button' : 'link';
    return (
      <Link key={label} href={to} asChild>
        <Pressable accessibilityRole={role} accessibilityLabel={label} style={style}>
          {text}
        </Pressable>
      </Link>
    );
  };
  return (
    <View style={{ backgroundColor: c.header, borderBottomWidth: 1, borderBottomColor: c.gray200 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 }}>
        <Link href="/" asChild>
          <Pressable accessibilityRole="link" accessibilityLabel="✅">
            {/* the glyph is text inside the labelled link on the web, not a separate node: hidden from the tree, drawn as an image (the phone's emoji font draws a different check box) */}
            <Image accessible={false} importantForAccessibility="no" source={require('./assets/header-check.png')} style={{ width: 24, height: 28 }} />
          </Pressable>
        </Link>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {item('/', 'Dashboard', active('/'))}
          {item('/stats', 'Stats', active('/stats'))}
          {is('missing-control') ? null : item('/rewards', 'Rewards', active('/rewards'))}
          <Pressable accessibilityRole="button" accessibilityLabel="Switch to dark mode" style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }}>
            <Image accessible source={require('./assets/moon.png')} style={{ width: 18, height: 18 }} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}
