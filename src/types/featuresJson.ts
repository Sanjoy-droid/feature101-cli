export interface InstalledFeature {
  slug: string;
  installedAt: string; // ISO 8601
}

export interface FeaturesJson {
  $schema: string;
  version: "1";
  installedFeatures: InstalledFeature[];
}
