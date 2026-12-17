import { Hono } from "hono"
import { getConnInfo } from "@hono/node-server/conninfo"
import { auth } from "@/lib/auth"
import { api } from "@/routes/api"
import { exportTransactions } from "@/routes/export"
import { downloadFile } from "@/routes/download"
import { staticFile } from "@/routes/static-file"
import { previewFile } from "@/routes/preview"
import { getRoute, param } from "@/routes/helpers"

export function createApp() {
  const app = new Hono()

  // better-auth, mounted as the original mounts it (app/api/auth/[...all]/route.ts: toNextJsHandler(auth) = auth.handler(request)).
  // Next.js puts the client address in x-forwarded-for; better-auth uses it for its rate limit and for the session's
  // ipAddress, so the port adds it from the socket.
  app.on(["GET", "POST"], "/api/auth/*", (c) => {
    const headers = new Headers(c.req.raw.headers)
    if (!headers.has("x-forwarded-for")) {
      const addr = getConnInfo(c).remote.address
      if (addr) headers.set("x-forwarded-for", addr)
    }
    return auth.handler(new Request(c.req.raw, { headers }))
  })

  app.route("/", api)

  app.get("/export/transactions", getRoute((c) => exportTransactions(c.req.raw)))
  app.get("/files/download/:fileId", getRoute((c) => downloadFile(param(c, "fileId"))))
  app.get("/files/static/:filename", getRoute((c) => staticFile(param(c, "filename"))))
  app.get("/files/preview/:fileId", getRoute((c) => previewFile(c.req.raw, param(c, "fileId"))))

  return app
}
