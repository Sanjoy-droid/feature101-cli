import type { PackageManager } from "../utils/helpers.js";

export interface FeatureFile {
  path: string;
  content?: string;
  encoding?: "binary"; // only present for binary files
  url?: string; // CDN URL for binary files
}

export interface FeatureData {
  slug: string;
  name: string;
  description: string;
  dependencies: string[];
  devDependencies?: string[];
  shadcnComponents?: string[];
  installCommands?: Record<PackageManager, string[]>;
  postInstall: string[];
  files: FeatureFile[];
}

export interface FeatureErrorResponse {
  error: string;
  upgrade?: string;
}
