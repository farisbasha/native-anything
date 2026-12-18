'use client';
import dynamic from 'next/dynamic';

// an address below a route folder that no page claims: react-router's "/*" route, the start page redirect
export default dynamic(() => import('../next/routes').then((m) => m.StartRoute), { ssr: false });
