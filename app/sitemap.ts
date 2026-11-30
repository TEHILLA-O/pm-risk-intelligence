import type { MetadataRoute } from "next";
import { publicOrigin } from "@/lib/http/origin";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = publicOrigin();
  const paths = ["", "/projects", "/updates", "/risks", "/mitigations", "/drafts", "/sources", "/audit", "/login"];
  return paths.map((path) => ({ url: `${origin}${path || "/"}`, changeFrequency: "daily", priority: path === "" ? 1 : 0.6 }));
}
