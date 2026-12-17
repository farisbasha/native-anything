import { hydrateRoot } from 'react-dom/client';

import { EmpAdmin } from './App';

// The build has written the page's first render into index.html (scripts/prerender.mjs); React attaches to it (dom.20).
hydrateRoot(document.body, <EmpAdmin />);
