import path from "path";
import fs from "fs-extra";
import { config as loadDotenv } from "dotenv";
import { detect } from "@antfu/ni";

export const BASE_URL =
  process.env.FEATURE101_BASE_URL ?? "https://www.feature101.dev";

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

// ─── Package Manager Detection ───────────────────────────────────────────────

export type PackageManager = "npm" | "pnpm" | "yarn" | "bun";

export async function detectPackageManager(): Promise<PackageManager> {
  const pm = await detect({ programmatic: true, cwd: process.cwd() });
  if (pm === "yarn@berry") return "yarn";
  if (pm === "pnpm@6") return "pnpm";
  if (pm === "bun") return "bun";
  return (pm as PackageManager) ?? "npm";
}

export interface PmCommands {
  install: (pkgs: string[]) => string;
  installDev: (pkgs: string[]) => string;
  dlx: (cmd: string) => string; // download + run (shadcn@latest, prisma@latest)
}

export function getPmCommands(pm: PackageManager): PmCommands {
  const map: Record<PackageManager, PmCommands> = {
    npm: {
      install: (pkgs) => `npm install ${pkgs.join(" ")}`,
      installDev: (pkgs) => `npm install --save-dev ${pkgs.join(" ")}`,
      dlx: (cmd) => `npx ${cmd}`,
    },
    pnpm: {
      install: (pkgs) => `pnpm add ${pkgs.join(" ")}`,
      installDev: (pkgs) => `pnpm add -D ${pkgs.join(" ")}`,
      dlx: (cmd) => `pnpm dlx ${cmd}`,
    },
    yarn: {
      install: (pkgs) => `yarn add ${pkgs.join(" ")}`,
      installDev: (pkgs) => `yarn add -D ${pkgs.join(" ")}`,
      dlx: (cmd) => `yarn dlx ${cmd}`,
    },
    bun: {
      install: (pkgs) => `bun add ${pkgs.join(" ")}`,
      installDev: (pkgs) => `bun add -D ${pkgs.join(" ")}`,
      dlx: (cmd) => `bunx --bun ${cmd}`,
    },
  };
  return map[pm];
}
