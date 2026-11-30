import { buildSeed } from "../lib/store/seed";
import { closePool, databaseUrl, loadSnapshot, saveSnapshot } from "../lib/store/postgres";

async function main() {
  if (!databaseUrl()) {
    console.error("Set DATABASE_URL before seeding.");
    process.exit(1);
  }
  const current = await loadSnapshot();
  if (current.projects.length > 0) {
    console.error("The database already has projects. Seed was not run.");
    await closePool();
    process.exit(1);
  }
  const seed = buildSeed(new Date());
  await saveSnapshot({ ...seed, flags: { sheets: false, notion: false, tickets: false }, seq: 100 });
  console.log(`Seeded ${seed.projects.length} projects and ${seed.risks.length} risks.`);
  await closePool();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : "Seed failed.");
  await closePool();
  process.exit(1);
});
