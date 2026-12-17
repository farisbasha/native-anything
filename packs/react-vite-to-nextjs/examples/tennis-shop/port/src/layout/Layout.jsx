"use client";

import { Footer } from "../components/Footer/Footer";
import { IconMenu } from "../components/IconMenu/IconMenu";
import { ShopName } from "../components/ShopName/ShopName";
import { MainContent } from "../components/MainContent/MainContent";
import { MainMenu } from "../components/MainMenu/MainMenu";
import { TopBar } from "../components/TopBar/TopBar";
import { CartContext } from "../contexts/CartContext";
import { FavouritesContextProvider } from "../contexts/FavouritesContextProvider";
import { useCallback, useEffect, useState } from "react";
import { v4 as uuidv4 } from "uuid";

export function Layout({ children }) {
    const getUserId = useCallback(() => {
        const storedId = localStorage.getItem("userId");

        if (!storedId) {
            const newId = uuidv4();
            localStorage.setItem("userId", newId);
            return newId;
        } else {
            return storedId;
        }
    }, []);

    // The server has no localStorage: the first render is empty on both sides, the stored values arrive after mount.
    const [userId, setUserId] = useState(null);

    const [cartItems, setCartItems] = useState([]);

    useEffect(() => {
        setUserId(getUserId());
        setCartItems(
            localStorage["cart_products"]
                ? JSON.parse(localStorage["cart_products"])
                : []
        );
    }, [getUserId]);

    function addProductToCart(product) {
        setCartItems((previousCartItems) => {
            const existingProduct = previousCartItems.find(
                (item) => item._id === product._id
            );
            if (existingProduct) {
                return previousCartItems.map((item) =>
                    item._id === product._id
                        ? { ...item, quantity: item.quantity + 1 }
                        : item
                );
            } else {
                const newState = [
                    ...previousCartItems,
                    { ...product, quantity: 1 },
                ];
                localStorage["cart_products"] = JSON.stringify(newState);
                return newState;
            }
        });
    }

    function removeProductFromCart(id) {
        setCartItems((previousCartItems) => {
            const newState = previousCartItems.filter(
                (item) => item._id !== id
            );
            localStorage["cart_products"] = JSON.stringify(newState);
            return newState;
        });
    }

    function updateProductQuantity(id, newQuantity) {
        setCartItems((previousCartItems) => {
            const newState = previousCartItems.map((item) => {
                if (item._id === id) {
                    return { ...item, quantity: Number(newQuantity) };
                } else {
                    return item;
                }
            });
            localStorage["cart_products"] = JSON.stringify(newState);
            return newState;
        });
    }

    return (
        <>
            <CartContext.Provider
                value={[
                    cartItems,
                    removeProductFromCart,
                    updateProductQuantity,
                    addProductToCart,
                ]}
            >
                <FavouritesContextProvider userId={userId}>
                    <MainContent>
                        <TopBar>
                            <MainMenu />
                            <ShopName />
                            <IconMenu />
                        </TopBar>
                        {children}
                    </MainContent>
                    <Footer />
                </FavouritesContextProvider>
            </CartContext.Provider>
        </>
    );
}
