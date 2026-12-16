import ArticlesList from '../components/ArticlesList';
import PopularTags from '../components/PopularTags';

export default function Home() {
  return (
    <div className="home-page">
      <div className="banner">
        <div className="container">
          <h1 className="logo-font">conduit</h1>
          <p>A place to share your knowledge.</p>
        </div>
      </div>
      <div className="container page">
        <div className="row">
          <div className="col-md-9">
            <ArticlesList useGlobalFeed useMyFeed useTagFeed />
          </div>
          <div className="col-md-3">
            <div className="sidebar">
              <PopularTags />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
