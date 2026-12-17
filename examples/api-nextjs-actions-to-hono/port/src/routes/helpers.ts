import type { Context } from "hono"
import type { ServerResponse } from "node:http"
import { RESPONSE_ALREADY_SENT } from "@hono/node-server/utils/response"
import { getSessionCookie } from "better-auth/cookies"
import { runWithRequest, takeSetCookies, dedupeSetCookies, RedirectSignal } from "@/lib/request-context"
import config from "@/lib/config"

/**
 * The original puts proxy.ts in front of its pages, uploads and downloads: no session cookie at all answers 307 to
 * /enter before any code runs. The body is the path, as the original sends it.
 */
export function noCookieRedirect(c: Context): Response | null {
  if (config.selfHosted.isEnabled) return null
  if (getSessionCookie(c.req.raw, { cookiePrefix: "taxhacker" })) return null
  return new Response(config.auth.loginUrl, { status: 307, headers: { location: config.auth.loginUrl } })
}

/**
 * An empty response with no content type, as Next.js sends a redirect. The Node adapter adds Content-Type text/plain to a
 * response whose body is null or empty, and to every response that has Set-Cookie headers. So an empty response is
 * written on the Node response directly.
 */
export function emptyResponse(c: Context, status: number, headers: Record<string, string>, cookies: string[] = []): Response {
  const out = (c.env as { outgoing?: ServerResponse } | undefined)?.outgoing
  if (!out) return new Response(new ReadableStream({ start: (s) => s.close() }), { status, headers })
  const list = dedupeSetCookies(cookies)
  out.writeHead(status, list.length ? { ...headers, "set-cookie": list } : headers)
  out.end()
  return RESPONSE_ALREADY_SENT
}

/** Adds the Set-Cookie lines better-auth produced while the session was read, one per cookie name. */
export function withCookies(res: Response, cookies: string[]): Response {
  for (const c of dedupeSetCookies(cookies)) res.headers.append("set-cookie", c)
  return res
}

/** An uncaught error in a server action: Next.js answers 500 and a Flight error row that carries only a digest, no data. */
const failed = (c: Context) => c.json(null, 500)

/**
 * A server action behind an explicit route. The action runs with the request's headers available to
 * getCurrentUser(). Its return value is the response body, status 200, unchanged ({ success, error, data }).
 * redirect() inside an action: the original answers 200 and the header x-action-redirect.
 */
export function actionRoute(run: (c: Context) => Promise<unknown>) {
  return async (c: Context) => {
    const early = noCookieRedirect(c)
    if (early) return early
    try {
      const { result, cookies } = await runWithRequest(c.req.raw.headers, async () => {
        const result = await run(c)
        return { result, cookies: takeSetCookies() }
      })
      return withCookies(c.json(result ?? null), cookies)
    } catch (e) {
      if (e instanceof RedirectSignal) {
        return withCookies(
          new Response("null", { status: 200, headers: { "x-action-redirect": `${e.url};push`, "content-type": "application/json" } }),
          e.cookies,
        )
      }
      console.error(e)
      return failed(c)
    }
  }
}

/** A plain GET route of the original (export, download, preview): redirect() answers 307 with a location. */
export function getRoute(run: (c: Context) => Promise<Response>) {
  return async (c: Context) => {
    const early = noCookieRedirect(c)
    if (early) return early
    try {
      return await runWithRequest(c.req.raw.headers, async () => {
        const res = await run(c)
        return withCookies(res, takeSetCookies())
      })
    } catch (e) {
      if (e instanceof RedirectSignal) return emptyResponse(c, 307, { location: e.url }, e.cookies)
      console.error(e)
      return new Response("Internal Server Error", { status: 500 })
    }
  }
}

/**
 * The form of an action call. A Next.js action gets FormData; the port takes multipart or urlencoded fields, or a
 * JSON object whose values are strings (the same strings a form sends: the schemas expect text, "12.5" not 12.5).
 */
export async function formOf(c: Context, extra: Record<string, string> = {}): Promise<FormData> {
  const type = c.req.header("content-type") ?? ""
  let fd: FormData
  if (type.includes("application/json")) {
    fd = new FormData()
    const o = await c.req.json().catch(() => ({}))
    for (const [k, v] of Object.entries(o && typeof o === "object" ? o : {})) fd.append(k, typeof v === "string" ? v : String(v))
  } else {
    fd = await c.req.formData().catch(() => new FormData())
  }
  for (const [k, v] of Object.entries(extra)) fd.set(k, v)
  return fd
}

/** A path parameter (always present on a route that declares it). */
export const param = (c: Context, name: string): string => c.req.param(name) ?? ""
