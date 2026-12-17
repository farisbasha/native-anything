"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// react-router's NavLink without a className prop: it adds the class "active" and aria-current="page" to the link of the
// current address, and an empty class attribute otherwise. "/" is active on "/" only.
export function NavLink({ children, href }) {
    const pathname = usePathname();
    const isActive = pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

    return (
        <Link
            aria-current={isActive ? "page" : undefined}
            className={isActive ? "active" : ""}
            href={href}
        >
            {children}
        </Link>
    );
}
