import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';

import { router } from './App';

// `<div ui-view>` is the mount point of the original; the port mounts on the same element.
createRoot(document.getElementById('ui-view') as HTMLElement).render(<RouterProvider router={router} />);
