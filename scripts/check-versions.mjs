// Pull requests into main: every app whose files changed (other than Markdown)
// must bump its package.json version, or merging would not release it.
//   node scripts/check-versions.mjs origin/main
import { execFileSync } from "node:child_process";
import { listApps, SEMVER } from "./apps.mjs";

const base = process.argv[2] ?? "origin/main";
const git = (...args) => execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();

const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};

let bad = 0;
for (const a of listApps()) {
  const changed = git("diff", "--name-only", `${base}...HEAD`, "--", a.dir)
    .split("\n")
    .filter((f) => f && !f.endsWith(".md"));
  if (!changed.length) continue;

  let before = null;
  try {
    before = JSON.parse(git("show", `${base}:${a.dir}/package.json`)).version;
  } catch {
    // New app: its first version is its first release.
  }
  if (!SEMVER.test(a.version ?? "")) {
    console.error(`::error::${a.dir}: version "${a.version}" is not x.y.z`);
    bad = 1;
  } else if (before && !newer(a.version, before)) {
    console.error(`::error::${a.dir} changed (${changed.length} file(s)) but its version is still ${a.version}. Bump "version" in ${a.dir}/package.json.`);
    bad = 1;
  } else {
    console.log(`${a.app}: ${before ?? "new"} -> ${a.version} (${changed.length} file(s) changed)`);
  }
}
process.exit(bad);
