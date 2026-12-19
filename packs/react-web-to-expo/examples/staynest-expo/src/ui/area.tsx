// The app area: the window between the status bar and the navigation bar (pre-port.05: the web window is this area). `100vh` and
// `90vh` of the original are shares of its height, measured where the app draws, never a number for one device.
import { createContext, useContext } from 'react';

export const AreaCtx = createContext<{ h: number; w: number }>({ h: 0, w: 0 });
export const useArea = () => useContext(AreaCtx);
