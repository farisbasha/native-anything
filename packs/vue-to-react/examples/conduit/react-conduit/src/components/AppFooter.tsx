import AppLink from './AppLink';

export default function AppFooter() {
  return (
    <footer>
      <div className="container">
        <AppLink className="logo-font" name="global-feed">
          conduit
        </AppLink>
        <span className="attribution">
          An interactive learning project from <a href="https://thinkster.io">Thinkster</a>. Code &amp; design licensed
          under MIT.
        </span>
      </div>
      <div className="container">
        <span className="attribution" style={{ margin: 0 }}>
          <a href="https://github.com/mutoe/vue3-realworld-example-app">Real world app</a> implementation using Vue v3
          with Typescript and Composition Api
        </span>
      </div>
    </footer>
  );
}
