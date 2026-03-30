// feature101-cli/src/utils/helpers.ts

import path from "path";
import fs from "fs-extra";
import { config as loadDotenv } from "dotenv";

export const BASE_URL =
  process.env.FEATURE101_BASE_URL ?? "https://feature101.xyz";

export function getCurrentDir(): string {
  return process.cwd();
}

export function getLicenseKey(): string | null {
  // 1. Already in environment (e.g. CI / shell export)
  if (process.env.FEATURE101_KEY) {
    return process.env.FEATURE101_KEY;
  }

  // 2. Try reading from .env in the user's project root
  const envPath = path.join(process.cwd(), ".env");
  if (fs.existsSync(envPath)) {
    const result = loadDotenv({ path: envPath });
    if (!result.error && process.env.FEATURE101_KEY) {
      return process.env.FEATURE101_KEY;
    }

    // Manual parse fallback
    const raw = fs.readFileSync(envPath, "utf-8");
    const match = raw.match(/^FEATURE101_KEY=(.+)$/m);
    if (match?.[1]) {
      return match[1].trim().replace(/^["']|["']$/g, "");
    }
  }

  return null;
}
