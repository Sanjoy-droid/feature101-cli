import path from "path";
import fs from "fs-extra";
import ora from "ora";
import {
  getCurrentDir,
  detectPackageManager,
  getPmCommands,
  BASE_URL,
} from "../utils/helpers.js";
import { fetchFeature } from "../steps/fetchFeature.js";
import {
  installDependencies,
  installShadcnComponents,
} from "../steps/installDeps.js";
import { writeFiles } from "../steps/writeFiles.js";
import {
  setupPrismaEnv,
  runPrismaGenerate,
  runPrismaMigrate,
} from "../steps/runPrisma.js";
import { runInstallCommands } from "../steps/runInstallCmds.js";
import { hasPrismaFiles } from "../utils/path.js";
import {
  readFeaturesJson,
  writeFeaturesJson,
  hasSlug,
} from "../utils/featuresJson.js";
import { c } from "../utils/theme.js";

export async function addFeature(
  featureName: string,
  opts: { force?: boolean },
): Promise<void> {
  const pm = await detectPackageManager();
  const pmCmds = getPmCommands(pm);
  const projectRoot = getCurrentDir();

  // 1. Gate — before any network request
  const pkgPath = path.join(projectRoot, "package.json");
  if (!fs.existsSync(pkgPath)) {
    console.error(
      c.error("\n✗ No package.json found — are you in a project root?"),
    );
    process.exit(1);
  }
  const pkg = fs.readJsonSync(pkgPath);
  const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
  if (!allDeps["next"]) {
    console.error(c.error("\n✗ feature101 only works with Next.js projects."));
    console.log(
      c.muted(
        "  Get started: https://nextjs.org/docs/getting-started/installation",
      ),
    );
    process.exit(1);
  }

  // 2. Now fetch
  const spinner = ora(`Fetching ${featureName}...`).start();

  try {
    const feature = await fetchFeature(featureName);
    spinner.stop();

    // 3. Read features.json — init if missing, warn if malformed
    const featuresJson = await readFeaturesJson(projectRoot);

    // 4. Check if already installed
    if (hasSlug(featuresJson, feature.slug) && !opts.force) {
      console.log(
        c.warning(`⚠ ${feature.name} is already installed in this project.`),
      );
      console.log(c.muted(`  Run with --force to reinstall.`));
      process.exit(0);
    }

    // 5. Install runtime + dev dependencies (skips already-present deps)
    installDependencies(feature, pmCmds, projectRoot);

    // 6. Install declared shadcn/ui components
    installShadcnComponents(feature, pmCmds, projectRoot);

    // 7. Write files (merge prisma schema, skip existing)
    console.log(c.primary("\n📁 Writing files..."));
    const { createdCount, skippedCount } = await writeFiles(
      feature,
      projectRoot,
    );

    const hasPrisma = hasPrismaFiles(feature.files);

    // 8. Env setup must happen before installCommands or generate touch prisma
    if (hasPrisma) {
      setupPrismaEnv(projectRoot);
    }

    // 9. PM-specific installCommands (e.g. better-auth CLI setup)
    //    Runs BEFORE prisma generate
    runInstallCommands(feature, pm, projectRoot);

    // 10. prisma generate — after installCommands, so it picks up any
    //     models installCommands may have written into schema.prisma
    if (hasPrisma) {
      runPrismaGenerate(pmCmds, projectRoot);
    }

    // 11. prisma migrate dev
    runPrismaMigrate(feature, pmCmds, projectRoot);

    // 12. Record install in features.json
    await writeFeaturesJson(projectRoot, featuresJson, feature.slug);

    // 13. Done
    const successMessage =
      feature.slug === "init"
        ? `Project initialized! (${createdCount} file${createdCount !== 1 ? "s" : ""} created` +
          (skippedCount > 0 ? `, ${skippedCount} skipped` : "") +
          ")"
        : `${feature.name} added! (${createdCount} file${createdCount !== 1 ? "s" : ""} created` +
          (skippedCount > 0 ? `, ${skippedCount} skipped` : "") +
          ")";

    spinner.succeed(c.success(successMessage));

    if (feature.postInstall.length > 0) {
      console.log(c.secondary("\n📋 Next steps:"));
      feature.postInstall.forEach((step, i) => {
        console.log(c.muted(`  ${i + 1}. ${step}`));
      });
    }
  } catch (error) {
    spinner.fail(c.error("Failed to add feature"));
    if (error instanceof TypeError && error.message.includes("fetch")) {
      console.error(
        c.error(`\n✗ Could not reach ${BASE_URL}: ${error.message}`),
      );
    } else {
      console.error(error);
    }
    process.exit(1);
  }
}
