import eslintPluginAstro from "eslint-plugin-astro";
import globals from "globals";
import tseslint from "typescript-eslint";

export default [
  ...tseslint.configs.recommended,
  ...eslintPluginAstro.configs.recommended,
  {
    files: ["**/*.astro"],
    languageOptions: {
      parserOptions: {
        parser: tseslint.parser,
        extraFileExtensions: [".astro"],
      },
    },
  },
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  { rules: { "no-console": "error" } },
  { files: ["launches/**/*.mjs"], rules: { "no-console": "off" } },
  {
    // The popup loads these classic scripts in sequence. popup.js calls convert.
    files: ["public/hami/extension/cipher.js"],
    languageOptions: { sourceType: "script" },
    rules: { "@typescript-eslint/no-unused-vars": ["error", { varsIgnorePattern: "^convert$" }] },
  },
  { ignores: [".chat-assets/**", "**/.rehearsal/**", "launch-output/**", "public/hami/live.mjs", "**/dist/**", "**/.astro/**", "public/pagefind/**"] },
];
