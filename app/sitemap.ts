import type { MetadataRoute } from "next";
import { env } from "@/lib/env";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap { return ["", "/how-it-works", "/features", "/pricing", "/about", "/faq", "/contact", "/privacy", "/terms", "/cookies", "/accessibility", "/signup", "/login"].map((p) => ({ url: `${env.siteUrl}${p}` })); }
