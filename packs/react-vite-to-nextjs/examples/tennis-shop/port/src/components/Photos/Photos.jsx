import styles from "./Photos.module.css";
import { useContext, useState } from "react";
import { FavouritesContext } from "../../contexts/FavouritesContext";
import { BACKEND_URL } from "../../constants/api";

export function Photos({ product }) {
    const { addToFavourites, removeFromFavourites, isInFavourites } =
        useContext(FavouritesContext);
    const [currentPhoto, setCurrentPhoto] = useState(
        `${BACKEND_URL}/${product.imagesUrl[0]}`
    );

    const toggleFavouriteProduct = (event, product) => {
        event.preventDefault();
        event.stopPropagation();

        if (isInFavourites(product)) {
            removeFromFavourites(product);
        } else {
            addToFavourites(product);
        }
    };
    return (
        <div className={styles.photoContainer}>
            <div className={styles.thumbnails}>
                {product.imagesUrl.map((photo) => {
                    const photoUrl = `${BACKEND_URL}/${photo}`;
                    return (
                        <img
                            className={
                                currentPhoto === photoUrl ? styles.active : ""
                            }
                            onClick={() => {
                                setCurrentPhoto(photoUrl);
                            }}
                            key={photo}
                            src={photoUrl}
                        />
                    );
                })}
            </div>
            <div className={styles.mainPhotoContainer}>
                <img className={styles.mainPhoto} src={currentPhoto} />
                <button
                    onClick={(event) => toggleFavouriteProduct(event, product)}
                >
                    <div
                        className={`${styles.heart} ${
                            isInFavourites(product) ? styles.heartFull : ""
                        }`}
                    ></div>
                </button>
            </div>
        </div>
    );
}
