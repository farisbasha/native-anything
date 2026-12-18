// Settings "Clear data" ends with `location.href = '/'`: a fresh page load. The port remounts the providers (they read
// storage again) and goes to "/".
import { createContext, useContext } from 'react';

export const ReloadCtx = createContext<() => void>(() => {});
export const useReload = () => useContext(ReloadCtx);
