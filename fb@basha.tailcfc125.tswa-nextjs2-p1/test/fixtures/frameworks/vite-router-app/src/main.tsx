import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import Home from './pages/Home';
import { Layout } from './Layout';
import { lazy } from 'react';
const Settings = lazy(() => import('./pages/Settings'));

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'products/:id', lazy: () => import('./pages/Product'), loader: async () => null },
      { path: 'settings', element: <Settings /> },
      { path: 'admin', children: [{ path: 'users', Component: AdminUsers }, { path: '*', element: <p>Don't</p> }] },
    ],
  },
  { path: '/login', element: <Login />, action: async () => null },
]);
export const url = import.meta.env.VITE_API_URL;
fetch('/api/items');
