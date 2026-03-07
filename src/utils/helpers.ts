export const BASE_URL =
  process.env.FEATURE101_BASE_URL ?? "https://feature101.xyz";

export function getCurrentDir(): string {
  return process.cwd();
}
