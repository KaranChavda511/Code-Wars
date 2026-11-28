// eslint.config.js — backend lint (ESLint 10 flat config).
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";

export default defineConfig([
  globalIgnores(["node_modules", "logs", "coverage"]),
  {
    files: ["**/*.js"],
    extends: [js.configs.recommended],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      "no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      eqeqeq: ["error", "always", { null: "ignore" }],
      "prefer-const": "error",
      "no-var": "error",
      "object-shorthand": "error",
      // Logging goes through utils/logger.js (winston); console is only for fatal startup errors.
      "no-console": ["error", { allow: ["error"] }],
    },
  },
  {
    // The vendored shim keeps the original package's CommonJS style.
    files: ["shims/**/*.js"],
    languageOptions: { sourceType: "commonjs" },
    rules: { "no-var": "off", "object-shorthand": "off" },
  },
]);
