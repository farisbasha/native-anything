// Copied from vas3k/TaxHacker at 97f8a59af4361b8e772752204617098e17f299e2 (MIT, see ../LICENSE-original and NOTICE.md).
// Changes: a plain handler function instead of a Next.js route file (NextResponse -> Response); the logic is the original's.
import { getCurrentUser } from "@/lib/auth"
import { fileExists, getStaticDirectory, safePathJoin } from "@/lib/files"
import fs from "fs/promises"
import lookup from "mime-types"

export async function staticFile(filename: string): Promise<Response> {
  const user = await getCurrentUser()

  if (!filename) {
    return new Response("No filename provided", { status: 400 })
  }

  const staticFilesDirectory = getStaticDirectory(user)

  try {
    const fullFilePath = safePathJoin(staticFilesDirectory, filename)
    const isFileExists = await fileExists(fullFilePath)
    if (!isFileExists) {
      return new Response(`File not found for user: ${filename}`, { status: 404 })
    }

    const fileBuffer = await fs.readFile(fullFilePath)

    return new Response(fileBuffer, {
      headers: {
        "Content-Type": lookup.lookup(filename) || "application/octet-stream",
      },
    })
  } catch (error) {
    console.error("Error serving file:", error)
    return new Response("Internal Server Error", { status: 500 })
  }
}
