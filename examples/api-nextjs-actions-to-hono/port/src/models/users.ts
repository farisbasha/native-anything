// Copied from vas3k/TaxHacker at 97f8a59af4361b8e772752204617098e17f299e2 (MIT, see ../LICENSE-original and NOTICE.md).
// Changes: only the lookups and updateUser (the original also creates cloud and self-hosted users, which need Stripe or a first run).
import { prisma } from "@/lib/db"
import { Prisma } from "@/prisma/client"
import { cache } from "@/lib/react-cache"

export const SELF_HOSTED_USER = {
  email: "taxhacker@localhost",
  name: "TaxHacker",
  membershipPlan: "unlimited",
}

export const getSelfHostedUser = cache(async () => {
  if (!process.env.DATABASE_URL) {
    return null // fix for CI, do not remove
  }
  return await prisma.user.findFirst({
    where: { email: SELF_HOSTED_USER.email },
  })
})

export const getUserById = cache(async (id: string) => {
  return await prisma.user.findUnique({
    where: { id },
  })
})

export const getUserByEmail = cache(async (email: string) => {
  return await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  })
})

export function updateUser(userId: string, data: Prisma.UserUpdateInput) {
  return prisma.user.update({
    where: { id: userId },
    data,
  })
}
