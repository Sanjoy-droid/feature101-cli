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
  if (fs.existsSync(path.join(cwd, "bun.lockb"))) return "bun";
  if (fs.existsSync(path.join(cwd, "pnpm-lock.yaml"))) return "pnpm";
  if (fs.existsSync(path.join(cwd, "yarn.lock"))) return "yarn";
  return "npm";
}

export interface PmCommands {
  install: (pkgs: string[]) => string;
  installDev: (pkgs: string[]) => string;
  dlx: (cmd: string) => string; // download + run (shadcn@latest, prisma@latest)
  exec: (cmd: string) => string; // run locally installed binary (prisma generate)
}

export function getPmCommands(pm: PackageManager): PmCommands {
  const map: Record<PackageManager, PmCommands> = {
    npm: {
      install: (pkgs) => `npm install ${pkgs.join(" ")}`,
      installDev: (pkgs) => `npm install --save-dev ${pkgs.join(" ")}`,
      dlx: (cmd) => `npx ${cmd}`,
      exec: (cmd) => `npx ${cmd}`,
    },
    pnpm: {
      install: (pkgs) => `pnpm add ${pkgs.join(" ")}`,
      installDev: (pkgs) => `pnpm add -D ${pkgs.join(" ")}`,
      dlx: (cmd) => `pnpm dlx ${cmd}`,
      exec: (cmd) => `pnpm exec ${cmd}`,
    },
    yarn: {
      install: (pkgs) => `yarn add ${pkgs.join(" ")}`,
      installDev: (pkgs) => `yarn add -D ${pkgs.join(" ")}`,
      dlx: (cmd) => `yarn dlx ${cmd}`,
      exec: (cmd) => `yarn exec ${cmd}`,
    },
    bun: {
      install: (pkgs) => `bun add ${pkgs.join(" ")}`,
      installDev: (pkgs) => `bun add -D ${pkgs.join(" ")}`,
      dlx: (cmd) => `bunx --bun ${cmd}`,
      exec: (cmd) => `bunx --bun ${cmd}`,
    },
  };
  return map[pm];
}

/**
 * Adapts an npx-style command from the registry to the detected package manager.
 * "npx shadcn@latest add button"  → versioned → use dlx
 * "npx prisma generate"           → local binary → use exec
 */
export function adaptCommand(cmd: string, pmCmds: PmCommands): string {
  if (cmd.startsWith("npx ")) {
    const rest = cmd.slice(4);
    const firstWord = rest.split(" ")[0];
    const isVersioned = firstWord.includes("@");
    return isVersioned ? pmCmds.dlx(rest) : pmCmds.exec(rest);
  }
  return cmd; // non-npx commands (e.g. shell scripts) run as-is
}
