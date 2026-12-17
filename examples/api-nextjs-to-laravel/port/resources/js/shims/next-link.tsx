import { Link as InertiaLink } from '@inertiajs/react';
import type { AnchorHTMLAttributes, ReactNode } from 'react';

/** `next/link` for the components that moved unchanged: an Inertia link (client-side navigation, the same `<a href>`). */
type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; passHref?: boolean; prefetch?: boolean; children?: ReactNode };

export default function Link({ passHref: _p, prefetch: _f, ...props }: Props) {
  return <InertiaLink {...(props as Parameters<typeof InertiaLink>[0])} />;
}
