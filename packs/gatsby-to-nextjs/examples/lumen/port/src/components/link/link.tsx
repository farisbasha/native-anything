'use client';
// Gatsby's <Link>: the address gets its trailing slash (trailingSlash: "always"), and the link to the page being shown gets
// aria-current="page" and `activeClassName`, as @gatsbyjs/reach-router marks it.
import NextLink from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const withSlash = (to: string) => {
  const [p, rest = ''] = to.split(/(?=[?#])/);
  return (p.endsWith('/') ? p : `${p}/`) + rest;
};

interface LinkProps {
  to: string;
  className?: string;
  activeClassName?: string;
  rel?: string;
  children: ReactNode;
}

export function Link({ to, className, activeClassName, rel, children }: LinkProps) {
  const href = withSlash(to);
  const current = withSlash(usePathname() ?? '/');
  const active = current === href;
  const cls = [className, active ? activeClassName : undefined].filter(Boolean).join(' ');
  return (
    <NextLink href={href} className={cls} rel={rel} aria-current={active ? 'page' : undefined}>
      {children}
    </NextLink>
  );
}
