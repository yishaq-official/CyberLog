import { Router } from "express";
import type { ContentStore } from "../posts/repository.js";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function renderArticleMetaTags(meta: {
  title: string;
  description: string;
  url: string;
  imageUrl?: string | null;
}): string {
  const lines = [
    `<title>${escapeXml(meta.title)} — CyberLog</title>`,
    `<meta name="description" content="${escapeXml(meta.description)}" />`,
    `<meta property="og:type" content="article" />`,
    `<meta property="og:title" content="${escapeXml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeXml(meta.description)}" />`,
    `<meta property="og:url" content="${escapeXml(meta.url)}" />`,
    `<link rel="canonical" href="${escapeXml(meta.url)}" />`,
  ];

  if (
    meta.imageUrl &&
    (meta.imageUrl.startsWith("https://") || meta.imageUrl.startsWith("http://"))
  ) {
    lines.push(
      `<meta property="og:image" content="${escapeXml(meta.imageUrl)}" />`,
    );
  }

  return lines.join("\n");
}

export function createSeoRouter(
  contentStore: ContentStore,
  clientOrigin: string,
): Router {
  const router = Router();
  const safeOrigin = clientOrigin.replace(/\/+$/, "");

  router.get("/sitemap.xml", async (_req, res, next) => {
    try {
      const published = await contentStore.listByStatus("published", 500);
      const urls: Array<{ loc: string; lastmod?: string }> = [
        { loc: `${safeOrigin}/` },
        { loc: `${safeOrigin}/explore` },
        ...published.map((item) => ({
          loc: `${safeOrigin}/posts/${encodeURIComponent(item.slug)}`,
          lastmod: item.updatedAt.toISOString(),
        })),
      ];

      const body = urls
        .map((entry) => {
          const lastmod = entry.lastmod
            ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>`
            : "";
          return `  <url><loc>${escapeXml(entry.loc)}</loc>${lastmod}</url>`;
        })
        .join("\n");

      const xml = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        body,
        "</urlset>",
      ].join("\n");

      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=900");
      res.status(200).send(xml);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
