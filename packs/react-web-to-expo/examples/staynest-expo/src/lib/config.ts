// config.js of the original, unchanged except that the icons come from lucide-react-native (the original uses lucide-react).
import { Compass, CalendarCheck, Heart, ChartColumn, Building2, Map } from 'lucide-react-native';
import type { ComponentType } from 'react';

export type IconType = ComponentType<{ size?: number; color?: string; fill?: string; strokeWidth?: number }>;

export interface NavItem {
  to: string;
  label: string;
  icon: IconType;
  role?: string;
}

export const APP = {
  key: 'staynest',
  name: 'StayNest',
  short: 'Hotel booking',
  logo: '🏨',
  accent: 'ocean',
  tagline: 'Find stays you will remember.',
  description: 'Search hundreds of handpicked hotels, resorts and villas across India, compare rooms, book in seconds and manage every trip in one place.',
  heroPoints: ['Real-time room availability & instant booking', 'Smart filters, map view and price insights', 'Loyalty rewards on every night you stay'],
  heroCards: [
    { icon: '🏝️', title: 'Goa · Beach Resort', sub: '₹6,499 / night · ★ 4.8' },
    { icon: '🏰', title: 'Udaipur · Heritage', sub: 'Lake view suite available' },
  ],
  searchPlaceholder: 'Search city, hotel or area…',
  demo: { name: 'Bharath Kumar', email: 'demo@staynest.app', password: 'Demo@1234', role: 'host' },
  roles: [
    { value: 'guest', label: '🧳 Traveller' },
    { value: 'host', label: '🏡 Property host' },
  ],
  nav: [
    { to: '/', label: 'Explore', icon: Compass },
    { to: '/map', label: 'Map view', icon: Map },
    { to: '/trips', label: 'My trips', icon: CalendarCheck },
    { to: '/wishlist', label: 'Wishlist', icon: Heart },
    { to: '/insights', label: 'Travel insights', icon: ChartColumn },
    { to: '/host', label: 'Host studio', icon: Building2, role: 'host' },
  ] as NavItem[],
};
