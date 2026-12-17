import type { AnchorHTMLAttributes, MouseEvent } from 'react';
import { useNavigate } from 'react-router';

/**
 * `ui-sref`: an anchor with the hash address as its href (`#/article/x`), navigating in the app on a plain click.
 * `ui-sref-active` adds a class only, never `aria-current` (routing.06, routing.07).
 */
export function SrefLink({ to, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const navigate = useNavigate();
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    rest.onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    navigate(to);
  };
  return <a {...rest} href={`#${to}`} onClick={onClick} />;
}

/** `<a href="" ng-click="...">`: AngularJS keeps the empty href and cancels the navigation. */
export function ClickLink(props: AnchorHTMLAttributes<HTMLAnchorElement> & { onActivate: () => void }) {
  const { onActivate, ...rest } = props;
  return (
    <a
      {...rest}
      href=""
      onClick={(e) => {
        e.preventDefault();
        onActivate();
      }}
    />
  );
}

/** `show-authed="true|false"`: the element stays, its inline style is `display: inherit` or `none` (components.08). */
export const authedStyle = (signedIn: boolean, wanted: boolean) => ({ display: signedIn === wanted ? 'inherit' : 'none' });
