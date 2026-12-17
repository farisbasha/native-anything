import styles from "./ProductEditForm.module.css";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "../../lib/zod.mjs";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { Button } from "../Button/Button";
import axios from "axios";
import { useEffect, useState } from "react";
import Cookies from "js-cookie";
import { BACKEND_URL } from "../../constants/api";

export function ProductEditForm({ productId }) {
    const [file, setFile] = useState(null);
    const schema = z.object({
        name: z.string().min(1),
        price: z.number().min(1),
        description: z.string(),
        category: z.string().min(1),
        brand: z.string(),
        stockQuantity: z.number().min(1),
    });

    const {
        register,
        handleSubmit,
        setError,
        setValue,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema),
        defaultValues: {
            name: "",
            price: 0,
            description: "",
            category: "",
            brand: "",
            stockQuantity: 0,
            imagesUrl: [],
        },
    });

    useEffect(() => {
        axios.get(`${BACKEND_URL}/products/${productId}`).then((response) => {
            const product = response.data;

            for (const [key, value] of Object.entries(product)) {
                setValue(key, value);
            }
        });
    }, [productId, setValue]);

    const onSubmit = async (data) => {
        try {
            const token = Cookies.get("token");

            const formData = new FormData();

            Object.keys(data).forEach((key) => {
                formData.append(key, data[key]);
            });

            if (file) {
                formData.append("file", file);
            }

            await axios.put(`${BACKEND_URL}/products/${productId}`, formData, {
                headers: {
                    "Content-Type": "multipart/form-data",
                    Authorization: token,
                },
            });

            console.log("Product successfully updated");
        } catch (error) {
            setError("root", {
                message: "There was an error updating the product",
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
                {...register("category")}
                type="text"
                placeholder="Category"
            />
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
                onChange={(e) => {
                    setFile(e.target.files[0]);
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
        </form>
    );
}
