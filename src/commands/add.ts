import fs from "fs-extra";
import path from "path";
import chalk from "chalk";
import ora from "ora";
import { execSync } from "child_process";
import { getCurrentDir, BASE_URL } from "../utils/helpers.js";

interface FeatureFile {
  path: string; // relative path from API (e.g. "components/LikeButton.tsx", "lib/db.ts")
  content: string;
}

interface FeatureData {
  slug: string;
  name: string;
  description: string;
  dependencies: string[];
  postInstall: string[];
  files: FeatureFile[];
}

// Files that live at the project root level, not inside features/<slug>/
const ROOT_LEVEL_PREFIXES = ["lib/", "types/"];

/**
 * Map an API file path to its final destination in the user's project.
 *
 * API paths (after .txt stripped):
 *   components/LikeButton.tsx  →  features/like/components/LikeButton.tsx
 *   like.actions.tsx           →  features/like/like.actions.tsx
 *   index.ts                   →  features/like/index.ts
 *   lib/db.ts                  →  lib/db.ts           (project root, shared)
 *   types/global.d.ts          →  types/global.d.ts   (project root, shared)
 */
function resolveTargetPath(filePath: string, slug: string): string {
  const isShared = ROOT_LEVEL_PREFIXES.some((prefix) =>
    filePath.startsWith(prefix),
  );
  return isShared ? filePath : `features/${slug}/${filePath}`;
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

    // 2. Install npm dependencies
    if (feature.dependencies.length > 0) {
      spinner.text = `Installing dependencies (${feature.dependencies.join(", ")})...`;
      execSync(`npm install ${feature.dependencies.join(" ")}`, {
        stdio: "inherit",
      });
    }

    // 3. Write files to project
    spinner.text = "Creating files...";
    const projectRoot = getCurrentDir();
    let createdCount = 0;
    let skippedCount = 0;

    for (const file of feature.files) {
      const targetRelative = resolveTargetPath(file.path, feature.slug);
      const targetAbsolute = path.join(projectRoot, targetRelative);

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

    // 4. Done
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
        chalk.red(
          "\n✗ Could not reach feature101.xyz — check your internet connection.",
        ),
      );
    } else {
      console.error(error);
    }
    process.exit(1);
  }
}
