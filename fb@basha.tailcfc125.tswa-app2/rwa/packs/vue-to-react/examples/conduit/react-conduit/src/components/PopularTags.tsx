// PopularTags.vue: top-level `await fetchTags()` inside <Suspense> -> effect + state.
import { useEffect, useState } from 'react';
import { api } from '../services/api';
import AppLink from './AppLink';

export default function PopularTags() {
  const [tags, setTags] = useState<string[] | null>(null);
  useEffect(() => {
    api.getTags().then((r) => setTags(r.tags));
  }, []);
  if (tags === null) return <>Popular tags are downloading...</>;
  return (
    <>
      <p>Popular Tags</p>
      <div className="tag-list">
        {tags.map((tag) => (
          <AppLink key={tag} className="tag-pill tag-default" aria-label={tag} name="tag" params={{ tag }}>
            {tag}
          </AppLink>
        ))}
      </div>
    </>
  );
}
