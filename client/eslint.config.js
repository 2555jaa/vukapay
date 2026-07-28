import js from "@eslint/js";

export default [
  { ignores: ["dist/**", "node_modules/**", "android/**"] },
  js.configs.recommended,
  {
    rules: {
      "no-unused-vars": "warn",
      "no-undef": "off",
      "no-console": "off",
      "react/prop-types": "off"
    },
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        console: "readonly",
        window: "readonly",
        document: "readonly",
        process: "readonly"
      }
    }
  }
];
