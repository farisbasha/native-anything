// Runs inside the ORIGINAL's image (mounted at /app/rig-seed.ts): gives every user row the same starting data the
// original creates when a cloud user is made (its own createUserDefaults: fields, categories, projects, currencies, settings).
import { createUserDefaults } from "@/models/defaults"
import { prisma } from "@/lib/db"

const users = await prisma.user.findMany()
for (const u of users) await createUserDefaults(u.id)
await prisma.$disconnect()
