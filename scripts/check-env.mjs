// The repo is public: no env file in it may hold a readable secret. Looks at
// every env file git tracks or would add. Never prints a value.
//   node scripts/check-env.mjs
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";

const git = (args, cwd) => execFileSync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const root = git(["rev-parse", "--show-toplevel"]).trim();

const ENV_FILE = /^(\.env(\..*)?|\.dev\.vars.*|.*\.env)$/i;
// Files that only belong on this machine, even if their values are encrypted.
const LOCAL_ONLY = /^(\.env\.keys.*|\.env\.local|\.dev\.vars)$/i;
// Public by design. VITE_* values are printed into the built site for anyone to
// read, so a secret must NEVER get a VITE_ name: this check will not catch it.
const isPublic = (name, value) =>
  name.startsWith("VITE_") ||
  // Only a real public key may sit under this name.
  (/^DOTENV_PUBLIC_KEY(_[A-Z0-9_]+)?$/.test(name) && /^(0[23][0-9a-f]{64}|04[0-9a-f]{128})$/i.test(value));
// A commented-out assignment: `NAME=value` right after the # marks.
const COMMENTED = /^[#\s]*(?:export\s+)?([A-Za-z_][\w.-]*)[^\S\n]*=(.*)$/;
const PRIVATE_KEY_BLOCK = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY/;
const ENCRYPTED = /^encrypted:[A-Za-z0-9+/]+={0,2}$/;
// One assignment, the way dotenv reads it: optional `export`, `=` or `: `, and
// quoted values that may run over several lines.
const ASSIGNMENT =
  /^[^\S\n]*(?:export\s+)?([\w.-]+)(?:\s*=[^\S\n]*|:[^\S\n]+)('(?:\\'|[^'])*'|"(?:\\"|[^"])*"|`(?:\\`|[^`])*`|[^#\n]*)[^\S\n]*(#.*)?$/gm;

let bad = 0;
const fail = (file, line, message) => {
  console.error(`::error file=${file}${line ? `,line=${line}` : ""}::${file}${line ? `:${line}` : ""}: ${message}`);
  bad = 1;
};

const unquote = (raw) => {
  const value = raw.trim();
  return /^(['"`])[\s\S]*\1$/.test(value) ? value.slice(1, -1) : value;
};

// After an empty value, one word with no spaces (`NAME= # abc123`) is taken for a
// hidden value; a remark of two words or more (`# set this in production`) is not.
const looksHidden = (comment) => /^\S+$/.test(comment.replace(/^[#\s]+/, "").trimEnd());

// The name of a readable value that a comment holds, or undefined.
const commentedSecret = (comment) => {
  const [, name, rest] = comment.match(COMMENTED) ?? [];
  if (!name) return;
  const [, quoted, bare, tail = ""] = rest.trim().match(/^(?:(["'`].*?["'`])|([^#]*?))(\s*#.*)?$/) ?? [];
  const value = unquote(quoted ?? bare ?? rest);
  if (value && !isPublic(name, value) && !ENCRYPTED.test(value)) return name;
  if (!value && !isPublic(name, value) && looksHidden(tail)) return name;
  return commentedSecret(tail.replace(/^[#\s]+/, ""));
};

const files = git(["ls-files", "-z", "-c", "-o", "--exclude-standard"], root)
  .split("\0")
  .filter((f) => f && ENV_FILE.test(basename(f)) && existsSync(join(root, f)));

for (const file of new Set(files)) {
  if (LOCAL_ONLY.test(basename(file))) {
    fail(file, 0, `this file stays on your machine. Add it to .gitignore, and if git already tracks it, run: git rm --cached ${file} (then replace any key or secret that was pushed).`);
    continue;
  }

  const src = readFileSync(join(root, file), "utf8").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const lineAt = (i) => src.slice(0, i).split("\n").length;

  const checkComment = (comment, line) => {
    const name = commentedSecret(comment);
    if (name) fail(file, line, `a comment holds a readable value for ${name}. Delete it; comments are pushed too. A value that was already pushed is public: replace it.`);
  };

  const block = src.search(PRIVATE_KEY_BLOCK);
  if (block >= 0) fail(file, lineAt(block), "a private key block is readable here. Remove it, or encrypt it as a value. A key that was already pushed is public: replace it.");

  // Whatever is left once assignments are blanked out must be blank or a comment.
  const rest = src.replace(ASSIGNMENT, (match, name, raw, comment, offset) => {
    const value = unquote(raw);
    if (comment) checkComment(comment, lineAt(offset + match.length));
    // `NAME=#abc` reads as empty, but the text is still there for anyone to see.
    const hidden = !value && comment && (/[=:]$/.test(match.slice(0, -comment.length)) || looksHidden(comment));
    if ((value || hidden) && !isPublic(name, value) && !ENCRYPTED.test(value)) {
      fail(file, lineAt(offset), `${name} has a readable value. Encrypt it: pnpm exec dotenvx encrypt -f ${basename(file)} -k ${name} (run in the file's folder). A value that was already pushed is public: replace it.`);
    }
    return match.replace(/[^\n]/g, " ");
  });
  rest.split("\n").forEach((text, i) => {
    if (text.trim().startsWith("#")) {
      checkComment(text.trim(), i + 1);
    } else if (text.trim()) {
      fail(file, i + 1, "this line is not NAME=value or a comment, so it cannot be checked. Remove it, or quote the whole value and encrypt it.");
    }
  });
}

if (!bad) console.log(`env check: ${new Set(files).size} file(s), no readable secrets`);
process.exit(bad);
