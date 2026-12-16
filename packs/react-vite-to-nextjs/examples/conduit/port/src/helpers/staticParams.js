import { API_HOST } from "./api";

const exportSite = process.env.NEXT_OUTPUT === "export";

// `generateStaticParams` runs at build time, on the server, so it reads the API with fetch. A static export can only contain the
// pages it lists (an unreachable API must fail the build, not ship an empty site); `next start` renders the rest on demand.
async function listArticles() {
  try {
    const res = await fetch(`${API_HOST}/api/articles?limit=100`);
    if (!res.ok) throw new Error(`articles: ${res.status}`);
    return (await res.json()).articles;
  } catch (error) {
    if (exportSite) throw error;
    return [];
  }
}

export async function articleParams() {
  return (await listArticles()).map(({ slug }) => ({ slug }));
}

export async function profileParams() {
  const names = new Set((await listArticles()).map(({ author }) => author.username));

  return [...names].map((username) => ({ username }));
}
