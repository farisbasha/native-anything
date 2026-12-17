import styles from "./ProductListEdit.module.css";
import Link from "next/link";
import { Button } from "../Button/Button";
import Cookies from "js-cookie";
import { useState } from "react";
import { BACKEND_URL } from "../../constants/api";

export function ProductListEdit({ initialProducts }) {
    const [products, setProducts] = useState(initialProducts);
    const deleteProduct = async (id) => {
        try {
            const token = Cookies.get("token");
            const response = await fetch(`${BACKEND_URL}/products/${id}`, {
                method: "DELETE",
                headers: {
                    Authorization: token,
                },
            });

            if (response.ok) {
                setProducts(products.filter((product) => product._id !== id));
            } else {
                console.error("Error:", response.statusText);
            }
        } catch (error) {
            console.error("Error:", error);
        }
    };

    return (
        <>
            <h2 className={styles.productHeader}>Lista wszystkich produktów</h2>
            <table className={styles.productsTable}>
                <thead className={styles.thead}>
                    <tr>
                        <th className={styles.th}>Number</th>
                        <th className={styles.th}>Photo</th>
                        <th className={styles.th}>Name</th>
                        <th className={styles.th}>Brand</th>
                        <th className={styles.th}>Quantity in stock</th>
                        <th className={styles.th}>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {products.map((product, index) => (
                        <tr key={product._id} className={styles.tableTd}>
                            <td className={styles.td}>{index + 1}</td>
                            <td className={styles.td}>
                                <Link href={`/product-details/${product._id}`}>
                                    <img
                                        src={`${BACKEND_URL}/${product.imagesUrl[0].replace(
                                            /\\/g,
                                            "/"
                                        )}`}
                                        alt={product.name}
                                        className={styles.thumbnail}
                                    />
                                </Link>
                            </td>

                            <td className={styles.td}>{product.name}</td>
                            <td className={styles.td}>{product.brand}</td>
                            <td
                                className={`${styles.td} ${styles.stockQuantity}`}
                            >
                                {product.stockQuantity}
                            </td>
                            <td className={`${styles.td} ${styles.actionBody}`}>
                                <div className={styles.buttonGroup}>
                                    <Button className={styles.editButton}>
                                        <Link
                                            className={styles.btnEdit}
                                            href={`/edit-product/${product._id}`}
                                        >
                                            Edit
                                        </Link>
                                    </Button>
                                    <Button
                                        className={styles.deleteButton}
                                        color="#c60c0c"
                                        onClick={() => {
                                            deleteProduct(product._id);
                                        }}
                                    >
                                        Delete
                                    </Button>
                                </div>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    );
}
