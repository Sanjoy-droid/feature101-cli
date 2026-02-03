import path from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export function getTemplatesPath(): string {
  return path.join(__dirname, "../../templates");
}

export function getCurrentDir(): string {
  return process.cwd();
}
