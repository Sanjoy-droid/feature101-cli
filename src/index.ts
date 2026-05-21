#!/usr/bin/env node

import { Command } from "commander";
import { addFeature } from "./commands/add.js";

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

program.parse(process.argv);
