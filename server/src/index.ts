import { serve } from "@hono/node-server";
import { openDatabases } from "./db/connection.js";
import { createApp } from "./app.js";
import { getLanInterfaces } from "./services/network.js";

const localOnly = process.argv.includes("--local-only");
const port = Number.parseInt(process.env.PORT ?? "3470", 10);
const hostname = localOnly ? "127.0.0.1" : "0.0.0.0";

const dbs = openDatabases();
const app = createApp(dbs, port);

serve({ fetch: app.fetch, port, hostname }, () => {
  console.log(`Hunter's Ledger server aktif di http://localhost:${port}`);
  if (!localOnly) {
    for (const iface of getLanInterfaces()) {
      const note = iface.virtual ? " (adapter virtual, biasanya tidak bisa dibuka dari HP)" : "";
      console.log(`Akses HP (Wi-Fi lokal): http://${iface.ip}:${port}  [${iface.name}]${note}`);
    }
  }
});

process.on("SIGINT", () => {
  dbs.close();
  process.exit(0);
});
