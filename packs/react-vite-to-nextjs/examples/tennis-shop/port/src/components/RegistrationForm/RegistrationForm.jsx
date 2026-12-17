import styles from "./RegistrationForm.module.css";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "../../lib/zod.mjs";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { Button } from "../Button/Button";
import axios from "axios";
import { BACKEND_URL } from "../../constants/api";

export function RegistrationForm() {
    const schema = z.object({
        name: z.string().min(1),
        address: z.object({
            street: z.string().min(2),
            zipCode: z.string().min(5),
            city: z.string().min(2),
        }),
        email: z.string().email(),
        password: z.string().min(4),
        role: z.enum(["admin", "customer"]),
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
        try {
            const response = await axios.post(`${BACKEND_URL}/user`, data);

            console.log(response);
            console.log("registration successfully completed");
        } catch (error) {
            setError("root", {
                message: "This email is already taken",
            });
        }
    };

    return (
        <form className={styles.container} onSubmit={handleSubmit(onSubmit)}>
            <h2 className={styles.header}>Registration</h2>
            <input
                className={styles.input}
                {...register("name")}
                type="text"
                placeholder="Name"
            />
            <ErrorMessage error={errors.name} />
            <input
                className={styles.input}
                {...register("address.street")}
                type="street"
                placeholder="Street"
            />
            <ErrorMessage error={errors.address?.street} />
            <input
                className={styles.input}
                {...register("address.zipCode")}
                type="text"
                placeholder="Zip code"
            />
            <ErrorMessage error={errors.address?.zipCode} />
            <input
                className={styles.input}
                {...register("address.city")}
                type="text"
                placeholder="City"
            />
            <ErrorMessage error={errors.address?.city} />
            <select className={styles.input} {...register("role")}>
                <option value="admin">Admin</option>
                <option value="customer">Customer</option>
            </select>

            <ErrorMessage error={errors.role} />
            <input
                className={styles.input}
                {...register("email")}
                type="text"
                placeholder="Email"
            />
            <ErrorMessage error={errors.email} />
            <input
                className={styles.input}
                {...register("password")}
                type="password"
                placeholder="Password"
            />
            <ErrorMessage error={errors.password} />

            <Button disabled={isSubmitting} type="submit">
                {isSubmitting ? "Loading..." : "Submit"}
            </Button>
            <ErrorMessage error={errors.root} />
        </form>
    );
}
