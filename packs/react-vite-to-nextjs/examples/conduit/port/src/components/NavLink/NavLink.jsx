"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// react-router's NavLink for next/link: the active test (`end` matches the whole path only) and the aria-current="page"
// that react-router sets on the active link (the original's DOM has it).
function NavLink({ children, className, end, href }) {
  const pathname = usePathname();
  const isActive = end
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      aria-current={isActive ? "page" : undefined}
      className={className({ isActive })}
      href={href}
    >
      {children}
    </Link>
  );
}

export default NavLink;
