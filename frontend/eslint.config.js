// Lint rules for the frontend. The import zones at the bottom enforce the layout in
// docs/CONVENTIONS.md: shared code -> features -> app, and features never import each other.
import { readdirSync } from "node:fs";

import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";
import tseslint from "typescript-eslint";

const SHARED = ["components", "config", "hooks", "lib", "styles", "testing", "types", "utils"];
// Read from disk, so a new feature folder gets its rules without editing this file.
const FEATURES = readdirSync(new URL("./src/features", import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const NO_CLIMBING = {
  group: ["../*"],
  message: "Import from outside this folder with @/, not ../",
};
// Each folder's rule replaces the general one, so it repeats the ../ ban.
const restrict = (groups, message) => ({
  "no-restricted-imports": ["error", { patterns: [NO_CLIMBING, { group: groups, message }] }],
});

export default defineConfig([
  globalIgnores(["dist", "designs", "node_modules"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat["recommended-latest"],
      reactRefresh.configs.vite,
    ],
    languageOptions: { globals: globals.browser },
    rules: {
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      // Relative imports may not climb out of their folder: use the @/ alias instead.
      "no-restricted-imports": ["error", { patterns: [NO_CLIMBING] }],
    },
  },
  {
    files: SHARED.map((folder) => `src/${folder}/**`),
    rules: restrict(
      ["@/features/**", "@/app/**"],
      "Shared code can't import a feature or the app. Move what both need into a shared folder.",
    ),
  },
  ...FEATURES.map((feature) => ({
    files: [`src/features/${feature}/**`],
    rules: restrict(
      ["@/app/**", ...FEATURES.filter((f) => f !== feature).map((f) => `@/features/${f}/**`)],
      "A feature imports only shared code and itself. Put features together in src/app/routes/.",
    ),
  })),
  {
    files: ["*.{js,ts}"],
    languageOptions: { globals: globals.node },
  },
]);
