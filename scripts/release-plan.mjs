// Prints the apps whose package.json version has no release tag yet, as JSON:
//   [{ "app": "lobby", "dir": "apps/lobby", "version": "0.2.0", "tag": "lobby-v0.2.0", "previous": "lobby-v0.1.0" }]
// The release workflow builds, deploys and tags exactly these apps.
// Needs the tags fetched (actions/checkout with fetch-depth: 0).
import { execFileSync } from "node:child_process";
import { listApps, SEMVER } from "./apps.mjs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const tagExists = (tag) => git("tag", "--list", tag) === tag;

const plan = [];
for (const a of listApps()) {
  if (!SEMVER.test(a.version ?? "")) {
    console.error(`${a.dir}/package.json: version "${a.version}" is not x.y.z`);
    process.exit(1);
  }
  if (tagExists(a.tag)) continue;
  const previous = git("tag", "--list", `${a.app}-v*`, "--sort=-v:refname").split("\n").filter(Boolean)[0] ?? "";
  plan.push({ app: a.app, dir: a.dir, version: a.version, tag: a.tag, previous });
}
console.log(JSON.stringify(plan));
