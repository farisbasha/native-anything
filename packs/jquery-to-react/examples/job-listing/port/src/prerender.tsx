import { renderToString } from 'react-dom/server';

import { SignIn } from './pages/signin';
import { SignUp } from './pages/signup';

/** The first render of the pages that need no data, written into their HTML at build time (scripts/prerender.mjs, dom.20). */
export const pages: Record<string, () => string> = {
  'signin.html': () => renderToString(<SignIn />),
  'signup.html': () => renderToString(<SignUp />),
};
