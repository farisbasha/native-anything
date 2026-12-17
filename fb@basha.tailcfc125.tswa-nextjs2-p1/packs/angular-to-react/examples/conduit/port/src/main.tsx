import { createRoot } from 'react-dom/client';
import App from './App';

// The Angular host element <app-root> is kept: it is part of the layout (an inline custom element) and of the element tree.
createRoot(document.querySelector('app-root') as HTMLElement).render(<App />);
