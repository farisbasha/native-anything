// Copied from vas3k/TaxHacker at 97f8a59af4361b8e772752204617098e17f299e2 (MIT, see ../LICENSE-original and NOTICE.md).
// Changes: no Next.js (next/headers, next/navigation, the nextCookies plugin) and no e-mail delivery. The better-auth
// options (emailOTP, cookie prefix, session settings, Prisma adapter, user field mapping) are the original's.
import config from "@/lib/config"
import { addSetCookies, currentHeaders, RedirectSignal } from "@/lib/request-context"
import { getSelfHostedUser, getUserByEmail, getUserById, SELF_HOSTED_USER } from "@/models/users"
import { User } from "@/prisma/client"
import { betterAuth } from "better-auth"
import { prismaAdapter } from "better-auth/adapters/prisma"
import { APIError } from "better-auth/api"
import { emailOTP } from "better-auth/plugins/email-otp"
import { prisma } from "./db"

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  user: {
    fields: {
      image: "avatar",
    },
  },
  appName: config.app.title,
  baseURL: config.app.baseURL,
  secret: config.auth.secret,
  session: {
    strategy: "jwt",
    expiresIn: 180 * 24 * 60 * 60, // 365 days
    updateAge: 24 * 60 * 60, // 24 hours
    cookieCache: {
      enabled: true,
      maxAge: 365 * 24 * 60 * 60, // 365 days
    },
  },
  advanced: {
    cookiePrefix: "taxhacker",
    database: {
      generateId: "uuid",
    },
  },
  plugins: [
    emailOTP({
      disableSignUp: config.auth.disableSignup,
      otpLength: 6,
      expiresIn: 10 * 60, // 10 minutes
      sendVerificationOTP: async ({ email }) => {
        const user = await getUserByEmail(email)
        if (!user) {
          throw new APIError("NOT_FOUND", { message: "User with this email does not exist" })
        }
        // The original sends the code by e-mail (Resend) here. The port does not send mail; the proof reads the code
        // from the database (rig/otp-peek.mjs) on both sides.
      },
    }),
  ],
})

export async function getSession() {
  if (config.selfHosted.isEnabled) {
    const user = await getSelfHostedUser()
    return user ? { user } : null
  }

  const { headers, response } = await auth.api.getSession({
    headers: currentHeaders(),
    returnHeaders: true,
  })
  addSetCookies(headers.getSetCookie())
  return response
}

export async function getCurrentUser(): Promise<User> {
  if (config.selfHosted.isEnabled) {
    const user = await getSelfHostedUser()
    if (user) {
      return user
    } else {
      throw new RedirectSignal(config.selfHosted.redirectUrl)
    }
  }

  // Try to return user from session
  const session = await getSession()
  if (session && session.user) {
    const user = await getUserById(session.user.id)
    if (user) {
      return user
    }
  }

  // No session or user found
  throw new RedirectSignal(config.auth.loginUrl)
}

export function isSubscriptionExpired(user: User) {
  if (config.selfHosted.isEnabled) {
    return false
  }
  return user.membershipExpiresAt && user.membershipExpiresAt < new Date()
}
