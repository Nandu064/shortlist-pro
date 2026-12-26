import type { MetadataRoute } from "next";
import { listed, site } from "./site";
export const dynamic = "force-dynamic";
// Pages that must stay out of search say so themselves. Blocking them here
// would stop search engines from reading that.
export default function robots(): MetadataRoute.Robots {
  return listed()
    ? { rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: site() + "/sitemap.xml" }
    : { rules: { userAgent: "*", allow: "/" } };
}
