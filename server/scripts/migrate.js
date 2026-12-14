import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

dotenv.config({path: process.env.NODE_ENV === 'test' ? '.env.test' : '.env'});

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const MIGRATIONS_DIR = path.join(__dirname, '..','src','db','migrations');

const client = new pg.Client({connectionString : process.env.DATABASE_URL});
//why client not pool?


//the main function
async function run() {
  await client.connect();

  //tracking table-step 1
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
    filename TEXT PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
`);

  //step-2
  const { rows } = await client.query(`SELECT filename FROM schema_migrations`);

  //converting it to store inside a set, like a 'have a seen this thing'
  //step-3
  const applied = new Set(rows.map((r) => r.filename));

  const files = (await fs.readdir(MIGRATIONS_DIR))
    .filter((f) => f.endsWith(".sql"))
    .sort();

  //step-4
  //not foreach beacuse it doesnt wait for await inside it, so all the files would start running at the same time, for of runs them one after another

  for (const file of files) {
    if (applied.has(file)) {
      console.log(`skip    ${file}`);
      continue;
    }
    const sql = await fs.readFile(path.join(MIGRATIONS_DIR, file), "utf8");

    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        `INSERT INTO schema_migrations (filename) VALUES ($1)`,
        [file],
      );

      await client.query("COMMIT");
      console.log(`applied ${file}`);
    } catch (error) {
      await client.query("ROLLBACK");
      console.error(`FAILED ${file}\n${error.message}`);
      process.exitCode = 1;
      break;
    }
  }
  await client.end();

  //close the database connection
}

run().catch(async (error) => {
    console.error(error);
    await client.end().catch(() => {});
    process.exit(1)
});





