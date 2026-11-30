const STOP = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "this",
  "that",
  "into",
  "onto",
  "over",
  "under",
  "after",
  "before",
  "about",
  "still",
  "have",
  "has",
  "was",
  "were",
  "are",
  "been",
  "being",
  "will",
  "would",
  "could",
  "should",
  "their",
  "there",
  "they",
  "them",
  "our",
  "your",
  "not",
  "but",
  "its",
  "it's",
]);

export function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP.has(word));
}

export function jaccard(left: string[], right: string[]): number {
  const a = new Set(left);
  const b = new Set(right);
  let shared = 0;
  for (const token of a) {
    if (b.has(token)) shared += 1;
  }
  const union = a.size + b.size - shared;
  return union === 0 ? 0 : shared / union;
}

export function sharedCount(left: string[], right: string[]): number {
  const b = new Set(right);
  let shared = 0;
  for (const token of new Set(left)) {
    if (b.has(token)) shared += 1;
  }
  return shared;
}

export function keywordHits(text: string, keyword: string): number {
  const hay = text.toLowerCase();
  if (keyword.includes(" ")) {
    return hay.includes(keyword) ? 1 : 0;
  }
  const pattern = new RegExp(`\\b${keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "gi");
  return hay.match(pattern)?.length ?? 0;
}
