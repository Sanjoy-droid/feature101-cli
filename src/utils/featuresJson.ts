import path from "path";
import fs from "fs-extra";
import { c } from "./theme.js";
import type { FeaturesJson, InstalledFeature } from "../types/featuresJson.js";

const FILENAME = "features.json";
const SCHEMA_URL = "https://www.feature101.dev/schema/features.json";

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

function formatDate(): string {
  return new Date().toLocaleString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export async function writeFeaturesJson(
  projectRoot: string,
  current: FeaturesJson,
  slug: string,
): Promise<void> {
  const filePath = getPath(projectRoot);
  const isNew = !fs.existsSync(filePath);

  const entry: InstalledFeature = {
    slug,
    installedAt: formatDate(),
  };

  const updated: FeaturesJson = {
    ...current,
    installedFeatures: [
      ...current.installedFeatures.filter((f) => f.slug !== slug),
      entry,
    ],
  };

  await fs.writeJson(filePath, updated, { spaces: 2 });

  if (isNew) {
    console.log(c.success(`✓ features.json created`));
  } else {
    console.log(c.success(`✓ features.json updated`));
  }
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
