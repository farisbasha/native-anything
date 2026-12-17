import styles from "./FavouriteProduct.module.css";
import REMOVE_ICON from "../../assets/remove.svg";
import BAG_ICON from "../../assets/bag.svg";
import { BACKEND_URL } from "../../constants/api";

export function FavouriteProduct({ product, onRemove }) {
    return (
        <div className={styles.favouriteProduct}>
            <img
                src={`${BACKEND_URL}/${product.imagesUrl[0]}`}
                alt="tennis racket"
            />
            <div className={styles.favouriteProductInfo}>
                <div className={styles.topRow}>
                    <h3>
                        {product.brand} {product.name}
                    </h3>
                </div>
                <p className={styles.priceRow}>
                    <span>Cena: </span>
                    {product.price}zł
                </p>
                <div className={styles.buttonRow}>
                    <button onClick={() => onRemove(product)}>
                        <img src={REMOVE_ICON.src} />
                        Delete
                    </button>
                    <button>
                        <img src={BAG_ICON.src} />
                        Add to cart
                    </button>
                </div>
            </div>
        </div>
    );
}
