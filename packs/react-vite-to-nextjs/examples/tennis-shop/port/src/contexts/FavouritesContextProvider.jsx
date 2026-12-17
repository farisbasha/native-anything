"use client";

import { useEffect, useState } from "react";
import { FavouritesContext } from "./FavouritesContext";

export const FavouritesContextProvider = ({ children, userId }) => {
    const [favourites, setFavourites] = useState([]);

    function isInFavourites(product) {
        return favourites.some((f) => f._id === product._id);
    }

    useEffect(() => {
        if (!userId) return;
        try {
            const storedFavourites =
                JSON.parse(localStorage.getItem(`favourites-${userId}`)) || [];
            setFavourites(storedFavourites);
        } catch (error) {
            console.error(
                "Failed to parse favourites from localStorage",
                error
            );
        }
    }, [userId]);

    function addToFavourites(product) {
        setFavourites((prevFavourites) => {
            const updatedFavourites = [...prevFavourites, product];

            localStorage.setItem(
                `favourites-${userId}`,
                JSON.stringify(updatedFavourites)
            );

            return updatedFavourites;
        });
    }

    function removeFromFavourites(product) {
        setFavourites((prevFavourites) => {
            console.log("Previous favourites:", prevFavourites);
            const updatedFavourites = prevFavourites.filter((fav) => {
                return fav._id !== product._id;
            });
            localStorage.setItem(
                `favourites-${userId}`,
                JSON.stringify(updatedFavourites)
            );
            return updatedFavourites;
        });
    }

    return (
        <FavouritesContext.Provider
            value={{
                userId,
                favourites,
                isInFavourites,
                addToFavourites,
                removeFromFavourites,
            }}
        >
            {children}
        </FavouritesContext.Provider>
    );
};
