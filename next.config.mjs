// Only the graphics review build exposes its Git revision in the Next build ID.
// This lets a reviewer distinguish a fresh preview from a stale branch alias.
const sha = process.env.VERCEL_GIT_COMMIT_SHA;
const review = process.env.VERCEL_ENV === "preview" &&
  process.env.VERCEL_GIT_COMMIT_REF === "feat/graphics-overhaul-v2" &&
  /^[0-9a-f]{40}$/.test(sha ?? "");

export default {
  devIndicators: false,
  ...(review ? { generateBuildId: () => sha } : {}),
};
