import Article from "@/views/Article";
import { articleParams } from "@/helpers/staticParams";

export const generateStaticParams = articleParams;

export default function Page() {
  return <Article />;
}
