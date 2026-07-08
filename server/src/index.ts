import express from "express";
import cors from "cors";
import { createServer } from "http";
import { WebSocketServer } from "ws";
import { setupSignaling } from "./signaling.js";
import { fileURLToPath } from "url";
import path from "path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.PORT || "3000", 10);

const app = express();
app.use(cors());
app.use(express.json());

const distPath = path.resolve(__dirname, "../../client/dist");
app.use(express.static(distPath));

app.get("*", (_req, res) => {
  res.sendFile(path.join(distPath, "index.html"));
});

const server = createServer(app);

const wss = new WebSocketServer({ server, path: "/ws" });
setupSignaling(wss);

server.listen(PORT, "0.0.0.0", () => {
  console.log(`\n  Server running on:`);
  console.log(`  - http://localhost:${PORT}`);
  console.log(`  - http://<tu-ip-local>:${PORT}  (dispositivos en la misma red)\n`);
});
