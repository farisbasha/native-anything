import DOMPurify from 'dompurify';
import { marked } from 'marked';
import { useEffect, useState } from 'react';

// shared/pipes/markdown: marked, then the HTML sanitised (Angular's DomSanitizer there, DOMPurify here). The pipe is async, so
// the <div> is empty until the first render has finished.
export default function Markdown({ content }: { content: string }) {
  const [html, setHtml] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    Promise.resolve(marked.parse(content)).then((h) => live && setHtml(DOMPurify.sanitize(h)));
    return () => {
      live = false;
    };
  }, [content]);
  return <div dangerouslySetInnerHTML={{ __html: html ?? '' }} />;
}
