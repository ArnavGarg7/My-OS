import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";

// Load the monorepo-root .env so server routes get DATABASE_URL etc. under
// `next dev` / `next start` (Next only auto-loads .env from the app directory).
const rootEnv = join(process.cwd(), "..", "..", ".env");
if (existsSync(rootEnv) && typeof process.loadEnvFile === "function") {
  process.loadEnvFile(rootEnv);
}

// Standalone output for the Docker runtime image (infra/Dockerfile.web) only —
// the trace step symlinks node_modules, which Windows blocks (EPERM); local/CI
// builds don't need it. Applied via conditional spread to satisfy
// exactOptionalPropertyTypes (the `output` key is optional, not `| undefined`).
const standalone =
  process.env.MYOS_BUILD_STANDALONE === "1" ? { output: "standalone" as const } : {};

/**
 * Pages taken out of the menu to keep the app small. Their code and data are still here: to bring one
 * back, remove its line and add it to `lib/shell/nav.ts`.
 */
const RETIRED: Record<string, string> = {
  "/adaptation": "/today",
  "/ai": "/ai/settings",
  "/autopilot": "/automation",
  "/collaboration": "/today",
  "/command-center": "/today",
  "/orchestration": "/today",
  "/prediction": "/analytics",
  "/signals": "/today",
};

const config: NextConfig = {
  // Temporary redirects, so browsers don't remember them if a page comes back.
  redirects: async () =>
    Object.entries(RETIRED).map(([source, destination]) => ({
      source,
      destination,
      permanent: false,
    })),
  reactStrictMode: true,
  // Workspace packages export TypeScript source and are transpiled by Next.
  transpilePackages: ["@myos/ui", "@myos/shared", "@myos/core", "@myos/db", "@myos/ai"],
  // Linting is run separately via `turbo run lint` (do not block the build on it).
  eslint: { ignoreDuringBuilds: true },
  ...standalone,
};

export default config;
