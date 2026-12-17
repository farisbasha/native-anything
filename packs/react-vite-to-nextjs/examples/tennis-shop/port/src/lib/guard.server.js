import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { jwtDecode } from "jwt-decode";

// PrivateRoute of the original, on the server: the session is the `token` cookie that the sign-in form sets, so the page
// server can read it. No token: the sign-in page; a customer: the home page; an admin: the page.
export async function requireAdmin() {
    const token = (await cookies()).get("token")?.value;
    if (!token) redirect("/login");
    let role;
    try {
        role = jwtDecode(token).role;
    } catch {
        redirect("/login");
    }
    if (role === "customer") redirect("/");
}
