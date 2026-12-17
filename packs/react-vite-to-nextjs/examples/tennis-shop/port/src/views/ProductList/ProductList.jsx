"use client";

import { CenteredContent } from "../../components/CenteredContent/CenteredContent";
import { Products } from "../../components/Products/Products";

export function ProductList({ products }) {
    return (
        <CenteredContent>
            <Products products={products} />
        </CenteredContent>
    );
}
