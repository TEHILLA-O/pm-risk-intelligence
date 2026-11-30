import { migrate } from "../lib/store/migrate";
import { closePool, databaseUrl } from "../lib/store/postgres";

async function main() {
  if (!databaseUrl()) {
    console.error("Set DATABASE_URL before running a migration.");
    process.exit(1);
  }
  const applied = await migrate();
  console.log(applied.length === 0 ? "Migrations are already applied." : `Applied ${applied.join(", ")}`);
  await closePool();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : "Migration failed.");
  await closePool();
  process.exit(1);
});
