"use client";

import { FlexContainer } from "../../components/FlexContainer/FlexContainer";
import { FavouritesList } from "../../components/FavouritesList/FavouritesList";
import { FavouritesContext } from "../../contexts/FavouritesContext";
import { useContext } from "react";

export function Favourites() {
    const { favourites, removeFromFavourites } = useContext(FavouritesContext);

    return (
        <FlexContainer>
            <FavouritesList
                products={favourites}
                onRemove={removeFromFavourites}
            />
        </FlexContainer>
    );
}
