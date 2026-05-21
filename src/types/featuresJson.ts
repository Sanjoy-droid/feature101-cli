export interface InstalledFeature {
  slug: string;
  installedAt: string; // "May 21, 2026 at 11:30 AM"
}

export interface FeaturesJson {
  $schema: string;
  version: "1";
  installedFeatures: InstalledFeature[];
}
