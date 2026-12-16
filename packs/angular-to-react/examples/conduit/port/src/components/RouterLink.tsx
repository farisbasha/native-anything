// routerLink + routerLinkActive. Angular puts the class "active" on the link when the URL starts with the link (or equals it
// with exact: true) and sets no aria-current, so this is a plain <a> with a computed class, not react-router's NavLink.
import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';

interface Props {
  to: string;
  className?: string;
  /** routerLinkActive="active" */
  activeClass?: boolean;
  /** [routerLinkActiveOptions]="{ exact: true }" */
  exact?: boolean;
  children: ReactNode;
}

export default function RouterLink({ to, className, activeClass, exact, children }: Props) {
  const { pathname } = useLocation();
  const seg = (p: string) => p.replace(/\/+$/, '');
  const active = activeClass && (exact ? seg(pathname) === seg(to) : seg(pathname) === seg(to) || pathname.startsWith(`${seg(to)}/`));
  return (
    <Link to={to} className={[className, active ? 'active' : ''].filter(Boolean).join(' ') || undefined}>
      {children}
    </Link>
  );
}
