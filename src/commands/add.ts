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
import { c } from "../utils/theme.js";

export async function addFeature(featureName: string): Promise<void> {
  const spinner = ora(`Fetching ${featureName}...`).start();
  const pm = detectPackageManager();
  const pmCmds = getPmCommands(pm);

  try {
    // 1. Fetch feature metadata + files from registry/API
    const feature = await fetchFeature(featureName);
    spinner.stop();

    const projectRoot = getCurrentDir();

    // 2. Install runtime + dev dependencies
    installDependencies(feature, pmCmds);

    // 3. Install declared shadcn/ui components
    installShadcnComponents(feature, pmCmds, projectRoot);

    // 4. Write files (merge prisma schema, skip existing)
    console.log(c.primary("\n📁 Writing files..."));
    const { createdCount, skippedCount } = await writeFiles(
      feature,
      projectRoot,
    );

    // 4.5 prisma generate — MUST run before installCommands (client must exist)
    if (hasPrismaFiles(feature.files)) {
      setupPrismaEnv(projectRoot);
      runPrismaGenerate(pmCmds, projectRoot);
    }

    // 4.6 PM-specific installCommands (e.g. better-auth CLI setup)
    runInstallCommands(feature, pm, projectRoot);

    // 5. prisma migrate dev
    const hasInstallCmds = (feature.installCommands?.[pm]?.length ?? 0) > 0;
    runPrismaMigrate(feature, pmCmds, projectRoot, hasInstallCmds);

    // 6. Done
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
