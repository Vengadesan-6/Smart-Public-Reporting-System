import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendDirectory = path.dirname(fileURLToPath(new URL("../server.js", import.meta.url)));

export const UPLOADS_DIRECTORY = path.join(backendDirectory, "uploads");

fs.mkdirSync(UPLOADS_DIRECTORY, { recursive: true });
