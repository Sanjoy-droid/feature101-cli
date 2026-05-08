import fs from "fs-extra";
import path from "path";
import chalk from "chalk";
import ora from "ora";
import { execSync } from "child_process";
import { getCurrentDir, BASE_URL, getLicenseKey } from "../utils/helpers.js";

interface FeatureFile {
  path: string;
  content: string;
}

interface FeatureData {
  slug: string;
  name: string;
  description: string;
  dependencies: string[];
  shadcnComponents?: string[];
  devDependencies?: string[];
  installCommands?: string[];
  postInstall: string[];
  files: FeatureFile[];
}

interface FeatureErrorResponse {
  error: string;
  upgrade?: string;
}

const ROOT_LEVEL_PREFIXES = [
  "lib/",
  "prisma/",
  "prisma.config.ts",
  "app/",
  "proxy.ts",
];

function resolveTargetPath(filePath: string, slug: string): string {
  const isShared = ROOT_LEVEL_PREFIXES.some((prefix) =>
    filePath.startsWith(prefix),
  );
  return isShared ? filePath : `features/${slug}/${filePath}`;
}

function hasPrismaFiles(files: FeatureFile[]): boolean {
  return files.some(
    (f) => f.path.startsWith("prisma/") || f.path === "prisma.config.ts",
  );
}

export async function addFeature(featureName: string) {
  const spinner = ora(`Fetching ${featureName}...`).start();

  try {
    // 1. Fetch feature data
    //    Free features → /registry/[slug].json (static file, fast)
    //    Premium features → /api/features/[slug] (dynamic, license checked)
    let response = await fetch(`${BASE_URL}/registry/${featureName}.json`);

    if (response.status === 404) {
      const key = getLicenseKey();
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (key) headers["x-feature101-key"] = key;

      response = await fetch(`${BASE_URL}/api/features/${featureName}`, {
        headers,
      });
    }

    if (!response.ok) {
      spinner.fail(chalk.red(`Feature "${featureName}" not found!`));

      if (response.status === 403) {
        const body = (await response.json()) as FeatureErrorResponse;
        console.log(chalk.yellow(`\n${body.error}`));
        console.log(
          chalk.cyan(
            `\n  Get Pro access → ${chalk.bold("https://feature101.xyz/pricing")}`,
          ),
        );
        console.log(
          chalk.gray(
            `\n  Already have a key? Add it to your .env:\n  FEATURE101_KEY=feat101_...`,
          ),
        );
      } else if (response.status === 404) {
        console.log(
          chalk.yellow(
            `\nBrowse available features → ${chalk.cyan("https://feature101.xyz/features")}`,
          ),
        );
      } else {
        console.log(
          chalk.red(`HTTP ${response.status}: ${response.statusText}`),
        );
      }
      process.exit(1);
    }

    const feature = (await response.json()) as FeatureData;
    const projectRoot = getCurrentDir();

    // 2. Install npm dependencies
    if (feature.dependencies.length > 0) {
      spinner.stop();
      console.log(
        chalk.cyan(
          `\n📦 Installing dependencies (${feature.dependencies.join(", ")})...`,
        ),
      );
      execSync(`npm install ${feature.dependencies.join(" ")}`, {
        stdio: "inherit",
      });
    }
    if (feature.devDependencies && feature.devDependencies.length > 0) {
      spinner.stop();
      console.log(
        chalk.cyan(
          `\n📦 Installing devDependencies (${feature.devDependencies.join(", ")})...`,
        ),
      );
      execSync(`npm install --save-dev ${feature.devDependencies.join(" ")}`, {
        stdio: "inherit",
      });
    }

    // 3. Install shadcn components if needed
    if (feature.shadcnComponents && feature.shadcnComponents.length > 0) {
      const components = feature.shadcnComponents.join(" ");
      console.log(
        chalk.cyan(
          `\n🎨 Installing required shadcn components (${components})...`,
        ),
      );
      execSync(`npx shadcn@latest add ${components}`, {
        stdio: "inherit",
        cwd: projectRoot,
      });
    }

    // 4. Write files to project
    spinner.text = "Creating files...";
    let createdCount = 0;
    let skippedCount = 0;

    for (const file of feature.files) {
      const targetRelative = resolveTargetPath(file.path, feature.slug);
      const targetAbsolute = path.join(projectRoot, targetRelative);

      if (
        targetRelative === "prisma/schema.prisma" &&
        fs.existsSync(targetAbsolute)
      ) {
        const existing = fs.readFileSync(targetAbsolute, "utf-8");
        const modelBlocks =
          file.content.match(/model\s+\w+\s*\{[^}]*\}/gs) ?? [];

        for (const block of modelBlocks) {
          const modelNameMatch = block.match(/model\s+(\w+)\s*\{/);
          if (!modelNameMatch) continue;
          const modelName = modelNameMatch[1];
          if (existing.includes(`model ${modelName}`)) {
            console.log(
              chalk.yellow(
                `  ⚠  model ${modelName} already in schema.prisma, skipping`,
              ),
            );
          } else {
            fs.appendFileSync(targetAbsolute, "\n" + block + "\n");
            console.log(
              chalk.green(`  ✓ model ${modelName} merged into schema.prisma`),
            );
          }
        }
        continue;
      }

      if (fs.existsSync(targetAbsolute)) {
        console.log(
          chalk.yellow(`  ⚠  ${targetRelative} already exists, skipping`),
        );
        skippedCount++;
        continue;
      }

      fs.ensureDirSync(path.dirname(targetAbsolute));
      fs.writeFileSync(targetAbsolute, file.content, "utf-8");
      console.log(chalk.green(`  ✓ ${targetRelative}`));
      createdCount++;
    }

    // 4.5 Prisma generate FIRST (installCommands like better-auth need the client)
    if (hasPrismaFiles(feature.files)) {
      const envPath = path.join(projectRoot, ".env");
      if (!fs.existsSync(envPath)) {
        fs.writeFileSync(envPath, "DATABASE_URL=\n", "utf-8");
        console.log(chalk.yellow("  ⚠  .env created — add your DATABASE_URL"));
      }

      const gitignorePath = path.join(projectRoot, ".gitignore");
      if (fs.existsSync(gitignorePath)) {
        const gitignore = fs.readFileSync(gitignorePath, "utf-8");
        if (!gitignore.includes("/generated")) {
          fs.appendFileSync(
            gitignorePath,
            "\n# Prisma generated client\n/generated\n",
          );
          console.log(chalk.green("  ✓ /generated added to .gitignore"));
        }
      }

      try {
        console.log(chalk.cyan("\n⚙️  Generating Prisma client..."));
        execSync("npx prisma generate", {
          stdio: "inherit",
          env: {
            ...process.env,
            DATABASE_URL:
              process.env.DATABASE_URL ||
              "postgresql://placeholder:placeholder@localhost:5432/placeholder",
          },
        });
      } catch {
        console.log(chalk.yellow("\n⚠  prisma generate failed"));
        console.log(chalk.gray("   Run manually: npx prisma generate"));
      }
    }

    // 4.6 installCommands (generated client now exists)
    if (feature.installCommands && feature.installCommands.length > 0) {
      for (const cmd of feature.installCommands) {
        console.log(chalk.cyan(`\n⚙️  Running: ${cmd}`));
        try {
          execSync(cmd, { stdio: "inherit", cwd: projectRoot });
        } catch {
          console.log(chalk.yellow(`\n⚠  Command failed: ${cmd}`));
          console.log(chalk.gray(`   Run manually: ${cmd}`));
        }
      }
    }

    // 5. Prisma migrate (only if feature has prisma files)
    if (hasPrismaFiles(feature.files)) {
      const envPath = path.join(projectRoot, ".env");
      const envContent = fs.readFileSync(envPath, "utf-8");
      const hasDbUrl =
        envContent.includes("DATABASE_URL=") &&
        !envContent.includes("DATABASE_URL=\n");

      const hasMigrationsFolder = fs.existsSync(
        path.join(projectRoot, "prisma/migrations"),
      );
      const syncCommand = hasMigrationsFolder
        ? `npx prisma migrate dev --name add_${feature.slug}`
        : `npx prisma migrate dev --name init`;

      if (hasDbUrl) {
        try {
          console.log(
            chalk.cyan(
              `\n🗄️  Syncing database${hasMigrationsFolder ? " (migrations detected)" : ""}...`,
            ),
          );
          execSync(syncCommand, { stdio: "inherit" });

          // Only regenerate if installCommands may have modified the schema
          if (feature.installCommands && feature.installCommands.length > 0) {
            execSync("npx prisma generate", { stdio: "inherit" });
          }
        } catch {
          console.log(chalk.yellow(`\n⚠  Database sync failed`));
          console.log(chalk.gray(`   Run manually: ${syncCommand}`));
        }
      } else {
        console.log(chalk.red.bold("\n  ✗ DATABASE_URL is not set\n"));
        console.log(
          chalk.white("  Add your database URL to .env, then run:\n"),
        );
        console.log(chalk.green.bold(`     ${syncCommand}\n`));
        console.log(
          chalk.red("  Skip this → runtime crash: table does not exist.\n"),
        );
      }
    }

    // 6. Done
    spinner.succeed(
      chalk.green(
        `${feature.name} added! (${createdCount} files created${skippedCount > 0 ? `, ${skippedCount} skipped` : ""})`,
      ),
    );

    if (feature.postInstall.length > 0) {
      console.log(chalk.cyan("\n📋 Next steps:"));
      feature.postInstall.forEach((step, i) => {
        console.log(chalk.gray(`  ${i + 1}. ${step}`));
      });
    }
  } catch (error) {
    spinner.fail(chalk.red("Failed to add feature"));
    if (error instanceof TypeError && error.message.includes("fetch")) {
      console.error(
        chalk.red(`\n✗ Could not reach ${BASE_URL} — is the server running?`),
      );
    } else {
      console.error(error);
    }
    process.exit(1);
  }
}
