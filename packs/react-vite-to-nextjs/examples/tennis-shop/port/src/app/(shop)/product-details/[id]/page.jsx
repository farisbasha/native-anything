import { getJson } from "../../../../lib/api.server";
import { ProductDetails } from "../../../../views/ProductDetails/ProductDetails";

export default async function Product({ params }) {
    const { id } = await params;
    return <ProductDetails product={await getJson(`/products/${id}`)} />;
}
