// Copied from vas3k/TaxHacker at 97f8a59af4361b8e772752204617098e17f299e2 (MIT, see ../LICENSE-original and NOTICE.md).
// Changes: the LLM provider helpers are left out; the settings read and write are verbatim.
import config from "@/lib/config"
import { prisma } from "@/lib/db"
import { cache } from "@/lib/react-cache"

export type SettingsMap = Record<string, string>

export const SELF_HOSTED_ONLY_SETTINGS = [
  "openai_api_key",
  "openai_model_name",
  "google_api_key",
  "google_model_name",
  "mistral_api_key",
  "mistral_model_name",
  "openai_compatible_api_key",
  "openai_compatible_model_name",
  "openai_compatible_base_url",
  "openai_max_concurrency",
  "google_max_concurrency",
  "mistral_max_concurrency",
  "openai_compatible_max_concurrency",
  "llm_providers",
] as const

function isSelfHostedOnlySetting(code: string): code is (typeof SELF_HOSTED_ONLY_SETTINGS)[number] {
  return SELF_HOSTED_ONLY_SETTINGS.includes(code as (typeof SELF_HOSTED_ONLY_SETTINGS)[number])
}

export const getSettings = cache(async (userId: string): Promise<SettingsMap> => {
  const settings = await prisma.setting.findMany({
    where: { userId },
  })

  const map = settings.reduce((acc, setting) => {
    if (isSelfHostedOnlySetting(setting.code) && !config.selfHosted.isEnabled) {
      return acc
    }
    acc[setting.code] = setting.value || ""
    return acc
  }, {} as SettingsMap)

  return map
})

export const updateSettings = cache(async (userId: string, code: string, value: string | undefined) => {
  if (isSelfHostedOnlySetting(code) && !config.selfHosted.isEnabled) {
    return null
  }

  return await prisma.setting.upsert({
    where: { userId_code: { code, userId } },
    update: { value },
    create: {
      code,
      value,
      name: code,
      userId,
    },
  })
})
