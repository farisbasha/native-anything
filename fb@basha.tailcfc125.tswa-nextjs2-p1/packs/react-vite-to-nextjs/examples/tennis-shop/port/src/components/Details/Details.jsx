import styles from "./Details.module.css";

import CAR_ICON from "../../assets/car.svg";
import RETURN_ICON from "../../assets/return.svg";
import { useContext } from "react";
import { CartContext } from "../../contexts/CartContext";
import { Button } from "../Button/Button";
import Link from "next/link";

export function Details({ product }) {
    const [, addProductToCart] = useContext(CartContext);

    return (
        <div className={styles.details}>
            <h2>{product.brand}</h2>
            <p className={styles.productName}>{product.name}</p>
            <p className={styles.price}>€ {product.price}</p>
            <p>{product.description}</p>

            <Button
                onClick={() => {
                    addProductToCart(product);
                }}
            >
                Add to cart
            </Button>
            <Button>
                <Link
                    className={styles.btnEdit}
                    href={`/edit-product/${product._id}`}
                >
                    Edit
                </Link>
            </Button>
            <ul className={styles.extraInfo}>
                <li>
                    <img src={CAR_ICON.src} />
                    Shipping within 24 hours
                </li>
                <li>
                    <img src={RETURN_ICON.src} />
                    Return up to 30 days!
                </li>
            </ul>
        </div>
    );
}
