import '../css/app.css';
import '../css/fonts.css';
import { createInertiaApp } from '@inertiajs/react';
import type { ComponentType, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import RootLayout from '@/app/layout';
import DashboardGroupLayout from '@/app/(dashboard)/layout';
import DashboardLayout from '@/app/(dashboard)/dashboard/layout';
import Home from '@/app/(dashboard)/page';
import Pricing from '@/app/(dashboard)/pricing/page';
import SignIn from '@/app/(login)/sign-in/page';
import SignUp from '@/app/(login)/sign-up/page';
import Team from '@/app/(dashboard)/dashboard/page';
import General from '@/app/(dashboard)/dashboard/general/page';
import Activity from '@/app/(dashboard)/dashboard/activity/page';
import Security from '@/app/(dashboard)/dashboard/security/page';
import NotFound from '@/app/not-found';

// The App Router's folders as Inertia pages: each page with the layouts of the folders above it, outermost first.
type Layout = ComponentType<{ children: ReactNode }>;
const pages: Record<string, [ComponentType<any>, Layout[]]> = {
  home: [Home, [RootLayout, DashboardGroupLayout]],
  pricing: [Pricing, [RootLayout, DashboardGroupLayout]],
  'sign-in': [SignIn, [RootLayout]],
  'sign-up': [SignUp, [RootLayout]],
  'dashboard/team': [Team, [RootLayout, DashboardGroupLayout, DashboardLayout]],
  'dashboard/general': [General, [RootLayout, DashboardGroupLayout, DashboardLayout]],
  'dashboard/activity': [Activity, [RootLayout, DashboardGroupLayout, DashboardLayout]],
  'dashboard/security': [Security, [RootLayout, DashboardGroupLayout, DashboardLayout]],
  'not-found': [NotFound, [RootLayout]],
};

createInertiaApp({
  resolve: (name) => {
    const [Page, layouts] = pages[name];
    const page = Page as ComponentType<any> & { layout?: unknown };
    page.layout = (child: ReactNode) => layouts.reduceRight<ReactNode>((inner, L) => <L>{inner}</L>, child);
    return page;
  },
  setup({ el, App, props }) {
    createRoot(el).render(<App {...props} />);
  },
  progress: false,
});
