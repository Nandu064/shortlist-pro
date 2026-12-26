import type { MetadataRoute } from "next";
import { listed, site } from "./site";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  return listed() ? [{ url: site() + "/" }] : [];
}
