import AppLink from '../components/AppLink';

export default function NotFound() {
  return (
    <div className="container page">
      <div className="row">
        <div className="col-md-8 offset-md-2">
          <h1>Page Not Found</h1>
          <p>The page you're looking for doesn't exist.</p>
          <AppLink className="btn btn-primary" name="global-feed">
            Go to Home
          </AppLink>
        </div>
      </div>
    </div>
  );
}
