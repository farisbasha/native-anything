import styles from "./LoginForm.module.css";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "../../lib/zod.mjs";
import { ErrorMessage } from "../ErrorMessage/ErrorMessage";
import { Button } from "../Button/Button";
import axios from "axios";
import Cookies from "js-cookie";
import { useRouter } from "next/navigation";
import { BACKEND_URL } from "../../constants/api";

export function LoginForm() {
    const router = useRouter();
    const schema = z.object({
        email: z.string().email(),
        password: z.string().min(4),
    });
    const {
        register,
        handleSubmit,
        setError,
        setValue,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(schema),
    });

    const onSubmit = async (data) => {
        try {
            const response = await axios.post(
                `${BACKEND_URL}/user/login`,
                data
            );
            Cookies.set("token", response.data.jwt, { expires: 1 / 24 });

            router.push("/");
        } catch (error) {
            if (error.response) {
                if (error.response.status === 400) {
                    setError("email", { message: error.response.data.message });
                }

                if (error.response.status === 404) {
                    setError("email", { message: error.response.data.message });
                }
            } else {
                setError("root", { message: error.message });
            }
        }
    };

    const handleTestLoginClick = () => {
        setValue("email", "test@example.com");
        setValue("password", "1234");
        handleSubmit(onSubmit)();
    };

    return (
        <form className={styles.container} onSubmit={handleSubmit(onSubmit)}>
            <h2 className={styles.header}>Login</h2>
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
            <Button onClick={handleTestLoginClick}>Use test acount</Button>
            <ErrorMessage error={errors.root} />
        </form>
    );
}
