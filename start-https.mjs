process.env.SERWIST_SUPPRESS_TURBOPACK_WARNING = '1';
// Allow self-signed certs for local dev (server-side fetch to backend)
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

import { createServer } from "https";
import { readFileSync } from "fs";
import next from "next";

const app = next({ dev: false, hostname: "0.0.0.0", port: 3000 });
const handle = app.getRequestHandler();

await app.prepare();

createServer(
  {
    key: readFileSync("localhost+2-key.pem"),
    cert: readFileSync("localhost+2.pem"),
  },
  (req, res) => handle(req, res)
).listen(3000, "0.0.0.0", () => {
  console.log("✓ Ready on https://localhost:3000");
});
