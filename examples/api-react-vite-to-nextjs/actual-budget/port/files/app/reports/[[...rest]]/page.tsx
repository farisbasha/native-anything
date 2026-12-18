'use client';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';

const ReportsRoute = dynamic(() => import('../../../next/routes').then((m) => m.ReportsRoute), { ssr: false });

// "/reports/*": the part after /reports is matched by the reports' own <Routes> (ReportRouter)
export default function ReportsPage() {
  const { rest } = useParams<{ rest?: string[] }>();
  return <ReportsRoute rest={(rest ?? []).join('/')} />;
}
