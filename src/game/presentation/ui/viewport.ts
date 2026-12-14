export function viewportPreset(width: number, height: number) {
  if (width < height)
    return width < 370 || height < 670 ? "compact" : width < 650 ? "portrait" : "tablet-portrait";
  if (height < 540) return "landscape";
  if (width < 1200) return "tablet-landscape";
  if (width / height > 2.15) return "ultrawide";
  return width >= 1600 ? "wide" : "desktop";
}
