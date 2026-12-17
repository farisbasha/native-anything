import "../styles/theme.css";
import "../styles/globals.css";
import "../styles/module-globals.css";

export const metadata = {
    title: "Vite + React",
    icons: { icon: { url: "/vite.svg", type: "image/svg+xml" } },
};

export const viewport = {
    width: "device-width",
    initialScale: 1,
};

export default function RootLayout({ children }) {
    return (
        <html lang="en">
            <body>
                <div id="root">{children}</div>
            </body>
        </html>
    );
}
