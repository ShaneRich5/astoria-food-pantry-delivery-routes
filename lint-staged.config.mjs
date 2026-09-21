/** @type {import("lint-staged").Configuration} */
const lintStagedConfig = {
  "*.{js,mjs,cjs,ts,tsx}": [
    "eslint --fix --max-warnings=0 --no-warn-ignored",
    "prettier --write",
  ],
  "*.{json,md,css,yml,yaml}": "prettier --write",
  // Type-check the whole project once (not per file) when TS files change;
  // this also catches import paths whose casing doesn't match the file on disk.
  "*.{ts,tsx}": () => "npm run typecheck",
};

export default lintStagedConfig;
