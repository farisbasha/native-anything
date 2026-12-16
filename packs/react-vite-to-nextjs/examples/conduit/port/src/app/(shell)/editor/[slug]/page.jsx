import ArticleEditor from "@/views/ArticleEditor";
import { articleParams } from "@/helpers/staticParams";

export const generateStaticParams = articleParams;

export default function Page() {
  return <ArticleEditor />;
}
