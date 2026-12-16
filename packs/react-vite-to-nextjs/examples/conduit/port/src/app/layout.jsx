import AuthProvider from "@/context/AuthContext";
import LegacyHashRedirect from "@/components/LegacyHashRedirect";
import "../styles.css";
import "../index.css";

export const metadata = {
  title: "Conduit",
  description: "Web site created using create-react-app",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#000000",
};

// The original was a HashRouter app: its addresses are `/#/article/x`. Links and bookmarks made with them open the same page
// here, before React starts, so there is no flash of the home page.
const legacyHash = `if (location.hash.indexOf("#/") === 0) location.replace(location.hash.slice(1));`;

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: legacyHash }} />
        {/* Ionicons and the fonts the Bootstrap theme relies on: kept as the original's <link> tags (next/font would change the font files) */}
        <link
          href="//code.ionicframework.com/ionicons/2.0.1/css/ionicons.min.css"
          rel="stylesheet"
          type="text/css"
        />
        <link
          href="//fonts.googleapis.com/css?family=Titillium+Web:700|Source+Serif+Pro:400,700|Merriweather+Sans:400,700|Source+Sans+Pro:400,300,600,700,300italic,400italic,600italic,700italic"
          rel="stylesheet"
          type="text/css"
        />
      </head>
      <body>
        <div id="root">
          <AuthProvider>
            <LegacyHashRedirect />
            {children}
          </AuthProvider>
        </div>
      </body>
    </html>
  );
}
