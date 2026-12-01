// Lists the apps in apps/* with their release info. Shared by the release scripts.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
export const SEMVER = /^\d+\.\d+\.\d+$/;

export function listApps() {
  const dir = path.join(ROOT, "apps");
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(dir, d.name, "package.json")))
    .map((d) => {
      const pkg = JSON.parse(fs.readFileSync(path.join(dir, d.name, "package.json"), "utf8"));
      return { app: d.name, dir: `apps/${d.name}`, name: pkg.name, version: pkg.version, tag: `${d.name}-v${pkg.version}` };
    });
}
