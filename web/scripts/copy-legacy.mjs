// Builds the vanilla Redline app (repo root build.mjs → ../dist) and copies it to dist/legacy, so pages
// not yet rebuilt in React are served at /legacy/ from the same deployment.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.resolve(here, "..");
const root = path.resolve(web, "..");

execFileSync(process.execPath, [path.join(root, "build.mjs")], { cwd: root, stdio: "inherit" });
const from = path.join(root, "dist");
const to = path.join(web, "dist", "legacy");
if (!existsSync(from)) throw new Error("Vanilla build did not produce ../dist");
rmSync(to, { recursive: true, force: true });
cpSync(from, to, { recursive: true });
console.log(`Copied vanilla Redline to ${path.relative(web, to)}`);
