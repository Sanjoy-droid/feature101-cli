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
  const spinner = ora(`Fetching ${featureName}...`).start();
  const pm = detectPackageManager();
  const pmCmds = getPmCommands(pm);

  try {
    // 1. Fetch feature metadata + files from registry/API
    const feature = await fetchFeature(featureName);
    spinner.stop();

    const projectRoot = getCurrentDir();

    // 2. Read features.json — init if missing, warn if malformed
    const featuresJson = await readFeaturesJson(projectRoot);

    // 3. Check if already installed
    if (hasSlug(featuresJson, feature.slug) && !opts.force) {
      console.log(
        c.warning(`⚠ ${feature.name} is already installed in this project.`),
      );
      console.log(c.muted(`  Run with --force to reinstall.`));
      process.exit(0);
    }

    // 4. Install runtime + dev dependencies (skips already-present deps)
    installDependencies(feature, pmCmds, projectRoot);

    // 5. Install declared shadcn/ui components
    installShadcnComponents(feature, pmCmds, projectRoot);

    // 6. Write files (merge prisma schema, skip existing)
    console.log(c.primary("\n📁 Writing files..."));
    const { createdCount, skippedCount } = await writeFiles(
      feature,
      projectRoot,
    );

    // 7. prisma generate — MUST run before installCommands (client must exist)
    if (hasPrismaFiles(feature.files)) {
      setupPrismaEnv(projectRoot);
      runPrismaGenerate(pmCmds, projectRoot);
    }

    // 8. PM-specific installCommands (e.g. better-auth CLI setup)
    runInstallCommands(feature, pm, projectRoot);

    // 9. prisma migrate dev
    const hasInstallCmds = (feature.installCommands?.[pm]?.length ?? 0) > 0;
    runPrismaMigrate(feature, pmCmds, projectRoot, hasInstallCmds);

    // 10. Record install in features.json
    await writeFeaturesJson(projectRoot, featuresJson, feature.slug);

    // 11. Done
    spinner.succeed(
      c.success(
        `${feature.name} added! (${createdCount} file${createdCount !== 1 ? "s" : ""} created` +
          (skippedCount > 0 ? `, ${skippedCount} skipped` : "") +
          ")",
      ),
    );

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
        c.error(`\n✗ Could not reach ${BASE_URL} — is the server running?`),
      );
    } else {
      console.error(error);
    }
    process.exit(1);
  }
}
