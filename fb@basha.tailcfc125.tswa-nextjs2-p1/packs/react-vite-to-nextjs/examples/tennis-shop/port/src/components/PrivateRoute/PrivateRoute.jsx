import { useRouter } from "next/navigation";
import Cookies from "js-cookie";
import { jwtDecode } from "jwt-decode";
import { useEffect } from "react";

export const PrivateRoute = ({ children }) => {
    const router = useRouter();
    const token = Cookies.get("token");

    useEffect(() => {
        if (!token) {
            router.push("/login");
        } else {
            try {
                const decodedToken = jwtDecode(token);
                const userRole = decodedToken.role;

                if (userRole === "customer") {
                    router.push("/");
                }
            } catch (error) {
                console.error("Error:", error);
                alert("Nieprawidłowy token. Zaloguj się ponownie.");
                router.push("/login");
            }
        }
    }, [token, router]);

    return !token || (token && jwtDecode(token)?.role === "customer") ? (
        <></>
    ) : (
        children
    );
};
