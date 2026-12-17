import { renderToString } from 'react-dom/server';

import { EmpAdmin } from './App';

/** The page's first render, written into index.html at build time (scripts/prerender.mjs, dom.20). */
export const render = () => renderToString(<EmpAdmin />);
