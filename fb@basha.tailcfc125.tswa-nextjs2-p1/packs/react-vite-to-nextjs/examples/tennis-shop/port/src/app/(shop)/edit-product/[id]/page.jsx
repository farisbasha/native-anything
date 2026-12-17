import { requireAdmin } from "../../../../lib/guard.server";
import { ProductEditPage } from "../../../../views/ProductEditPage/ProductEditPage";

export default async function EditProduct() {
    await requireAdmin();
    return <ProductEditPage />;
}
