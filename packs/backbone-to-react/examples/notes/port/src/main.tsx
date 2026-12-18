import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';

import { router } from './App';

// The original's markup sits directly in <body> (navigation bar, then the container): no wrapper element.
createRoot(document.body).render(<RouterProvider router={router} />);
