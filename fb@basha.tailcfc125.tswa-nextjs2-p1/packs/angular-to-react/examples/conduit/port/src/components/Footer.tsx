import RouterLink from './RouterLink';

export default function Footer() {
  return (
    <app-layout-footer>
      <footer>
        <div className="container">
          <RouterLink className="logo-font" to="/">
            <img src="assets/conduit-logo.svg" alt="Conduit" className="footer-logo" />
          </RouterLink>
          <span className="attribution">
            {` © ${new Date().getFullYear()}. An interactive learning project from `}
            <a href="https://github.com/gothinkster/realworld">RealWorld OSS Project</a>
            {'. Code licensed under MIT. '}
          </span>
        </div>
      </footer>
    </app-layout-footer>
  );
}
