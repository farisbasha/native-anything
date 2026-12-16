// Stand-in for react-hot-toast: toasts are not part of any compared state, so they are dropped.
type Opts = { icon?: string };
const noop = (_message: string, _opts?: Opts) => undefined;
const toast = { success: noop, error: noop };
export default toast;
