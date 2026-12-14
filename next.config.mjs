// Fixture builds are isolated from the deployable .next output.
const fixtures = process.env.PIXELDRAG_FIXTURE_BUILD === "1";
export default {
  devIndicators: false,
  ...(fixtures ? { distDir: ".next-fixtures" } : {}),
  env: { NEXT_PUBLIC_PIXELDRAG_TEST_FIXTURES: fixtures ? "1" : "0" },
};
