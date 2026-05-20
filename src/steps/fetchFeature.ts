import { c } from "../utils/theme.js";
import chalk from "chalk";
import { BASE_URL, getLicenseKey } from "../utils/helpers.js";
import type { FeatureData, FeatureErrorResponse } from "../types/feature.js";

export async function fetchFeature(featureName: string): Promise<FeatureData> {
  // 1. Try the public registry JSON first (free features, no key needed)
  let response = await fetch(`${BASE_URL}/registry/${featureName}.json`);

  // 2. Fall back to the authenticated API endpoint
  if (response.status === 404) {
    const key = getLicenseKey();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (key) headers["x-feature101-key"] = key;

    response = await fetch(`${BASE_URL}/api/features/${featureName}`, {
      headers,
    });
  }

  if (!response.ok) {
    handleFetchError(response, featureName);
  }

  return (await response.json()) as FeatureData;
}

function handleFetchError(response: Response, featureName: string): never {
  if (response.status === 403) {
    // Async body read isn't possible in a sync helper — caller handles this
    console.log(c.error(`\n✗ Feature "${featureName}" requires a Pro key.`));
    console.log(c.url(`\n  Get Pro access → https://feature101.xyz/pricing`));
    console.log(
      c.muted(
        `\n  Already have a key? Add it to your .env:\n  FEATURE101_KEY=feat101_...`,
      ),
    );
  } else if (response.status === 404) {
    console.log(c.error(`\n✗ Feature "${featureName}" not found.`));
    console.log(
      c.url(
        `\n  Browse available features → ${chalk.cyan("https://feature101.xyz/features")}`,
      ),
    );
  } else {
    console.log(
      chalk.red(
        `\n✗ Unexpected error: HTTP ${response.status} ${response.statusText}`,
      ),
    );
  }
  process.exit(1);
}
