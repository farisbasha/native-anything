/// <reference types="vite/client" />
import type { DetailedHTMLProps, HTMLAttributes } from 'react';

// AngularJS keeps every component's element in the DOM (<article-list>, <favorite-btn>, <ng-transclude>, ...). Unknown elements
// are inline boxes, so the port renders the same custom elements: the boxes and the depth of the tree stay the same.
type Host = DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement>;
declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'app-header': Host;
      'app-footer': Host;
      'article-list': Host;
      'article-preview': Host;
      'article-meta': Host;
      'article-actions': Host;
      'favorite-btn': Host;
      'follow-btn': Host;
      'list-errors': Host;
      'list-pagination': Host;
      'ng-transclude': Host;
      comment: Host;
    }
  }
}

interface ImportMetaEnv {
  readonly VITE_API_HOST?: string;
}
