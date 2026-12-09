/**
 * Creates (or promotes) the first super admin.
 *   npm run admin:create -- you@example.com "Your Name"
 * Then log in at /login with that email; the code is emailed (or printed in the server log in development).
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

async function main() {
  const [identifier, name = ""] = process.argv.slice(2);
  if (!identifier) throw new Error('Usage: npm run admin:create -- you@example.com "Your Name"');
  const isEmail = identifier.includes("@");
  const value = isEmail ? identifier.trim().toLowerCase() : `+91${identifier.replace(/\D/g, "").slice(-10)}`;
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  const where = isEmail ? { email: value } : { mobile: value };
  const user = (await db.user.findUnique({ where })) ?? (await db.user.create({ data: { name, ...where } }));
  await db.userRole.upsert({ where: { userId_role: { userId: user.id, role: "SUPER_ADMIN" } }, create: { userId: user.id, role: "SUPER_ADMIN" }, update: {} });
  await db.auditLog.create({ data: { action: "user.roles", entityType: "user", entityId: user.id, summary: `Super admin granted to ${value} from the command line` } });
  console.log(`Super admin ready: ${value}`);
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
