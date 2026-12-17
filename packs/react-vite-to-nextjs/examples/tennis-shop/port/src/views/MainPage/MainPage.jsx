"use client";

import { Hero } from "../../components/Hero/Hero";
import { Products } from "../../components/Products/Products";

export function MainPage({ products }) {

    return (
        <>
            <Hero />
            <Products products={products} />
        </>
    );
}
