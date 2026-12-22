import { AccountStatus, PrismaClient, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const BCRYPT_ROUNDS = 12;

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

async function main(): Promise<void> {
  const email = getRequiredEnv('PLATFORM_ADMIN_EMAIL').toLowerCase();
  const password = getRequiredEnv('PLATFORM_ADMIN_PASSWORD');
  const firstName = process.env.PLATFORM_ADMIN_FIRST_NAME?.trim() || 'Platform';
  const lastName = process.env.PLATFORM_ADMIN_LAST_NAME?.trim() || 'Admin';

  if (!email.includes('@')) {
    throw new Error('PLATFORM_ADMIN_EMAIL must be a valid email address.');
  }
  if (password.length < 8) {
    throw new Error(
      'PLATFORM_ADMIN_PASSWORD must be at least 8 characters long.',
    );
  }

  const prisma = new PrismaClient();
  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true, role: true },
    });

    if (existing) {
      if (existing.role !== UserRole.PLATFORM_ADMIN) {
        throw new Error(
          `Cannot seed Platform Admin: an account with email ${email} already exists with role ${existing.role}.`,
        );
      }
      console.log(
        `Platform Admin account already exists for ${email}; skipping creation.`,
      );
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await prisma.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        role: UserRole.PLATFORM_ADMIN,
        accountStatus: AccountStatus.ACTIVE,
        emailVerifiedAt: new Date(),
      },
    });

    console.log(`Initial Platform Admin account created for ${email}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  const message =
    err instanceof Error ? err.message : 'Failed to seed Platform Admin.';
  console.error(message);
  process.exit(1);
});
