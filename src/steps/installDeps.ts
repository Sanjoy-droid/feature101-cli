import { c } from "../utils/theme.js";
import { execSync } from "child_process";
import type { PmCommands } from "../utils/helpers.js";
import type { FeatureData } from "../types/feature.js";

export function installDependencies(
  feature: FeatureData,
  pmCmds: PmCommands,
): void {
  if (feature.dependencies.length > 0) {
    console.log(
      c.primary(
        `\n📦 Installing dependencies (${feature.dependencies.join(", ")})...`,
      ),
    );
    execSync(pmCmds.install(feature.dependencies), { stdio: "inherit" });
  }

  if (feature.devDependencies && feature.devDependencies.length > 0) {
    console.log(
      c.secondary(
        `\n📦 Installing devDependencies (${feature.devDependencies.join(", ")})...`,
      ),
    );
    execSync(pmCmds.installDev(feature.devDependencies), { stdio: "inherit" });
  }
}

export function installShadcnComponents(
  feature: FeatureData,
  pmCmds: PmCommands,
  projectRoot: string,
): void {
  if (!feature.shadcnComponents || feature.shadcnComponents.length === 0)
    return;

  const components = feature.shadcnComponents.join(" ");
  console.log(
    c.primary(`\n🎨 Installing shadcn components (${components})...`),
  );
  execSync(pmCmds.dlx(`shadcn@latest add ${components}`), {
    stdio: "inherit",
    cwd: projectRoot,
  });
}
