import "dotenv/config";
import { createRollingBackup } from "../src/lib/backup";

createRollingBackup(14)
  .then((r) => {
    console.log(`Backup created: ${r.filename} (${r.sizeBytes} bytes)`);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
