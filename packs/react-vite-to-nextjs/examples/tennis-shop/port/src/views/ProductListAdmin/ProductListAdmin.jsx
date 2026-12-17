"use client";

import { CenteredContent } from "../../components/CenteredContent/CenteredContent";
import { ProductListEdit } from "../../components/ProductListEdit/ProductListEdit";

export function ProductListAdmin({ products }) {
    return (
        <CenteredContent width={"100"}>
            <ProductListEdit initialProducts={products} />
        </CenteredContent>
    );
}
