// toast.jsx of the original: up to four toasts at the bottom right, each removed after 3200 ms (determinism.09: the timeout is
// ported with its delay from the source, nothing else).
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { CircleCheck, TriangleAlert, Info, X } from 'lucide-react-native';
import { appRandom } from '../lib/random';
import { T, size } from '../ui/text';
import { IconBtn } from '../ui/kit';
import { useTheme } from '../ui/theme';
import { BAD, GOOD, INFO } from '../ui/tokens';

type Kind = 'success' | 'error' | 'info';
type Toast = { id: number; msg: string; type: Kind };
const ToastCtx = createContext<(msg: string, type?: Kind) => void>(() => {});
const ICONS = { success: CircleCheck, error: TriangleAlert, info: Info };
const TONE = { success: GOOD, error: BAD, info: INFO };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const dismiss = (id: number) => setItems((s) => s.filter((t) => t.id !== id));
  const toast = useCallback((msg: string, type: Kind = 'success') => {
    const id = appRandom();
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

/** .toasts: fixed 20 dp from the bottom and right, a column with gap 10; .toast min 260, max 380 wide, a 4 dp left border. */
function Toasts({ items, dismiss }: { items: Toast[]; dismiss: (id: number) => void }) {
  const t = useTheme();
  if (!items.length) return null;
  return (
    <View style={{ position: 'absolute', bottom: 20, right: 20, gap: 10, zIndex: 200 }} pointerEvents="box-none">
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
              backgroundColor: t.c.surface,
              borderWidth: 1,
              borderColor: t.c.border,
              borderLeftWidth: 4,
              borderLeftColor: it.type === 'success' ? GOOD : TONE[it.type],
              borderRadius: 12,
              paddingVertical: 10,
              paddingHorizontal: 12,
              elevation: 12,
            }}
          >
            <Icon size={18} color={TONE[it.type]} />
            <T style={[size(14.4), { flex: 1 }]}>{it.msg}</T>
            <IconBtn icon={X} size={14} name="Dismiss" onPress={() => dismiss(it.id)} />
          </View>
        );
      })}
    </View>
  );
}

export const useToast = () => useContext(ToastCtx);
