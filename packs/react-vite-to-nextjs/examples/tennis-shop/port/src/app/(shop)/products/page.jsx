import { getJson } from "../../../lib/api.server";
import { requireAdmin } from "../../../lib/guard.server";
import { ProductListAdmin } from "../../../views/ProductListAdmin/ProductListAdmin";

export default async function AdminProducts() {
    await requireAdmin();
    return <ProductListAdmin products={await getJson("/products")} />;
}
