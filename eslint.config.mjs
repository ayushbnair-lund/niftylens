import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Each page has its own folder in components/. A page may use the shared folders, but not
// another page's folder, so changing one page can't break another.
const PAGES = ["landing", "home", "research", "company", "companies", "compare", "history", "evals", "methodology"];
const SHARED = ["shared", "charts", "shell"];

const keepOut = (folder, others) => ({
  files: [`components/${folder}/**/*.{ts,tsx}`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            group: others.map((other) => `@/components/${other}/*`),
            message: "This belongs to another page. If both pages need it, move it to components/shared.",
          },
        ],
      },
    ],
  },
});

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...PAGES.map((page) => keepOut(page, PAGES.filter((other) => other !== page))),
  ...SHARED.map((folder) => keepOut(folder, PAGES)),
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Python packages, not our code:
    ".venv/**",
  ]),
]);

export default eslintConfig;
