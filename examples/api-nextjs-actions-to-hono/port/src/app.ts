import { Hono } from "hono"
import { getConnInfo } from "@hono/node-server/conninfo"
import { auth } from "@/lib/auth"
import { api } from "@/routes/api"
import { exportTransactions } from "@/routes/export"
import { downloadFile } from "@/routes/download"
import { staticFile } from "@/routes/static-file"
import { previewFile } from "@/routes/preview"
import { getRoute, param } from "@/routes/helpers"
import { dedupeSetCookies } from "@/lib/request-context"

/** better-auth may write a cookie name twice (sign-out); the original's response, through Next.js, carries one per name. */
function dedupeCookies(res: Response): Response {
  const cookies = res.headers.getSetCookie()
  if (cookies.length < 2) return res
  const out = new Headers(res.headers)
  out.delete("set-cookie")
  for (const c of dedupeSetCookies(cookies)) out.append("set-cookie", c)
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: out })
}

export function createApp() {
  const app = new Hono()

  // better-auth, mounted as the original mounts it (app/api/auth/[...all]/route.ts: toNextJsHandler(auth) = auth.handler(request)).
  // Next.js puts the client address in x-forwarded-for; better-auth uses it for its rate limit and for the session's
  // ipAddress, so the port adds it from the socket.
  app.on(["GET", "POST"], "/api/auth/*", async (c) => {
    const headers = new Headers(c.req.raw.headers)
    if (!headers.has("x-forwarded-for")) {
      const addr = getConnInfo(c).remote.address
      if (addr) headers.set("x-forwarded-for", addr)
    }
    return dedupeCookies(await auth.handler(new Request(c.req.raw, { headers })))
  })

  app.route("/", api)

  app.get("/export/transactions", getRoute((c) => exportTransactions(c.req.raw)))
  app.get("/files/download/:fileId", getRoute((c) => downloadFile(param(c, "fileId"))))
  app.get("/files/static/:filename", getRoute((c) => staticFile(param(c, "filename"))))
  app.get("/files/preview/:fileId", getRoute((c) => previewFile(c.req.raw, param(c, "fileId"))))

  return app
}
