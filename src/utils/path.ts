import type { FeatureFile } from "../types/feature.js";

export const ROOT_LEVEL_PREFIXES = [
  "lib/",
  "prisma/",
  "prisma.config.ts",
  "app/",
  "proxy.ts",
  "public/",
  ".env.example",
];

export function resolveTargetPath(filePath: string, slug: string): string {
  const isShared = ROOT_LEVEL_PREFIXES.some((prefix) =>
    filePath.startsWith(prefix),
  );
  return isShared ? filePath : `features/${slug}/${filePath}`;
}

export function hasPrismaFiles(files: FeatureFile[]): boolean {
  return files.some(
    (f) => f.path.startsWith("prisma/") || f.path === "prisma.config.ts",
  );
}
