import fs from "fs-extra";
import path from "path";
import { execSync } from "child_process";
import type { PmCommands } from "../utils/helpers.js";
import type { FeatureData } from "../types/feature.js";
import { hasPrismaFiles } from "../utils/path.js";
import { c } from "../utils/theme.js";

// ─── Env / .gitignore setup ───────────────────────────────────────────────────

export function setupPrismaEnv(projectRoot: string): void {
  const envPath = path.join(projectRoot, ".env");
  if (!fs.existsSync(envPath)) {
    fs.writeFileSync(
      envPath,
      'DATABASE_URL="postgresql://user:password@localhost:5432/mydb"\n',
      "utf-8",
    );
    console.log(c.warning("  ⚠  .env created — add your DATABASE_URL"));
  }

  const gitignorePath = path.join(projectRoot, ".gitignore");
  if (fs.existsSync(gitignorePath)) {
    const gitignore = fs.readFileSync(gitignorePath, "utf-8");
    if (!gitignore.includes("/generated")) {
      fs.appendFileSync(
        gitignorePath,
        "\n# Prisma generated client\n/generated\n",
      );
      console.log(c.success("  ✓ /generated added to .gitignore"));
    }
  }
}

// ─── prisma generate ─────────────────────────────────────────────────────────

export function runPrismaGenerate(
  pmCmds: PmCommands,
  projectRoot: string,
): void {
  const cmd = pmCmds.dlx("prisma generate");
  try {
    console.log(c.primary("\n⚙️  Generating Prisma client..."));
    execSync(cmd, {
      stdio: "inherit",
      cwd: projectRoot,
      env: {
        ...process.env,
        DATABASE_URL:
          process.env.DATABASE_URL ||
          "postgresql://placeholder:placeholder@localhost:5432/placeholder",
      },
    });
  } catch {
    console.log(c.error("\n⚠  prisma generate failed"));
    console.log(c.warning(`   Run manually: ${cmd}`));
  }
}

// ─── prisma migrate dev ───────────────────────────────────────────────────────

export function runPrismaMigrate(
  feature: FeatureData,
  pmCmds: PmCommands,
  projectRoot: string,
  rerunGenerate: boolean, // true when installCommands ran (schema may have changed)
): void {
  if (!hasPrismaFiles(feature.files)) return;

  const envPath = path.join(projectRoot, ".env");
  const envContent = fs.readFileSync(envPath, "utf-8");
  const hasDbUrl =
    envContent.includes("DATABASE_URL=") &&
    !envContent.includes("DATABASE_URL=\n");

  const hasMigrationsFolder = fs.existsSync(
    path.join(projectRoot, "prisma/migrations"),
  );
  const migrateName = hasMigrationsFolder ? `add_${feature.slug}` : "init";
  const migrateCmd = pmCmds.dlx(`prisma migrate dev --name ${migrateName}`);

  if (!hasDbUrl) {
    console.log(c.error.bold("\n  ✗ DATABASE_URL is not set\n"));
    console.log(c.warning("  Add your database URL to .env, then run:\n"));
    console.log(c.success.bold(`     ${migrateCmd}\n`));
    console.log(
      c.error("  Skip this → runtime crash: table does not exist.\n"),
    );
    return;
  }

  try {
    console.log(
      c.primary(
        `\n🗄️  Syncing database${hasMigrationsFolder ? " (existing migrations detected)" : ""} please wait...`,
      ),
    );
    execSync(migrateCmd, { stdio: "inherit" });

    // Re-generate after migrate when installCommands may have mutated the schema
    if (rerunGenerate) {
      execSync(pmCmds.dlx("prisma generate"), { stdio: "inherit" });
    }
  } catch {
    console.log(c.error(`\n⚠  Database sync failed`));
    console.log(c.warning(`   Run manually: ${migrateCmd}`));
  }
}
