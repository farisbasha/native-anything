// Root layout of the pages generated at build time: the shell with the head and body class of the address. GPL-2.0-or-later.
import { Document } from '../../components/document';
import { pathOf } from '../../lib/paths';
import { resolve } from '../../lib/route';

export default async function Layout({ children, params }: { children: React.ReactNode; params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  return <Document route={resolve(pathOf(slug))}>{children}</Document>;
}
