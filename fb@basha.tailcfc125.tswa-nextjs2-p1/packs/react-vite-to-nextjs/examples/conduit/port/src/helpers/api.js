import axios from "axios";

// The Vite app asked for `api/...` (relative) and its dev server proxied `/api` to the backend. A Next.js static export has no
// proxy and the page URL is `/article/x`, not `/`, so the API host is baked in at build time (NEXT_PUBLIC_*), the way the
// original would have used VITE_*. Empty = same origin.
export const API_HOST = (process.env.NEXT_PUBLIC_API_HOST ?? "").replace(/\/$/, "");

axios.defaults.baseURL = `${API_HOST}/`;
