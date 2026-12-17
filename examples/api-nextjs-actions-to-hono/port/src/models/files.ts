// Copied from vas3k/TaxHacker at 97f8a59af4361b8e772752204617098e17f299e2 (MIT, see ../LICENSE-original and NOTICE.md).
// Changes: 'use server' removed, React's cache() replaced by an identity function (lib/react-cache.ts)

import { prisma } from "@/lib/db"
import { unlink } from "fs/promises"
import { safePathJoin, FILE_UPLOAD_PATH } from "@/lib/files"
import path from "path"
import { cache } from "@/lib/react-cache"
import { getTransactionById } from "./transactions"

export const getUnsortedFiles = cache(async (userId: string) => {
  return await prisma.file.findMany({
    where: {
      isReviewed: false,
      userId,
    },
    orderBy: {
      createdAt: "desc",
    },
  })
})

export const getUnsortedFilesCount = cache(async (userId: string) => {
  return await prisma.file.count({
    where: {
      isReviewed: false,
      userId,
    },
  })
})

export const getFileById = cache(async (id: string, userId: string) => {
  return await prisma.file.findFirst({
    where: { id, userId },
  })
})

export const getFilesByTransactionId = cache(async (id: string, userId: string) => {
  const transaction = await getTransactionById(id, userId)
  if (transaction && transaction.files) {
    return await prisma.file.findMany({
      where: {
        id: {
          in: transaction.files as string[],
        },
        userId,
      },
      orderBy: {
        createdAt: "asc",
      },
    })
  }
  return []
})

export const createFile = async (userId: string, data: any) => {
  return await prisma.file.create({
    data: {
      ...data,
      userId,
    },
  })
}

export const updateFile = async (id: string, userId: string, data: any) => {
  return await prisma.file.update({
    where: { id, userId },
    data,
  })
}

export const deleteFile = async (id: string, userId: string) => {
  const file = await getFileById(id, userId)
  if (!file) {
    return
  }

  // Security: ensure the resolved path stays within the upload directory
  const uploadPath = process.env.UPLOAD_PATH || "./data/uploads"
  const resolvedUploadPath = path.resolve(uploadPath)
  const resolvedFilePath = path.resolve(resolvedUploadPath, file.path)

  if (!resolvedFilePath.startsWith(resolvedUploadPath + path.sep)) {
    console.error("Security: attempted path traversal in file delete", { filePath: file.path, resolvedFilePath })
    return
  }

  try {
    // Use safePathJoin to prevent path traversal attacks (issue #75).
    // file.path is relative to the user's uploads directory.
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
    const userUploadsDir = safePathJoin(FILE_UPLOAD_PATH, user.email)
    const fullPath = safePathJoin(userUploadsDir, file.path)
    await unlink(fullPath)
  } catch (error) {
    console.error("Error deleting file:", error)
  }

  return await prisma.file.delete({
    where: { id, userId },
  })
}
