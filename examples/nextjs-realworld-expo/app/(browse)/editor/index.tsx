import React from 'react';

import { useRequireAuth } from '../../../src/auth';
import { EditorForm } from '../../../src/components/EditorForm';

// app/(browse)/[locale]/editor/page.tsx. The withAuth middleware of the original is useRequireAuth.
export default function NewArticle() {
  const user = useRequireAuth('/editor');
  if (!user) return null;
  return <EditorForm />;
}
