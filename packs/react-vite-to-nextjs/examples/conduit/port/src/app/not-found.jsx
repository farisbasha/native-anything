import Link from "next/link";

// The original's `*` route sits outside the page shell: no header, no footer. A route group keeps the shell out of this page.
export default function NotFound() {
  return (
    <div className="not-found">
      <h1>404 Not Found</h1>
      <Link href="/">Go to home page</Link>
    </div>
  );
}
