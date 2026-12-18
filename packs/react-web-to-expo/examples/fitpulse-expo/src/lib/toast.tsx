// Port of src/toast.jsx: up to four toasts, each gone after 3200 ms, pinned bottom 20 / right 20 (.toasts, .toast in base.css).
// stack.09: an overlay over the app area, pinned with flex offsets, never a top computed from a screen height.
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react-native';
import { font, useT } from './theme';
import { IconButton } from '../components/ui';

type Kind = 'success' | 'error' | 'info';
type Item = { id: number; msg: string; type: Kind };
const ToastCtx = createContext<(msg: string, type?: Kind) => void>(() => {});
const ICONS = { success: CheckCircle2, error: AlertTriangle, info: Info };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const dismiss = (id: number) => setItems((s) => s.filter((t) => t.id !== id));
  const toast = useCallback((msg: string, type: Kind = 'success') => {
    const id = Math.random();
    setItems((s) => [...s.slice(-3), { id, msg, type }]);
    setTimeout(() => dismiss(id), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <Toasts items={items} dismiss={dismiss} />
    </ToastCtx.Provider>
  );
}

function Toasts({ items, dismiss }: { items: Item[]; dismiss: (id: number) => void }) {
  const t = useT();
  if (!items.length) return null;
  const edge = { success: t.good, error: t.bad, info: t.info };
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', bottom: 20, right: 20, gap: 10, zIndex: 200, elevation: 20 }}>
      {items.map((it) => {
        const Icon = ICONS[it.type] || Info;
        return (
          <View
            key={it.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              minWidth: 260,
              maxWidth: 380,
              backgroundColor: t.surface,
              borderWidth: 1,
              borderColor: t.border,
              borderLeftWidth: 4,
              borderLeftColor: edge[it.type],
              borderRadius: 12,
              paddingVertical: 10,
              paddingHorizontal: 12,
              elevation: 12,
              shadowColor: '#141628',
              shadowOpacity: 0.18,
              shadowRadius: 30,
              shadowOffset: { width: 0, height: 20 },
            }}
          >
            {/* .toast.success svg:first-child { color: var(--good) } */}
            <Icon size={18} color={edge[it.type]} />
            <Text style={[font(14.4), { color: t.text, flexShrink: 1, flexGrow: 1 }]}>{it.msg}</Text>
            <IconButton label="Dismiss" onPress={() => dismiss(it.id)}>
              <X size={14} color={t.text} />
            </IconButton>
          </View>
        );
      })}
    </View>
  );
}

export const useToast = () => useContext(ToastCtx);
