import styles from "./ProductAddForm.module.css";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "../../lib/zod.mjs";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { Button } from "../Button/Button";
import axios from "axios";
import { useState } from "react";
import Cookies from "js-cookie";
import { BACKEND_URL } from "../../constants/api";

export function ProductAddForm() {
    const [files, setFiles] = useState([]);
    const [conrifmationMessage, setConfirmationMessage] = useState("");
    const schema = z.object({
        name: z.string().min(1),
        price: z.string().min(1),
        promotionPrice: z.string().min(1),
        description: z.string(),
        category: z.enum(["Rackets", "Shoes"]),
        brand: z.string(),
        stockQuantity: z.string().min(1),
    });

    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema),
    });

    const onSubmit = async (data) => {
        const token = Cookies.get("token");
        const formData = new FormData();

        Object.keys(data).map((key) => {
            formData.append(key, data[key]);
        });

        if (files.length > 0) {
            for (let i = 0; i < files.length; i++) {
                formData.append("files", files[i]);
            }
        }

        try {
            for (let pair of formData.entries()) {
                console.log(pair[0] + ", " + pair[1]);
            }

            await axios.post(`${BACKEND_URL}/products`, formData, {
                headers: {
                    "Content-Type": "multipart/form-data",
                    Authorization: token,
                },
            });
            setConfirmationMessage("Product successfully added");
        } catch (error) {
            setError("root", {
                message: "There was an error adding the product",
            });
        }
    };

    return (
        <form className={styles.container} onSubmit={handleSubmit(onSubmit)}>
            <h2 className={styles.header}>Dodaj Produkt</h2>
            <input
                className={styles.input}
                {...register("name")}
                type="text"
                placeholder="Product name"
            />
            <ErrorMessage error={errors.name} />
            <input
                className={styles.input}
                {...register("price")}
                type="number"
                placeholder="Price"
            />
            <ErrorMessage error={errors.price} />
            <input
                className={styles.input}
                {...register("promotionPrice")}
                type="number"
                placeholder="Promotional price"
            />
            <ErrorMessage error={errors.promotionPrice} />
            <select className={styles.select} {...register("category")}>
                <option value="">Select a category</option>
                <option value="Rackets">Rackets</option>
                <option value="Shoes">Shoes</option>
            </select>

            <ErrorMessage error={errors.category} />
            <input
                className={styles.input}
                {...register("brand")}
                type="text"
                placeholder="Brand"
            />
            <ErrorMessage error={errors.brand} />
            <input
                className={styles.input}
                {...register("stockQuantity")}
                type="number"
                placeholder="Quantity in stock"
            />
            <ErrorMessage error={errors.stockQuantity} />
            <input
                {...register("imagesUrl")}
                type="file"
                name="files"
                multiple
                onChange={(e) => {
                    setFiles(e.target.files);
                }}
            />

            <ErrorMessage error={errors.imagesUrl} />
            <textarea
                className={`${styles.input} ${styles.textarea}`}
                {...register("description")}
                type="text"
                placeholder="Description"
            />
            <ErrorMessage error={errors.description} />

            <Button disabled={isSubmitting} type="submit">
                {isSubmitting ? "Loading..." : "Submit"}
            </Button>
            <ErrorMessage error={errors.root} />
            {conrifmationMessage && (
                <p className={styles.confirmationMessage}>
                    {conrifmationMessage}
                </p>
            )}
        </form>
    );
}
