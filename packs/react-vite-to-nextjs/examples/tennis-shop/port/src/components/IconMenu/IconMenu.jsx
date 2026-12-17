import { useState, useContext, useEffect, useRef } from "react";
import styles from "./IconMenu.module.css";
import Link from "next/link";
import BAG_ICON from "../../assets/bag.svg";
import HEART from "../../assets/heart.svg";
import USER from "../../assets/user.svg";
import { CartContext } from "../../contexts/CartContext";
import Cookies from "js-cookie";
import { Button } from "../Button/Button";
import { PrivateRoute } from "../PrivateRoute/PrivateRoute";

export function IconMenu() {
    const [cartItems] = useContext(CartContext);
    const [isOpen, setIsOpen] = useState(false);
    const [isLoggedIn, setIsLoggedIn] = useState(false);

    const node = useRef();

    useEffect(() => {
        const handleClickOutside = (e) => {
            if (node.current && !node.current.contains(e.target)) {
                setIsOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, []);

    useEffect(() => {
        const token = Cookies.get("token");

        if (token) {
            setIsLoggedIn(true);
        } else {
            setIsLoggedIn(false);
        }
    }, [isOpen]);

    function handleLogoutClick() {
        Cookies.remove("token");
        setIsOpen(false);
    }

    return (
        <div>
            <ul className={styles.iconMenu}>
                <li className={styles.accordionContainer}>
                    <button
                        className={styles.accordionIcon}
                        onClick={() => setIsOpen(!isOpen)}
                    >
                        <img className={styles.user} src={USER.src} alt="" />
                    </button>
                    {isOpen && (
                        <ul ref={node} className={styles.accordion}>
                            <li className={styles.accordionItem}>
                                <Button>
                                    {isLoggedIn ? (
                                        <Link
                                            className={styles.btnLogin}
                                            href="/"
                                            onClick={handleLogoutClick}
                                        >
                                            Logout
                                        </Link>
                                    ) : (
                                        <Link
                                            className={styles.btnLogin}
                                            href="/login"
                                        >
                                            Sign in
                                        </Link>
                                    )}
                                </Button>
                            </li>
                            <li className={styles.accordionItemSignup}>
                                {isLoggedIn ? (
                                    <></>
                                ) : (
                                    <Link
                                        className={styles.registration}
                                        href="/registration"
                                    >
                                        or{" "}
                                        <span
                                            className={styles.registrationSpan}
                                        >
                                            signup
                                        </span>
                                    </Link>
                                )}
                            </li>
                            <PrivateRoute>
                                <>
                                    <li className={styles.addProduct}>
                                        <Link href="/add-product">
                                            Add product
                                        </Link>
                                    </li>
                                    <li className={styles.addProduct}>
                                        <Link href="/products">
                                            List of products
                                        </Link>
                                    </li>
                                </>
                            </PrivateRoute>
                        </ul>
                    )}
                </li>
                <li>
                    <Link href="/favourites">
                        <img src={HEART.src} alt="" />
                    </Link>
                </li>
                <li>
                    <Link href="/cart">
                        <img src={BAG_ICON.src} alt="" />
                        <div className={styles.numberOfProducts}>
                            {cartItems.length}
                        </div>
                    </Link>
                </li>
            </ul>
        </div>
    );
}
