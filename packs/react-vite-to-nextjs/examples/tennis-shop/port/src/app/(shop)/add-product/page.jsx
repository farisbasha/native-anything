import { requireAdmin } from "../../../lib/guard.server";
import { ProductAddPage } from "../../../views/ProductAddPage/ProductAddPage";

export default async function AddProduct() {
    await requireAdmin();
    return <ProductAddPage />;
}
