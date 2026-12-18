import { site } from '@/lib/site';

/** The `TagsListQuery` static query: `group(field: tags)` over posts that are not drafts, sorted by tag. */
const useTagsList = () => site().tags;

export { useTagsList };
