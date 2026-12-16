// Only the graphics and KD300 review builds expose their Git revision in the Next build ID.
// This lets a reviewer distinguish a fresh preview from a stale branch alias.
const sha = process.env.VERCEL_GIT_COMMIT_SHA;
const review = process.env.VERCEL_ENV === "preview" &&
  ["feat/graphics-overhaul-v2", "feat/kd300-real-life-modular-body-parts"].includes(process.env.VERCEL_GIT_COMMIT_REF) &&
  /^[0-9a-f]{40}$/.test(sha ?? "");

export default {
  devIndicators: false,
  ...(review ? { generateBuildId: () => sha } : {}),
};
