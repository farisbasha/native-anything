import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View, Image } from 'react-native';

import { c, ts } from './theme';

/**
 * A React Native `Modal` is a separate Android window that the accessibility dump shows alone, so dialogs are an overlay in the
 * same screen (like notes-expo): the root layout draws whatever a screen put here over header and page (web: `fixed inset-0 bg-black/40`).
 */
type Ctx = { show: (n: ReactNode | null) => void };
const OverlayContext = createContext<Ctx>({ show: () => undefined });
export const useOverlay = () => useContext(OverlayContext);

export function OverlayHost({ children }: { children: ReactNode }) {
  const [node, setNode] = useState<ReactNode | null>(null);
  const value = useMemo(() => ({ show: setNode }), []);
  return (
    <OverlayContext.Provider value={value}>
      <View style={{ flex: 1 }}>
        {children}
        {node}
      </View>
    </OverlayContext.Provider>
  );
}

/** web: ui/Modal.tsx. `top` is where the dialog starts inside the 384 x 762 dp window (the web centres it; the number is read from the web capture). */
export function Dialog({ title, onClose, children, top = 195 }: { title: string; onClose: () => void; children: ReactNode; top?: number }) {
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)' }}>
      <Pressable accessible={false} importantForAccessibility="no" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} onPress={onClose} />
      <View style={{ position: 'absolute', top, left: 16, right: 16, backgroundColor: c.white, borderRadius: 12, boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)' }} /* tailwind shadow-xl */>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: c.gray100 }}>
          <Text accessibilityRole="header" style={[ts.lg, { fontWeight: '600', color: c.gray900 }]}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
            <Image accessible source={require('./assets/close.png')} style={{ width: 20, height: 20 }} />
          </Pressable>
        </View>
        <View style={{ paddingHorizontal: 20, paddingVertical: 16 }}>{children}</View>
      </View>
    </View>
  );
}
