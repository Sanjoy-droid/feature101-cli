import path from "path";
import fs from "fs-extra";
import { config as loadDotenv } from "dotenv";

export const BASE_URL =
  process.env.FEATURE101_BASE_URL ?? "https://www.feature101.xyz";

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

export function detectPackageManager(): PackageManager {
  const cwd = process.cwd();
  // Lockfile first — source of truth for the project's PM
  if (fs.existsSync(path.join(cwd, "bun.lockb"))) return "bun";
  if (fs.existsSync(path.join(cwd, "bun.lock"))) return "bun";
  if (fs.existsSync(path.join(cwd, "pnpm-lock.yaml"))) return "pnpm";
  if (fs.existsSync(path.join(cwd, "yarn.lock"))) return "yarn";
  if (fs.existsSync(path.join(cwd, "package-lock.json"))) return "npm"; // ← this
  // user agent only for genuinely fresh projects with no lockfile at all
  const agent = process.env.npm_config_user_agent ?? "";
  if (agent.startsWith("bun")) return "bun";
  if (agent.startsWith("pnpm")) return "pnpm";
  if (agent.startsWith("yarn")) return "yarn";
  return "npm";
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
