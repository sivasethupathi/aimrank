/** Adds the exam categories named in the product spec. Safe to run more than once. */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const CATEGORIES = ["Banking", "SSC", "UPSC", "TNPSC", "Other State PSCs", "Railways", "Insurance", "JEE", "NEET", "IIBF / Bank promotion"];

async function main() {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  for (const [i, name] of CATEGORIES.entries()) {
    await db.examCategory.upsert({ where: { name }, create: { name, sortOrder: i }, update: {} });
  }
  console.log(`Exam categories ready (${CATEGORIES.length}).`);
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
