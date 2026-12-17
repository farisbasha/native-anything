/**
 * The porter's launch step for an app port (harness/contrib/pack-app.md, contrib.pack-app.05): before a registered run, open every route the
 * registration names on the emulator and record whether it opened. Only the port is launched: no original is captured, nothing is compared.
 */

interface FlowLike {
  start?: string;
  states: Array<{ name: string; start?: string }>;
}

/** Every distinct route a state starts from, in the order of the flow. */
export function launchRoutes(flow: FlowLike): string[] {
  const out: string[] = [];
  for (const s of flow.states) {
    const r = s.start ?? flow.start ?? '/';
    if (!out.includes(r)) out.push(r);
  }
  return out;
}

export interface LaunchVerdict {
  opens: boolean;
  reason?: string;
}

/** Screens a framework shows instead of the app: a route that does not exist, or a render error. */
const NOT_FOUND = [
  /^unmatched route$/i,
  /^this screen doesn['’]t exist\.?$/i,
  /^page could not be found\.?$/i,
];
const ERROR_SCREEN = [/^render error$/i, /^something went wrong\.?$/i, /^uncaught error$/i];

/**
 * Did the route open? It did when the app settled and answered, the screen is not a framework's not-found or error page, and the log of
 * the launch has no fatal or JavaScript error.
 */
export function opensVerdict(o: { settled: boolean; texts: string[]; log: string }): LaunchVerdict {
  if (!o.settled)
    return { opens: false, reason: 'did not settle (the app did not come up or did not answer)' };
  const t = o.texts.map((x) => x.trim());
  if (t.some((x) => NOT_FOUND.some((re) => re.test(x))))
    return { opens: false, reason: 'a "not found" screen: the route is not registered' };
  if (t.some((x) => ERROR_SCREEN.some((re) => re.test(x))))
    return { opens: false, reason: 'an error screen' };
  if (/FATAL EXCEPTION|ReactNativeJS: (Error|TypeError|ReferenceError|Invariant)/.test(o.log))
    return { opens: false, reason: 'a fatal or JavaScript error in the log' };
  return { opens: true };
}
