import { execSync } from "child_process";
import type { PackageManager } from "../utils/helpers.js";
import type { FeatureData } from "../types/feature.js";
import { c } from "../utils/theme.js";

export function runInstallCommands(
  feature: FeatureData,
  pm: PackageManager,
  projectRoot: string,
): void {
  const cmds = feature.installCommands?.[pm] ?? [];
  if (cmds.length === 0) return;

  for (const cmd of cmds) {
    console.log(c.primary(`\n⚙️  Running: ${cmd}`));
    try {
      execSync(cmd, { stdio: "inherit", cwd: projectRoot });
    } catch {
      console.log(c.error(`\n⚠  Command failed: ${cmd}`));
      console.log(c.warning(`   Run manually: ${cmd}`));
    }
  }
}
