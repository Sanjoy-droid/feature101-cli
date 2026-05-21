import path from "path";
import fs from "fs-extra";
import { c } from "./theme.js";
import type { FeaturesJson, InstalledFeature } from "../types/featuresJson.js";

const FILENAME = "features.json";
const SCHEMA_URL = "https://feature101.xyz/schema/features.json";

function getPath(projectRoot: string): string {
  return path.join(projectRoot, FILENAME);
}

export async function readFeaturesJson(
  projectRoot: string,
): Promise<FeaturesJson> {
  const filePath = getPath(projectRoot);

  if (!fs.existsSync(filePath)) {
    return empty();
  }

  try {
    const data = await fs.readJson(filePath);
    if (!isValid(data)) {
      console.warn(c.warning(`⚠ ${FILENAME} is malformed — treating as empty`));
      return empty();
    }
    return data as FeaturesJson;
  } catch {
    console.warn(
      c.warning(`⚠ Could not parse ${FILENAME} — treating as empty`),
    );
    return empty();
  }
}

export async function writeFeaturesJson(
  projectRoot: string,
  current: FeaturesJson,
  slug: string,
): Promise<void> {
  const filePath = getPath(projectRoot);

  const entry: InstalledFeature = {
    slug,
    installedAt: new Date().toISOString(),
  };

  const updated: FeaturesJson = {
    ...current,
    installedFeatures: [
      ...current.installedFeatures.filter((f) => f.slug !== slug), // dedupe on force
      entry,
    ],
  };

  await fs.writeJson(filePath, updated, { spaces: 2 });
}

export function hasSlug(featuresJson: FeaturesJson, slug: string): boolean {
  return featuresJson.installedFeatures.some((f) => f.slug === slug);
}

// ─── Internals ────────────────────────────────────────────────────────────────

function empty(): FeaturesJson {
  return {
    $schema: SCHEMA_URL,
    version: "1",
    installedFeatures: [],
  };
}

function isValid(data: unknown): boolean {
  return (
    typeof data === "object" &&
    data !== null &&
    "version" in data &&
    "installedFeatures" in data &&
    Array.isArray((data as FeaturesJson).installedFeatures)
  );
}
