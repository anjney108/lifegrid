import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import { loadDotEnv } from "./loadEnv";

loadDotEnv();

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD;

  if (!email || !password) {
    console.error(
      "Error: ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD must be set in .env"
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error("Error: ADMIN_SEED_PASSWORD must be at least 8 characters.");
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const admin = await prisma.user.upsert({
    where: { email },
    update: {
      name: "LifeGrid Admin",
      passwordHash,
      role: "admin",
      isActive: true,
    },
    create: {
      name: "LifeGrid Admin",
      email,
      passwordHash,
      role: "admin",
      isActive: true,
    },
    select: {
      id: true,
      email: true,
      role: true,
      isActive: true,
    },
  });

  console.log(`Admin user ready: ${admin.email} (id=${admin.id}, role=${admin.role})`);
}

main()
  .catch((err) => {
    console.error("seed-admin failed:", err instanceof Error ? err.message : err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
