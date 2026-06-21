import { c } from "../utils/theme.js";
import { execSync } from "child_process";
import path from "path";
import fs from "fs-extra";
import type { PmCommands } from "../utils/helpers.js";
import type { FeatureData } from "../types/feature.js";

export function installDependencies(
  feature: FeatureData,
  pmCmds: PmCommands,
  projectRoot: string,
): void {
  const installed = getInstalledDeps(projectRoot);

  const deps = feature.dependencies.filter((d) => !installed.has(d));
  const devDeps = (feature.devDependencies ?? []).filter(
    (d) => !installed.has(d),
  );

  if (deps.length > 0) {
    console.log(
      c.primary(`\n📦 Installing dependencies (${deps.join(", ")})...`),
    );
    execSync(pmCmds.install(deps), { stdio: "inherit" });
  } else if (feature.dependencies.length > 0) {
    console.log(c.muted(`\n📦 Dependencies already installed — skipping`));
  }

  if (devDeps.length > 0) {
    console.log(
      c.secondary(`\n📦 Installing devDependencies (${devDeps.join(", ")})...`),
    );
    execSync(pmCmds.installDev(devDeps), { stdio: "inherit" });
  } else if ((feature.devDependencies?.length ?? 0) > 0) {
    console.log(c.muted(`\n📦 devDependencies already installed — skipping`));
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
  const hasInit = fs.existsSync(path.join(projectRoot, "components.json"));

  console.log(
    c.primary(`\n🎨 Installing shadcn components (${components})...`),
  );

  if (hasInit) {
    execSync(pmCmds.dlx(`shadcn@latest add ${components}`), {
      stdio: "inherit",
      cwd: projectRoot,
    });
  } else {
    console.log(
      c.muted(
        `   No components.json found — initializing shadcn/ui with Radix + the Vega preset (Lucide icons, Inter font) — feature101 defaults`,
      ),
    );
    execSync(
      pmCmds.dlx(`shadcn@latest init -y -b radix -p vega ${components}`),
      {
        stdio: "inherit",
        cwd: projectRoot,
      },
    );
    console.log(
      c.muted(`   To change your theme, run: npx shadcn@latest apply <code>`),
    );
    console.log(
      c.muted(`   Build a custom preset at: https://ui.shadcn.com/create`),
    );
  }
}

// ─── Internals ────────────────────────────────────────────────────────────────

function getInstalledDeps(projectRoot: string): Set<string> {
  try {
    const pkgPath = path.join(projectRoot, "package.json");
    const pkg = fs.readJsonSync(pkgPath);
    return new Set([
      ...Object.keys(pkg.dependencies ?? {}),
      ...Object.keys(pkg.devDependencies ?? {}),
    ]);
  } catch {
    // No package.json found — install everything, let npm handle it
    return new Set();
  }
}
