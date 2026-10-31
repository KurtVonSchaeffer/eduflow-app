import path from "node:path";
import { defineConfig } from "vitest/config";

const resolve = {
  alias: {
    "server-only": path.resolve(__dirname, "tests/unit/stubs/server-only.ts"),
    "@": path.resolve(__dirname, "src"),
  },
};

export default defineConfig({
  resolve,
  test: {
    projects: [
      { resolve, test: { name: "node", environment: "node", include: ["tests/unit/**/*.test.ts"] } },
      {
        resolve,
        esbuild: { jsx: "automatic" },
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["tests/unit/**/*.test.tsx"],
          setupFiles: ["tests/unit/setup-dom.ts"],
        },
      },
    ],
  },
});
