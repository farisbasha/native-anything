// The original's `serverMiddleware: [{ path: '/api/hn', handler: '~/server/api/hn/index.ts' }]` (server.01, server.02).
// Nuxt 2 mounted it with connect: the prefix matches without regard to case and only at a path boundary ('/', '.' or the
// end), and the app sees the rest of the address. Inside, h3 0.2 tried its layers in order with a plain prefix test
// ('/item' also takes '/itemx1'): a middleware that sets Cache-Control, '/item', '/user', then the feeds handler for the rest.
// Every method is answered the same way. The answer is `JSON.stringify(value, null, 2)` with `Content-Type: application/json`.
// Errors: the original's `createApp({ onError: (error) => console.log(error) })` replaced h3's error answer with a log line,
// so a thrown error is never answered; this middleware does the same (server.03). Nuxt 2's compression middleware
// (`render.compressor`) added `Vary: Accept-Encoding` to every answer (headers.01).
import { feedsHandler, itemHandler, userHandler } from '../utils/hn'

const PREFIX = '/api/hn'

// connect's match of a mounted path: the request path with `PREFIX` taken off, or null
function mounted(url) {
  if (url.slice(0, PREFIX.length).toLowerCase() !== PREFIX) return null
  const c = url.length > PREFIX.length && url[PREFIX.length]
  if (c && c !== '/' && c !== '.' && c !== '?') return null
  const rest = url.slice(PREFIX.length)
  return rest[0] === '/' ? rest : `/${rest}`
}

// h3 0.2's layer test and the rest of the address it hands on
function layer(reqUrl, route) {
  if (!reqUrl.startsWith(route)) return null
  return reqUrl.substr(route.length) || '/'
}

export default defineEventHandler(async (event) => {
  const reqUrl = mounted(event.node.req.url || '/')
  if (reqUrl === null) return

  const res = event.node.res
  setResponseHeader(event, 'Vary', 'Accept-Encoding')
  res.setHeader('Cache-Control', 's-maxage=100, stale-while-revalidate')
  let val
  try {
    const item = layer(reqUrl, '/item')
    const user = item === null ? layer(reqUrl, '/user') : null
    val = await (item !== null ? itemHandler(item) : user !== null ? userHandler(user) : feedsHandler(reqUrl))
  } catch (error) {
    console.log(error)
    // never answered, as in the original
    return new Promise(() => {})
  }
  res.setHeader('Content-Type', 'application/json')
  return JSON.stringify(val, null, 2)
})
