import { useState } from "react";
import styles from "./MainMenu.module.css";
import { NavLink } from "../NavLink/NavLink";
export function MainMenu() {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <nav className={`${styles.nav}${isOpen ? styles.overlayOpen : ""}`}>
            <button
                className={styles.burgerButton}
                onClick={() => setIsOpen(!isOpen)}
            >
                <div
                    className={`${styles.burgerIcon} ${
                        isOpen ? styles.burgerIconOpen : ""
                    }`}
                ></div>
                <div
                    className={`${styles.burgerIcon} ${
                        isOpen ? styles.burgerIconOpen : ""
                    }`}
                ></div>
                <div
                    className={`${styles.burgerIcon} ${
                        isOpen ? styles.burgerIconOpen : ""
                    }`}
                ></div>
            </button>
            <ul className={`${styles.menu} ${isOpen ? styles.open : ""}`}>
                <li>
                    <NavLink href={"/"}>Home</NavLink>
                </li>
                <li>
                    <NavLink href={"/products/category/rakiety"}>
                        TENNIS RACKETS
                    </NavLink>
                </li>
                <li>
                    <NavLink href={"/products/category/obuwie"}>SHOES</NavLink>
                </li>
            </ul>
        </nav>
    );
}
