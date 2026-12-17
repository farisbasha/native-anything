// Copied from vas3k/TaxHacker at 97f8a59af4361b8e772752204617098e17f299e2 (MIT, see ../LICENSE-original and NOTICE.md).
// Changes: a plain handler function instead of a Next.js route file (NextResponse -> Response); the logic is the original's.
import { getCurrentUser } from "@/lib/auth"
import { fileExists, fullPathForFile } from "@/lib/files"
import { resolvePreviewFormat } from "@/lib/previews/format"
import { generateFilePreviews } from "@/lib/previews/generate"
import { getFileById } from "@/models/files"
import { getSettings } from "@/models/settings"
import fs from "fs/promises"
import path from "path"
import { encodeFilename } from "@/lib/utils"

export async function previewFile(request: Request, fileId: string): Promise<Response> {
  const user = await getCurrentUser()

  if (!fileId) {
    return new Response("No fileId provided", { status: 400 })
  }

  const url = new URL(request.url)
  const page = parseInt(url.searchParams.get("page") || "1", 10)

  try {
    // Find file in database
    const file = await getFileById(fileId, user.id)

    if (!file || file.userId !== user.id) {
      return new Response("File not found or does not belong to the user", { status: 404 })
    }

    // Check if file exists on disk
    const fullFilePath = fullPathForFile(user, file)
    const isFileExists = await fileExists(fullFilePath)
    if (!isFileExists) {
      return new Response(`File not found on disk: ${file.path}`, { status: 404 })
    }

    // Generate previews
    const settings = await getSettings(user.id)
    const format = resolvePreviewFormat(settings.llm_attachment_format)
    const { contentType, previews } = await generateFilePreviews(user, fullFilePath, file.mimetype, format)
    if (page > previews.length) {
      return new Response("Page not found", { status: 404 })
    }
    const previewPath = previews[page - 1] || fullFilePath

    // Read file
    const fileBuffer = await fs.readFile(previewPath)

    // Return file with proper content type
    return new Response(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename*=${encodeFilename(path.basename(previewPath))}`,
      },
    })
  } catch (error) {
    console.error("Error serving file:", error)
    return new Response("Internal Server Error", { status: 500 })
  }
}
