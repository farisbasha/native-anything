/// <reference types="vite/client" />
import type { DetailedHTMLProps, HTMLAttributes } from 'react';

// Angular renders every component inside its own host element (<app-article-list>, <app-favorite-button>, ...). Unknown elements
// are inline boxes, so a float or a margin on a host changes the layout: the port keeps the same custom elements.
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      [tag: `app-${string}`]: DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>;
      'router-outlet': DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>;
    }
  }
}

interface ImportMetaEnv {
  readonly VITE_API_HOST?: string;
}
