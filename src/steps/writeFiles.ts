import fs from "fs-extra";
import path from "path";
import type { FeatureData, FeatureFile } from "../types/feature.js";
import { resolveTargetPath } from "../utils/path.js";
import { c } from "../utils/theme.js";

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
      console.log(c.warning(`  ⚠  ${targetRelative} already exists, skipping`));
      skippedCount++;
      continue;
    }

    fs.ensureDirSync(path.dirname(targetAbsolute));
    await writeFile(file, targetAbsolute);

    console.log(c.success(`  ✓ ${targetRelative}`));
    createdCount++;
  }

  return { createdCount, skippedCount };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function mergePrismaSchema(file: FeatureFile, targetAbsolute: string): void {
  const incoming = file.content ?? "";

  const datasourceMatch = incoming.match(/datasource\s+\w+\s*\{[^}]*\}/s);
  if (!datasourceMatch) return;

  const tail = incoming
    .slice(incoming.indexOf(datasourceMatch[0]) + datasourceMatch[0].length)
    .trim();

  if (!tail) return;

  const existing = fs.readFileSync(targetAbsolute, "utf-8");

  const firstBlockName = tail.match(/^(?!\/\/)\s*(model|enum|type)\s+(\w+)/m);
  if (
    firstBlockName &&
    existing.includes(`${firstBlockName[1]} ${firstBlockName[2]}`)
  ) {
    console.log(
      c.warning(` ⚠ schema already contains ${firstBlockName[2]}, skipping`),
    );
    return;
  }

  fs.writeFileSync(targetAbsolute, existing + "\n" + tail + "\n");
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
