import type { InputHTMLAttributes, ReactNode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';

/** Each page renders into its <body>, as the original's markup sits directly in <body>: no extra wrapper element. */
export const mount = (page: ReactNode) => createRoot(document.body).render(page);

/**
 * For a page whose first render needs no data (sign-in, sign-up): the build writes that render into the page's HTML (prerender.tsx),
 * so the browser parses it with the page, as it parses the original's markup, and React attaches to it. Content that a script inserts
 * after load is drawn slightly differently by Chrome on Linux at a phone's scale (dom.20).
 */
export const hydrate = (page: ReactNode) => hydrateRoot(document.body, page);

const onServer = typeof document === 'undefined';

/**
 * An uncontrolled input of a prerendered page. While hydrating, React sets `type` and `name` on every input, and `value` on a submit
 * input, again, to the same strings: the browser then lays out and repaints those controls after the page has been drawn, and
 * whether that lands before or after the first paint depends on the machine. On Chrome for Linux at a phone's scale the repainted
 * label is anti-aliased differently (dom.24). The prerendered HTML carries these attributes; the client render leaves them out, so
 * hydration has nothing to write. Only for inputs whose value is read from the form, never from state.
 */
export function StaticInput({ type, name, value, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return onServer ? <input type={type} name={name} value={value} {...rest} /> : <input {...rest} />;
}
