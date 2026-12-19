// Dialogs and dropdowns are drawn in the same window as the page, above it (routing.md: a React Native Modal is a separate
// Android window and hides the page from the tree; stack.09: an overlay over the app area, centred with flex). A Portal hands
// its children to the host at the root, after the screens, so they cover the top bar as the original's fixed backdrop does.
import { createContext, useContext, useEffect, useId, useState, type ReactNode } from 'react';

type Entry = { key: string; node: ReactNode };
const Ctx = createContext<{ mount: (k: string, n: ReactNode) => void; unmount: (k: string) => void } | null>(null);

export function PortalProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Entry[]>([]);
  const [api] = useState(() => ({
    mount: (key: string, node: ReactNode) =>
      setItems((s) => (s.some((e) => e.key === key) ? s.map((e) => (e.key === key ? { key, node } : e)) : [...s, { key, node }])),
    unmount: (key: string) => setItems((s) => s.filter((e) => e.key !== key)),
  }));
  return (
    <Ctx.Provider value={api}>
      {children}
      {items.map((e) => (
        <PortalSlot key={e.key}>{e.node}</PortalSlot>
      ))}
    </Ctx.Provider>
  );
}

function PortalSlot({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

export function Portal({ children }: { children: ReactNode }) {
  const api = useContext(Ctx);
  const key = useId();
  useEffect(() => {
    api?.mount(key, children);
  });
  useEffect(() => () => api?.unmount(key), [api, key]);
  return null;
}
