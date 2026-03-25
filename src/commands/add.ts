import fs from "fs-extra";
import path from "path";
import chalk from "chalk";
import ora from "ora";
import { execSync } from "child_process";
import { getCurrentDir, BASE_URL } from "../utils/helpers.js";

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
  postInstall: string[];
  files: FeatureFile[];
}

const ROOT_LEVEL_PREFIXES = ["lib/", "types/", "prisma/", "prisma.config.ts"];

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
    // 1. Fetch from feature101.xyz
    const response = await fetch(`${BASE_URL}/api/features/${featureName}`);
    if (!response.ok) {
      spinner.fail(chalk.red(`Feature "${featureName}" not found!`));
      if (response.status === 404) {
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
      for (const component of feature.shadcnComponents) {
        const componentPath = path.join(
          projectRoot,
          "components/ui",
          `${component}.tsx`,
        );
        if (!fs.existsSync(componentPath)) {
          console.log(chalk.cyan(`\n🎨 Adding UI component: ${component}...`));
          try {
            execSync(`npx shadcn@latest add ${component}`, {
              stdio: "inherit",
              cwd: projectRoot,
            });
          } catch {
            console.log(
              chalk.yellow(`\n⚠  Failed to add ${component} automatically`),
            );
            console.log(
              chalk.gray(`   Run manually: npx shadcn@latest add ${component}`),
            );
          }
        }
      }
    }
    // 4. Write files to project
    spinner.text = "Creating files...";
    let createdCount = 0;
    let skippedCount = 0;

    for (const file of feature.files) {
      const targetRelative = resolveTargetPath(file.path, feature.slug);
      const targetAbsolute = path.join(projectRoot, targetRelative);

      // Handle schema.prisma merge
      if (
        targetRelative === "prisma/schema.prisma" &&
        fs.existsSync(targetAbsolute)
      ) {
        const existing = fs.readFileSync(targetAbsolute, "utf-8");
        if (!existing.includes(`model ${feature.name}`)) {
          // Extract only the model block(s) from the incoming schema
          const modelBlocks =
            file.content.match(/model\s+\w+\s*\{[^}]*\}/gs) ?? [];
          if (modelBlocks.length > 0) {
            fs.appendFileSync(
              targetAbsolute,
              "\n" + modelBlocks.join("\n\n") + "\n",
            );
            console.log(chalk.green(`  ✓ prisma/schema.prisma (model merged)`));
          }
        } else {
          console.log(
            chalk.yellow(
              `  ⚠  ${feature.name} model already in schema.prisma, skipping`,
            ),
          );
        }
        continue;
      }

      // Normal file handling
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

    // 5. Prisma db push + generate (only if feature has prisma files)
    if (hasPrismaFiles(feature.files)) {
      // Ensure .env exists
      const envPath = path.join(projectRoot, ".env");
      if (!fs.existsSync(envPath)) {
        fs.writeFileSync(envPath, "DATABASE_URL=\n", "utf-8");
        console.log(chalk.yellow("  ⚠  .env created — add your DATABASE_URL"));
      }

      // Add /generated to .gitignore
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

      const envContent = fs.readFileSync(envPath, "utf-8");
      const hasDbUrl =
        envContent.includes("DATABASE_URL=") &&
        !envContent.includes("DATABASE_URL=\n");

      if (hasDbUrl) {
        // Step 1: db push — create tables in DB
        try {
          spinner.text = "Running prisma db push...";
          execSync(`npx prisma db push`, { stdio: "inherit" });
        } catch {
          console.log(
            chalk.yellow(
              "\n⚠  prisma db push failed (possible DB drift or connection issue)",
            ),
          );
          console.log(chalk.gray(`   Run manually: npx prisma db push`));
        }

        // Step 2: generate — generate typed client into /generated
        try {
          spinner.text = "Running prisma generate...";
          execSync("npx prisma generate", { stdio: "inherit" });
        } catch {
          console.log(chalk.yellow("\n⚠  prisma generate failed"));
          console.log(chalk.gray("   Run manually: npx prisma generate"));
        }
      } else {
        console.log(chalk.yellow("\n⚠  DATABASE_URL is empty in .env"));
        console.log(
          chalk.gray(
            `   Add it, then run: npx prisma db push && npx prisma generate`,
          ),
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
