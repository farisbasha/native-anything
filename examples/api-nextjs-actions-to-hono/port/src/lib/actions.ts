// Copied from vas3k/TaxHacker at 97f8a59af4361b8e772752204617098e17f299e2 (MIT, see ../LICENSE-original and NOTICE.md).
import { Transaction } from "@/prisma/client"

export type ActionState<T> = {
  success: boolean
  error?: string | null
  data?: T | null
  duplicateData?: {
    existingTransaction: Transaction
    newTransactionData: Record<string, unknown>
    resumeIndex?: number
  }
}
