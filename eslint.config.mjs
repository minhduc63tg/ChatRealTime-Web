import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Dữ liệu thô từ backend được chuẩn hóa ở src/shared/mappers.ts; `any` chỉ nằm ở ranh giới API.
      "@typescript-eslint/no-explicit-any": "off",
      // Các effect cố ý đặt state sau khi mount (giờ tương đối sau hydrate, đọc theme/cookie từ DOM).
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
