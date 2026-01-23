import path from "path";

export function getTemplatesPath(): string {
  return path.join(__dirname, "../../templates");
}

export function getCurrentDir(): string {
  return process.cwd();
}
