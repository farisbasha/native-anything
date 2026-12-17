// Port of src/context/ToastContext.jsx. `.toast-stack` is fixed at bottom 20, right 20 (max-width 360), over everything.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uid } from './utils/format';
import { BASE, R, font } from './theme';

type Kind = 'success' | 'error' | 'info';
interface Toast {
  id: string;
  message: string;
  type: Kind;
}
interface ToastApi {
  push: (message: string, type?: Kind, timeout?: number) => string;
  dismiss: (id: string) => void;
  success: (m: string) => void;
  error: (m: string) => void;
  info: (m: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within <ToastProvider>');
  return ctx;
}

const EDGE: Record<Kind, string> = { success: '#4ade80', error: '#f87171', info: '#b7a2f0' };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const insets = useSafeAreaInsets();
  const dismiss = useCallback((id: string) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const push = useCallback(
    (message: string, type: Kind = 'info', timeout = 3200) => {
      const id = uid();
      setToasts((t) => [...t, { id, message, type }]);
      if (timeout) setTimeout(() => dismiss(id), timeout);
      return id;
    },
    [dismiss],
  );
  const value = useMemo(
    () => ({
      push,
      dismiss,
      success: (m: string) => void push(m, 'success'),
      error: (m: string) => void push(m, 'error', 4500),
      info: (m: string) => void push(m, 'info'),
    }),
    [push, dismiss],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toasts.length ? (
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', bottom: 20 + insets.bottom, right: 20, maxWidth: 360, rowGap: 8, alignItems: 'flex-end' }}
        >
          {toasts.map((t) => (
            <View
              key={t.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                columnGap: 12,
                paddingVertical: 12,
                paddingHorizontal: 16,
                borderRadius: R.sm,
                backgroundColor: '#0e0e10',
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.14)',
                borderLeftWidth: 4,
                borderLeftColor: EDGE[t.type],
                elevation: 16,
              }}
            >
              <Text style={[font(BASE), { color: '#ffffff', flexShrink: 1 }]}>{t.message}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={() => dismiss(t.id)}>
                <Text style={[font(17, 400, 'normal'), { color: '#b4bcc4' }]}>×</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}
