#!/usr/bin/env node
import path from "path";
import fs from "fs-extra";
import { Command } from "commander";
import { addFeature } from "./commands/add.js";
import { getCurrentDir } from "./utils/helpers.js";
import { c } from "./utils/theme.js";

const program = new Command();

program
  .name("feature101")
  .description("Add production-ready features to your Next.js app")
  .version("0.1.0");

program
  .command("add <feature>")
  .description("Add a feature to your project")
  .option("--force", "Reinstall even if already installed")
  .action(async (feature: string, opts: { force?: boolean }) => {
    await addFeature(feature, opts);
  });

program
  .command("init")
  .description("Scaffold Prisma, auth, and shadcn/ui infrastructure")
  .option("--force", "Re-run even if already initialized")
  .action(async (opts: { force?: boolean }) => {
    const projectRoot = getCurrentDir();
    const featuresJsonPath = path.join(projectRoot, "features.json");

    if (fs.existsSync(featuresJsonPath) && !opts.force) {
      console.log(
        c.success("✓ Project already initialized (features.json found)"),
      );
      console.log(
        c.muted("  Run `npx feature101 add <slug>` to add a feature."),
      );
      process.exit(0);
    }

    await addFeature("init", opts);
  });

program.parse(process.argv);
