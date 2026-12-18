import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useShellParams } from './shellParams';
import TeamNavigation from './TeamNavigation';
import UserNavigation from './UserNavigation';

const Navigation = () => {
  // `router.asPath` (only its pathname was used) and `router.query.slug` (the `[slug]` segment of /teams/[slug]/*);
  // `router.isReady` is gone (pack rules nav.02, nav.04, nav.05)
  const asPath = usePathname();
  const params = useShellParams();
  const [activePathname, setActivePathname] = useState<null | string>(null);

  const slug = params?.slug as string;

  useEffect(() => {
    if (asPath) {
      const activePathname = new URL(asPath, location.href).pathname;
      setActivePathname(activePathname);
    }
  }, [asPath]);

  const Navigation = () => {
    if (slug) {
      return <TeamNavigation activePathname={activePathname} slug={slug} />;
    } else {
      return <UserNavigation activePathname={activePathname} />;
    }
  };

  return (
    <nav className="flex flex-1 flex-col">
      <Navigation />
    </nav>
  );
};

export default Navigation;
