import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

const PRIVATE = [
  "/api/",
  "/auth/",
  "/dashboard",
  "/rooms",
  "/floors",
  "/handovers",
  "/bookings",
  "/agreements",
  "/listing",
  "/join",
  "/forgot",
  "/privacy",
  "/reset",
  "/tenants",
  "/contracts",
  "/invoices",
  "/payments",
  "/finance",
  "/meters",
  "/expenses",
  "/tickets",
  "/announcements",
  "/staff",
  "/audit",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: PRIVATE },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
