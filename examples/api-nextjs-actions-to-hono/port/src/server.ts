import { serve } from "@hono/node-server"
import { createApp } from "./app"

const port = Number(process.env.PORT ?? 7331)
for (const name of ["DATABASE_URL", "BETTER_AUTH_SECRET"]) {
  if (!process.env[name]) throw new Error(`${name} is required (same variables as the TaxHacker app)`)
}
serve({ fetch: createApp().fetch, port, hostname: "0.0.0.0" }, () => console.log(`listening on ${port}`))
