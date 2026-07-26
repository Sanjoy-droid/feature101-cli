import { c } from "../utils/theme.js";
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
    await handleFetchError(response, featureName);
  }

  return (await response.json()) as FeatureData;
}

async function handleFetchError(
  response: Response,
  featureName: string,
): Promise<never> {
  let body: FeatureErrorResponse | null = null;
  try {
    body = (await response.json()) as FeatureErrorResponse;
  } catch {
    // body wasn't valid JSON — fall back to generic messages below
  }

  if (response.status === 403) {
    console.log(
      c.error(
        `\n✗ ${body?.error ?? `Feature "${featureName}" requires a Pro key.`}`,
      ),
    );
    console.log(
      c.url(
        `\n  Get Pro access → ${body?.upgrade ?? "https://www.feature101.dev/pricing"}`,
      ),
    );
    console.log(
      c.muted(
        `\n  Already have a key? Add it to your .env:\n  FEATURE101_KEY=feat101_...`,
      ),
    );
  } else if (response.status === 404) {
    console.log(
      c.error(`\n✗ ${body?.error ?? `Feature "${featureName}" not found.`}`),
    );
    console.log(
      c.url(
        `\n  Browse available features → https://www.feature101.dev/features`,
      ),
    );
  } else {
    console.log(
      c.error(
        `\n✗ Unexpected error: HTTP ${response.status} ${response.statusText}`,
      ),
    );
  }
  process.exit(1);
}
