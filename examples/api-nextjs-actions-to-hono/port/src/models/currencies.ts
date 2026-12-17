// Copied from vas3k/TaxHacker at 97f8a59af4361b8e772752204617098e17f299e2 (MIT, see ../LICENSE-original and NOTICE.md).
// Changes: 'use server' removed, React's cache() replaced by an identity function (lib/react-cache.ts)
import { prisma } from "@/lib/db"
import { Prisma } from "@/prisma/client"
import { cache } from "@/lib/react-cache"

export const getCurrencies = cache(async (userId: string) => {
  return await prisma.currency.findMany({
    where: { userId },
    orderBy: {
      code: "asc",
    },
  })
})

export const createCurrency = async (userId: string, currency: Prisma.CurrencyCreateInput) => {
  return await prisma.currency.create({
    data: {
      ...currency,
      user: {
        connect: {
          id: userId,
        },
      },
    },
  })
}

export const updateCurrency = async (userId: string, code: string, currency: Prisma.CurrencyUpdateInput) => {
  return await prisma.currency.update({
    where: { userId_code: { code, userId } },
    data: currency,
  })
}

export const deleteCurrency = async (userId: string, code: string) => {
  return await prisma.currency.delete({
    where: { userId_code: { code, userId } },
  })
}
