'use client';
// Gatsby's RouteAnnouncer (gatsby 5.14 cache-dir/navigation.js, route-announcer-props.js): a visually hidden live region that
// says "Navigated to <first h1 of the page, else the title>" after each client-side navigation, never on the first load.
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

export function RouteAnnouncer() {
  const pathname = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    requestAnimationFrame(() => {
      let pageName = `new page at ${pathname}`;
      if (document.title) pageName = document.title;
      const headings = document.querySelectorAll('#gatsby-focus-wrapper h1');
      if (headings.length) pageName = headings[0].textContent ?? pageName;
      const text = `Navigated to ${pageName}`;
      if (ref.current && ref.current.innerText !== text) ref.current.innerText = text;
    });
  }, [pathname]);
  return (
    <div
      id="gatsby-announcer"
      style={{ position: 'absolute', top: 0, width: 1, height: 1, padding: 0, overflow: 'hidden', clip: 'rect(0, 0, 0, 0)', whiteSpace: 'nowrap', border: 0 }}
      aria-live="assertive"
      aria-atomic="true"
      ref={ref}
    />
  );
}
