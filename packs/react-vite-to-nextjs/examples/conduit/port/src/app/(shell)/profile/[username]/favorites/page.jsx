import ProfileFavArticles from "@/views/ProfileFavArticles";
import { profileParams } from "@/helpers/staticParams";

export const generateStaticParams = profileParams;

export default function Page() {
  return <ProfileFavArticles />;
}
