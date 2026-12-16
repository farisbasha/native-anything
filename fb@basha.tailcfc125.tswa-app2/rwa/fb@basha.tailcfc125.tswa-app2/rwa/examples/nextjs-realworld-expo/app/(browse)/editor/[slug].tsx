import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';

import * as api from '../../../src/api';
import { useRequireAuth } from '../../../src/auth';
import { EditorForm } from '../../../src/components/EditorForm';
import type { ArticleItem } from '../../../src/types';

// app/(browse)/[locale]/editor/[slug]/page.tsx: only the author may edit, everybody else is sent home.
export default function EditArticle() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const user = useRequireAuth(`/editor/${slug}`);
  const router = useRouter();
  const [article, setArticle] = useState<ArticleItem | null>(null);
  useEffect(() => {
    if (!user) return;
    api.getArticle(slug).then(
      (a) => (a.author.id === user.id ? setArticle(a) : router.replace('/')),
      () => router.replace('/'),
    );
  }, [slug, user, router]);
  if (!article) return null;
  return <EditorForm article={article} />;
}
