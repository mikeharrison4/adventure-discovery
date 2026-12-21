import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

// Node by default. Component tests opt in with a `@jest-environment jsdom` docblock.
export default createJestConfig({
  testEnvironment: "node",
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  // next/jest rewrites `@/` imports at compile time, but not the strings passed to jest.mock().
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
});
