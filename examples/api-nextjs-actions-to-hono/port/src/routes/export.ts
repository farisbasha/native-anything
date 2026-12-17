// Copied from vas3k/TaxHacker at 97f8a59af4361b8e772752204617098e17f299e2 (MIT, see ../LICENSE-original and NOTICE.md).
// Changes: a plain handler function (NextResponse -> Response); the ZIP export with attachments is not ported (answers 501); the CSV logic is the original's.
import { getCurrentUser } from "@/lib/auth"
import {
  fileExists,
  fullPathForFile,
  getTransactionExportFileName,
  getTransactionExportFilePath,
  getTransactionExportRelativeFolder,
} from "@/lib/files"
import { EXPORT_AND_IMPORT_FIELD_MAP, ExportFields, ExportFilters } from "@/models/export_and_import"
import { getFields } from "@/models/fields"
import { getFilesByTransactionId } from "@/models/files"
import { getTransactions } from "@/models/transactions"
import { format } from "@fast-csv/format"
import { Readable } from "stream"

const TRANSACTIONS_CHUNK_SIZE = 300
const EXPORT_FILE_PATH_SEPARATOR = ";"

export async function exportTransactions(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const filters = Object.fromEntries(url.searchParams.entries()) as ExportFilters
  const fields = (url.searchParams.get("fields")?.split(",") ?? []) as ExportFields
  const includeAttachments = url.searchParams.get("includeAttachments") === "true"

  const user = await getCurrentUser()
  const { transactions } = await getTransactions(user.id, filters)
  const existingFields = await getFields(user.id)

  try {
    const fieldKeys = fields.filter((field) => existingFields.some((f) => f.code === field))
    const includeFilePaths = includeAttachments && fieldKeys.includes("files")

    // Create a transform stream for CSV generation
    const csvStream = format({ headers: fieldKeys, writeBOM: true, writeHeaders: false })

    // Custom CSV headers
    const headers = fieldKeys.map((field) => existingFields.find((f) => f.code === field)?.name ?? "UNKNOWN")
    csvStream.write(headers)

    // Process transactions in chunks to avoid memory issues
    for (let i = 0; i < transactions.length; i += TRANSACTIONS_CHUNK_SIZE) {
      const chunk = transactions.slice(i, i + TRANSACTIONS_CHUNK_SIZE)
      console.log(
        `Processing transactions ${i + 1}-${Math.min(i + TRANSACTIONS_CHUNK_SIZE, transactions.length)} of ${transactions.length}`
      )

      for (const transaction of chunk) {
        const row: Record<string, unknown> = {}
        const transactionFiles = includeFilePaths ? await getFilesByTransactionId(transaction.id, user.id) : []

        for (const field of existingFields) {
          if (field.code === "files") {
            if (includeFilePaths) {
              const paths: string[] = []
              for (const file of transactionFiles) {
                const fullFilePath = fullPathForFile(user, file)
                if (await fileExists(fullFilePath)) {
                  paths.push(getTransactionExportFilePath(transaction, file, transactionFiles.length))
                }
              }
              row.files = paths.join(EXPORT_FILE_PATH_SEPARATOR)
            } else {
              row.files = ""
            }
            continue
          }

          let value
          if (field.isExtra) {
            value = transaction.extra?.[field.code as keyof typeof transaction.extra] ?? ""
          } else {
            value = transaction[field.code as keyof typeof transaction] ?? ""
          }

          const exportFieldSettings = EXPORT_AND_IMPORT_FIELD_MAP[field.code]
          if (exportFieldSettings && exportFieldSettings.export) {
            row[field.code] = await exportFieldSettings.export(user.id, value)
          } else {
            row[field.code] = value
          }
        }
        csvStream.write(row)
      }
    }
    csvStream.end()

    if (includeAttachments) {
      // Not ported: the original builds a ZIP with the attachments (and reports progress). The port has the CSV only.
      return new Response("Not Implemented", { status: 501 })
    }
    const stream = Readable.toWeb(Readable.from(csvStream)) as ReadableStream
    return new Response(stream, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="transactions.csv"`,
      },
    })
  } catch (error) {
    console.error("Error exporting transactions:", error)
    return new Response("Internal Server Error", { status: 500 })
  }
}
