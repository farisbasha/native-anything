'use client';
import dynamic from 'next/dynamic';

export default dynamic(() => import('../../../next/routes').then((m) => m.AccountRoute), { ssr: false });
