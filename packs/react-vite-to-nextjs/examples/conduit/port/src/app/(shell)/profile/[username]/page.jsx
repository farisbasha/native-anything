import ProfileArticles from "@/views/ProfileArticles";
import { profileParams } from "@/helpers/staticParams";

export const generateStaticParams = profileParams;

export default function Page() {
  return <ProfileArticles />;
}
