import styles from "./Product.module.css";
import Link from "next/link";
import { FavouritesContext } from "../../contexts/FavouritesContext";
import { useContext } from "react";
import { BACKEND_URL } from "../../constants/api";
export function Product({ product }) {
    const { addToFavourites, removeFromFavourites, isInFavourites } =
        useContext(FavouritesContext);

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
        <div className={styles.productContainer}>
            <Link
                href={`/product-details/${product._id}`}
                className={styles.product}
            >
                <img
                    className={styles.productImage}
                    src={`${BACKEND_URL}/${product.imagesUrl[0]}`}
                    alt="tennis racket"
                />
            </Link>
            <div className={styles.productInfo}>
                <div className={styles.productName}>
                    <p className={styles.category}>{product.category}</p>
                    <h3 className={styles.name}>{product.name}</h3>
                </div>
                <div className={styles.productPriceInfo}>
                    <p className={styles.price}>€ {product.price}</p>
                    <p className={styles.promotionPrice}>
                        <strong>€ {product.promotionPrice} </strong>
                    </p>
                    <p className={styles.saving}>
                        Save <strong>{product.saving}%</strong>
                    </p>
                </div>
                <button
                    className={styles.favouriteButton}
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
