import ArticleDetail from '../components/ArticleDetail';
import ArticleDetailComments from '../components/ArticleDetailComments';
import styles from './Article.module.css';

export default function Article() {
  return (
    <div className="article-page">
      <ArticleDetail />
      <div className={`row ${styles.row}`}>
        <div className="col-xs-12 col-md-8 offset-md-2">
          <ArticleDetailComments />
        </div>
      </div>
    </div>
  );
}
