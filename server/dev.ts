import { createServer } from "vite";
import "./index.js";

const client = await createServer();
await client.listen();
client.printUrls();
