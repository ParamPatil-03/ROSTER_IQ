import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const root = process.cwd();

function run(cmd, label) {
  console.log(`\n[preflight] ${label}...`);
  execSync(cmd, { stdio: "inherit", cwd: root });
}

// 1. Check .env.example & LICENSE exist
for (const file of [".env.example", "LICENSE"]) {
  if (!fs.existsSync(path.join(root, file))) {
    throw new Error(`${file} is missing`);
  }
}
console.log("[preflight] .env.example and LICENSE present");

// 2. Check no tracked .env files
try {
  const tracked = execSync("git ls-files .env .env.local .env.production", {
    cwd: root,
    encoding: "utf8",
  }).trim();
  if (tracked.length > 0) {
    throw new Error(`Tracked secret env file(s) detected: ${tracked}`);
  }
  console.log("[preflight] No tracked .env files");
} catch (err) {
  if (err && err.message && err.message.includes("Tracked secret")) throw err;
  console.log("[preflight] git ls-files skipped (not a git worktree or no tracked env)");
}

// 3. Check Node major version matches .nvmrc
const nvmrcPath = path.join(root, ".nvmrc");
if (fs.existsSync(nvmrcPath)) {
  const expectedMajor = parseInt(fs.readFileSync(nvmrcPath, "utf8").trim().replace(/^v/, ""), 10);
  const actualMajor = parseInt(process.versions.node.split(".")[0], 10);
  if (actualMajor < expectedMajor) {
    throw new Error(`Node ${expectedMajor}+ required (.nvmrc), found ${process.versions.node}`);
  }
  console.log(`[preflight] Node v${process.versions.node} satisfies .nvmrc (${expectedMajor})`);
}

// 4. TypeScript, Lint, Unit tests, Production Build, Audit
run("npx tsc --noEmit", "TypeScript typecheck");
run("npm run lint", "ESLint");
run("npm test", "Vitest unit & property tests");
run("npm audit --omit=dev --audit-level=critical", "Production dependency audit (critical)");
run("npm run build", "Next.js production build");

// 5. Verify no server secret variable names leaked into client static chunks
const staticDir = path.join(root, ".next", "static");
if (fs.existsSync(staticDir)) {
  const stack = [staticDir];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name.endsWith(".js")) {
        const text = fs.readFileSync(full, "utf8");
        if (text.includes("SUPABASE_SERVICE_ROLE_KEY") || text.includes("sb_secret_")) {
          throw new Error(`Client bundle secret leak detected in ${full}`);
        }
      }
    }
  }
  console.log("[preflight] Zero secret references in .next/static/**/*.js");
}

console.log("\n[preflight] ALL CHECKS PASSED.");
