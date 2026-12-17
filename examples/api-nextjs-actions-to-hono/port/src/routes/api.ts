import { Hono } from "hono"
import { uploadFilesAction } from "@/actions/files"
import {
  bulkDeleteTransactionsAction,
  createTransactionAction,
  deleteTransactionAction,
  deleteTransactionFileAction,
  saveTransactionAction,
  updateFieldVisibilityAction,
  uploadTransactionFilesAction,
} from "@/actions/transactions"
import {
  addCategoryAction,
  addCurrencyAction,
  addFieldAction,
  addProjectAction,
  deleteCategoryAction,
  deleteCurrencyAction,
  deleteFieldAction,
  deleteProjectAction,
  editCategoryAction,
  editCurrencyAction,
  editFieldAction,
  editProjectAction,
  saveProfileAction,
  saveSettingsAction,
} from "@/actions/settings"
import { actionRoute, formOf, param } from "./helpers"

/**
 * One explicit HTTP route per server action (the mapping table is in the proof README).
 *   action -> route
 */
export const api = new Hono()

// files
api.post("/api/files/upload", actionRoute(async (c) => uploadFilesAction(await formOf(c))))

// transactions
api.post("/api/transactions", actionRoute(async (c) => createTransactionAction(null, await formOf(c))))
api.put("/api/transactions/:id", actionRoute(async (c) => saveTransactionAction(null, await formOf(c, { transactionId: param(c, "id") }))))
api.delete("/api/transactions/:id", actionRoute(async (c) => deleteTransactionAction(null, param(c, "id"))))
api.post(
  "/api/transactions/bulk-delete",
  actionRoute(async (c) => {
    const body = await c.req.json().catch(() => ({}))
    return bulkDeleteTransactionsAction(body?.ids)
  })
)
api.post("/api/transactions/:id/files", actionRoute(async (c) => uploadTransactionFilesAction(await formOf(c, { transactionId: param(c, "id") }))))
api.delete("/api/transactions/:id/files/:fileId", actionRoute(async (c) => deleteTransactionFileAction(param(c, "id"), param(c, "fileId"))))

// profile and settings
api.put("/api/profile", actionRoute(async (c) => saveProfileAction(null, await formOf(c))))
api.put("/api/settings", actionRoute(async (c) => saveSettingsAction(null, await formOf(c))))

// projects, currencies, categories, fields: JSON body, the code of the item in the path
const json = async (c: Parameters<Parameters<typeof actionRoute>[0]>[0]) => c.req.json().catch(() => ({}))
api.post("/api/projects", actionRoute(async (c) => addProjectAction(await json(c))))
api.put("/api/projects/:code", actionRoute(async (c) => editProjectAction(param(c, "code"), await json(c))))
api.delete("/api/projects/:code", actionRoute(async (c) => deleteProjectAction(param(c, "code"))))
api.post("/api/currencies", actionRoute(async (c) => addCurrencyAction(await json(c))))
api.put("/api/currencies/:code", actionRoute(async (c) => editCurrencyAction(param(c, "code"), await json(c))))
api.delete("/api/currencies/:code", actionRoute(async (c) => deleteCurrencyAction(param(c, "code"))))
api.post("/api/categories", actionRoute(async (c) => addCategoryAction(await json(c))))
api.put("/api/categories/:code", actionRoute(async (c) => editCategoryAction(param(c, "code"), await json(c))))
api.delete("/api/categories/:code", actionRoute(async (c) => deleteCategoryAction(param(c, "code"))))
api.post("/api/fields", actionRoute(async (c) => addFieldAction(await json(c))))
api.put("/api/fields/:code", actionRoute(async (c) => editFieldAction(param(c, "code"), await json(c))))
api.delete("/api/fields/:code", actionRoute(async (c) => deleteFieldAction(param(c, "code"))))
api.put(
  "/api/fields/:code/visibility",
  actionRoute(async (c) => {
    const body = await json(c)
    return updateFieldVisibilityAction(param(c, "code"), body?.isVisible)
  })
)
