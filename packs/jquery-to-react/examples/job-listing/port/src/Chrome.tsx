// The navigation and the footer of the public pages. Whitespace between inline elements is written out: the original's markup
// has a line break between the three links, which the browser shows as one space (dom.07).
export function PublicNav() {
  return (
    <nav>
      <span>
        <img alt="" />
        Logo
      </span>{' '}
      <span className="float-right">
        <a href="index.html">Home</a> <a href="signin.html">Sign In</a> <a href="signup.html">Sign Up</a>
      </span>
    </nav>
  );
}

export function Footer({ className }: { className?: string }) {
  return (
    <footer className={className}>
      <span className="designer">Designed by An'Apluss</span>
    </footer>
  );
}
