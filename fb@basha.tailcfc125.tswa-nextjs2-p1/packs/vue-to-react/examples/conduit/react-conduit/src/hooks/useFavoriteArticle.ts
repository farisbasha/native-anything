import { type Article, api } from '../services/api';
import useAsync from './useAsync';

export function useFavoriteArticle(article: Article, onUpdate: (a: Article) => void) {
  const { active, run } = useAsync(async () => {
    const res = await (article.favorited ? api.unfavorite(article.slug) : api.favorite(article.slug));
    onUpdate(res.article);
  });
  return { favoriteProcessGoing: active, favoriteArticle: run };
}
