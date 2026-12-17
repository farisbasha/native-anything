import styles from "./FavouritesList.module.css";

import { CenteredContent } from "../CenteredContent/CenteredContent";
import { FavouriteProduct } from "../FavouriteProduct/FavouriteProduct";

export function FavouritesList({ products, onRemove }) {
    return (
        <CenteredContent>
            <div className={styles.favouritesList}>
                <h2>Favourites</h2>
                <div>
                    {products.map((product, index) => {
                        return (
                            <FavouriteProduct
                                key={index}
                                product={product}
                                onRemove={onRemove}
                            />
                        );
                    })}
                </div>
            </div>
        </CenteredContent>
    );
}
