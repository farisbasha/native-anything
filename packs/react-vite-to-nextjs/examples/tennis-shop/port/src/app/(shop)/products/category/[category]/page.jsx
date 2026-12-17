import { getJson } from "../../../../../lib/api.server";
import { ProductList } from "../../../../../views/ProductList/ProductList";

export default async function Category({ params }) {
    const { category } = await params;
    return <ProductList products={await getJson(`/products/category/${category}`)} />;
}
