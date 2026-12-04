/**
 * Runs before every production build (Hostinger runs `npm run build` on each push):
 * applies pending migrations and seeds a fresh database. Safe to repeat: the seed
 * only fills empty tables and never overwrites what the owner changed in admin.
 * Skipped when DATABASE_URL is not set, so the site still builds on seed data.
 */
import { execSync } from "node:child_process";

if (!process.env.DATABASE_URL) {
  console.log("prepare-db: DATABASE_URL not set, skipping migrations (site will use built-in sample data).");
} else {
  execSync("tsx scripts/migrate.ts", { stdio: "inherit" });
  execSync("tsx scripts/seed.ts", { stdio: "inherit" });
}
