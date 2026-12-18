// server/api/swr.ts of the original, the second `serverMiddleware` entry: every request that the /api/hn app did not answer
// (the pages) gets this Cache-Control (server.04).
export default defineEventHandler((event) => {
  event.node.res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate')
})
