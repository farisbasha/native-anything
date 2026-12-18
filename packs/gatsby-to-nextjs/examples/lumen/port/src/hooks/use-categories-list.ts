import { site } from '@/lib/site';

/** The `CategoriesListQuery` static query: `group(field: category)` over posts that are not drafts, sorted by category. */
const useCategoriesList = () => site().categories;

export { useCategoriesList };
