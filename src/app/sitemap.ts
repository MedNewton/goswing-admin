import type { MetadataRoute } from "next";
import { buildSitemap } from "@/features/discovery/sitemap";

/** /sitemap.xml: public pages from route 222, else from the public list routes. */
export const revalidate = 3600;

export default function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemap();
}
