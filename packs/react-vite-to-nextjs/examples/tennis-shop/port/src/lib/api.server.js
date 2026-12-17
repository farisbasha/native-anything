import "server-only";

// The data the route loaders fetched in the browser, fetched by the page server when the page is requested. API_HOST is read
// at request time; the address the browser uses (NEXT_PUBLIC_API_HOST) is the fallback.
export async function getJson(path) {
    const host = process.env.API_HOST ?? process.env.NEXT_PUBLIC_API_HOST;
    const response = await fetch(`${host}${path}`, { cache: "no-store" });
    return response.json();
}
