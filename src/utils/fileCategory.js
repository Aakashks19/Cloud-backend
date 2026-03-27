export function categoryFromMime(mimeType) {
  const mt = (mimeType || "").toLowerCase();
  if (mt.startsWith("image/")) return "Pictures";
  if (mt.startsWith("video/")) return "Videos";
  if (mt.startsWith("audio/")) return "Audio";
  if (
    mt === "application/pdf" ||
    mt.includes("word") ||
    mt.includes("excel") ||
    mt.includes("powerpoint") ||
    mt.startsWith("text/")
  )
    return "Documents";
  return "Other";
}

