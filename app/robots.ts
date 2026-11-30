import type { MetadataRoute } from "next";
import { publicOrigin } from "@/lib/http/origin";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${publicOrigin()}/sitemap.xml`,
  };
}
