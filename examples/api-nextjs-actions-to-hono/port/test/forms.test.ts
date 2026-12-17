import assert from "node:assert/strict"
import { test } from "node:test"
import { transactionFormSchema } from "../src/forms/transactions"
import { projectFormSchema } from "../src/forms/settings"
import { codeFromName } from "../src/lib/utils"
import { safePathJoin } from "../src/lib/files"

test("date-only issuedAt is UTC midnight", () => {
  const r = transactionFormSchema.safeParse({ issuedAt: "2024-04-09" })
  assert.ok(r.success)
  assert.equal((r.data.issuedAt as Date).toISOString(), "2024-04-09T00:00:00.000Z")
})

test("total is kept in cents; a bad total makes safeParse THROW (the original's actions turn that into 'Failed to ...')", () => {
  const ok = transactionFormSchema.safeParse({ total: "12.5" })
  assert.ok(ok.success)
  assert.equal(ok.data.total, 1250)
  assert.throws(() => transactionFormSchema.safeParse({ total: "abc" }), /Invalid total/)
})

test("a project colour longer than seven characters is rejected, an absent one stays absent", () => {
  assert.equal(projectFormSchema.safeParse({ name: "Travel", color: "#ffcb4700" }).success, false)
  const r = projectFormSchema.parse({ name: "Travel" })
  assert.ok(!("color" in r))
})

test("codes are slugs of at most 16 characters", () => {
  assert.equal(codeFromName("Project One"), "project_one")
  assert.equal(codeFromName("A very long project name indeed").length, 16)
})

test("uploads cannot leave the upload folder", () => {
  assert.throws(() => safePathJoin("/app/upload", "../etc/passwd"), /Path traversal/)
})
