"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// The original was a HashRouter app: its addresses are `/#/article/x`. An address opened fresh is redirected by the script in
// app/layout.jsx before React starts; an address set while the app is open (a link to `/#/settings`, a bookmark's hash change)
// arrives here as `hashchange` and becomes a client-side navigation, like the original's.
function LegacyHashRedirect() {
  const router = useRouter();

  useEffect(() => {
    const follow = () => {
      if (window.location.hash.startsWith("#/"))
        router.replace(window.location.hash.slice(1));
    };

    window.addEventListener("hashchange", follow);

    return () => window.removeEventListener("hashchange", follow);
  }, [router]);

  return null;
}

export default LegacyHashRedirect;
