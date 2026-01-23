#!/usr/bin/env node

import { Command } from "commander";
import { addFeature } from "./commands/add.js"; // ← Add .js

const program = new Command();

program
  .name("feature101")
  .description("Add production-ready features to your Next.js app")
  .version("0.1.0");

program
  .command("add <feature>")
  .description("Add a feature to your project")
  .action(async (feature: string) => {
    await addFeature(feature);
  });

program.parse(process.argv);
