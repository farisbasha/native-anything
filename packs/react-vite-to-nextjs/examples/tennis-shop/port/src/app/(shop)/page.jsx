import { getJson } from "../../lib/api.server";
import { MainPage } from "../../views/MainPage/MainPage";

export default async function Home() {
    return <MainPage products={await getJson("/products")} />;
}
