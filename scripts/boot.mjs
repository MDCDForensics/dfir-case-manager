import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

async function run(cmd, args) {
  await new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit", env: process.env });
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(" ")} exited ${code}`));
    });
  });
}

async function main() {
  if (process.env.DATABASE_URL) {
    try {
      await run("npx", ["prisma", "migrate", "deploy"]);
    } catch (err) {
      console.error("migrate deploy failed:", err);
      process.exit(1);
    }
    if (process.env.RUN_SEED !== "false") {
      try {
        await run("npx", ["tsx", "prisma/seed.ts"]);
      } catch (err) {
        console.warn("seed skipped/failed:", err?.message || err);
      }
    }
  }
  const nextBin = require.resolve("next/dist/bin/next");
  await run(process.execPath, [nextBin, "start", "-p", process.env.PORT || "3000"]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
