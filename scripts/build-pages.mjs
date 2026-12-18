import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(rootDir, "dist-pages");
const siteDir = resolve(rootDir, "site");
const magnifierDistDir = resolve(rootDir, "page-magnifier/packages/web/dist");
const customDomain = "tools.xxx794665.party";

if (!existsSync(magnifierDistDir)) {
  throw new Error(
    `Missing build output at ${magnifierDistDir}. Run "pnpm build:magnifier" first.`,
  );
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// 1. Copy root homepage
cpSync(siteDir, outDir, { recursive: true });

// 2. Mount page-magnifier at /page-magnifier/
cpSync(magnifierDistDir, resolve(outDir, "page-magnifier"), {
  recursive: true,
});

// 3. GitHub Pages metadata (CNAME + disable Jekyll processing)
writeFileSync(resolve(outDir, "CNAME"), `${customDomain}\n`, "utf8");
writeFileSync(resolve(outDir, ".nojekyll"), "", "utf8");

const requiredFiles = [
  resolve(outDir, "index.html"),
  resolve(outDir, "page-magnifier/index.html"),
  resolve(outDir, "CNAME"),
  resolve(outDir, ".nojekyll"),
];

for (const file of requiredFiles) {
  if (!existsSync(file)) {
    throw new Error(`Expected GitHub Pages output file is missing: ${file}`);
  }
}

console.log(`Built GitHub Pages bundle at ${outDir} (CNAME: ${customDomain})`);
