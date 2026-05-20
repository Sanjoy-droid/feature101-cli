import fs from "fs-extra";
import path from "path";
import chalk from "chalk";
import type { FeatureData, FeatureFile } from "../types/feature.js";
import { resolveTargetPath } from "../utils/path.js";

export interface WriteResult {
  createdCount: number;
  skippedCount: number;
}

export async function writeFiles(
  feature: FeatureData,
  projectRoot: string,
): Promise<WriteResult> {
  let createdCount = 0;
  let skippedCount = 0;

  for (const file of feature.files) {
    const targetRelative = resolveTargetPath(file.path, feature.slug);
    const targetAbsolute = path.join(projectRoot, targetRelative);

    if (
      targetRelative === "prisma/schema.prisma" &&
      fs.existsSync(targetAbsolute)
    ) {
      mergePrismaSchema(file, targetAbsolute);
      continue;
    }

    if (fs.existsSync(targetAbsolute)) {
      console.log(
        chalk.yellow(`  ⚠  ${targetRelative} already exists, skipping`),
      );
      skippedCount++;
      continue;
    }

    fs.ensureDirSync(path.dirname(targetAbsolute));
    await writeFile(file, targetAbsolute);

    console.log(chalk.green(`  ✓ ${targetRelative}`));
    createdCount++;
  }

  return { createdCount, skippedCount };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function mergePrismaSchema(file: FeatureFile, targetAbsolute: string): void {
  const existing = fs.readFileSync(targetAbsolute, "utf-8");
  const modelBlocks = file.content?.match(/model\s+\w+\s*\{[^}]*\}/gs) ?? [];

  for (const block of modelBlocks) {
    const modelNameMatch = block.match(/model\s+(\w+)\s*\{/);
    if (!modelNameMatch) continue;

    const modelName = modelNameMatch[1];
    if (existing.includes(`model ${modelName}`)) {
      console.log(
        chalk.yellow(
          `  ⚠  model ${modelName} already in schema.prisma, skipping`,
        ),
      );
    } else {
      fs.appendFileSync(targetAbsolute, "\n" + block + "\n");
      console.log(
        chalk.green(`  ✓ model ${modelName} merged into schema.prisma`),
      );
    }
  }
}

async function writeFile(
  file: FeatureFile,
  targetAbsolute: string,
): Promise<void> {
  if (file.encoding === "binary" && file.url) {
    const res = await fetch(file.url);
    if (!res.ok) throw new Error(`Failed to fetch binary file: ${file.url}`);
    const buffer = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(targetAbsolute, buffer);
  } else {
    if (!file.content)
      throw new Error(`Missing content for file: ${file.path}`);
    fs.writeFileSync(targetAbsolute, file.content, "utf-8");
  }
}
