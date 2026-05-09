"use client";

import { decode } from "html-entities";
import JSZip from "jszip";
import { XMLParser } from "fast-xml-parser";
import {
  createChunksFromSections,
  createChunksFromText,
  normalizePlainText,
  type ParsedBookChunkInput,
} from "@/lib/text-chunking";

type ParsedBrowserBook = {
  title: string;
  author?: string;
  plainText: string;
  sourceType: "upload-txt" | "upload-pdf" | "upload-epub";
  chunks: ParsedBookChunkInput[];
};

let pdfWorkerConfigured = false;

function baseNameWithoutExt(fileName: string) {
  return fileName.replace(/\.(txt|pdf|epub)$/i, "").trim() || "未命名文档";
}

function stripHtml(html: string) {
  return normalizePlainText(
    decode(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/(p|div|section|article|h1|h2|h3|h4|h5|h6|li)>/gi, "\n")
        .replace(/<[^>]+>/g, " ")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n[ \t]+/g, "\n"),
    ),
  );
}

function toArray<T>(value: T | T[] | undefined): T[] {
  if (!value) {
    return [];
  }

  return Array.isArray(value) ? value : [value];
}

function getOpfRootPath(fullPath: string) {
  const lastSlashIndex = fullPath.lastIndexOf("/");
  return lastSlashIndex === -1 ? "" : fullPath.slice(0, lastSlashIndex);
}

function resolveRelativePath(basePath: string, relativePath: string) {
  if (!basePath) {
    return relativePath;
  }

  return `${basePath}/${relativePath}`.replace(/\/{2,}/g, "/");
}

function pickMetadataText(value: unknown): string | undefined {
  if (!value) {
    return undefined;
  }

  if (typeof value === "string") {
    return value.trim() || undefined;
  }

  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    const candidates = [record["#text"], record.text, record._];

    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) {
        return candidate.trim();
      }
    }
  }

  return undefined;
}

async function ensurePdfWorker() {
  if (pdfWorkerConfigured) {
    return;
  }

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.mjs",
    import.meta.url,
  ).toString();
  pdfWorkerConfigured = true;
}

async function parseTxtInBrowser(file: File): Promise<ParsedBrowserBook> {
  const plainText = normalizePlainText(await file.text());

  return {
    title: baseNameWithoutExt(file.name),
    author: "TXT 导入",
    plainText,
    sourceType: "upload-txt",
    chunks: createChunksFromText(plainText),
  };
}

async function parsePdfInBrowser(file: File): Promise<ParsedBrowserBook> {
  await ensurePdfWorker();

  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const fileBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(fileBuffer) }).promise;
  const pages: string[] = [];

  for (let pageIndex = 1; pageIndex <= pdf.numPages; pageIndex += 1) {
    const page = await pdf.getPage(pageIndex);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => ("str" in item ? item.str : ""))
      .join(" ");

    if (pageText.trim()) {
      pages.push(pageText);
    }
  }

  const metadata = await pdf.getMetadata().catch(() => null);
  const info = (metadata?.info ?? {}) as {
    Title?: string;
    Author?: string;
  };
  const plainText = normalizePlainText(pages.join("\n\n"));

  return {
    title: info.Title?.trim() || metadata?.metadata?.get?.("dc:title") || baseNameWithoutExt(file.name),
    author: info.Author?.trim() || metadata?.metadata?.get?.("dc:creator") || "PDF 导入",
    plainText,
    sourceType: "upload-pdf",
    chunks: createChunksFromText(plainText),
  };
}

async function parseEpubInBrowser(file: File): Promise<ParsedBrowserBook> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const xmlParser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "",
  });

  const containerXml = await zip.file("META-INF/container.xml")?.async("text");

  if (!containerXml) {
    throw new Error("无法读取 EPUB 容器信息。");
  }

  const container = xmlParser.parse(containerXml);
  const rootFile = toArray(container?.container?.rootfiles?.rootfile)[0] as
    | { "full-path"?: string }
    | undefined;
  const opfPath = rootFile?.["full-path"];

  if (!opfPath) {
    throw new Error("EPUB 缺少 OPF 描述文件。");
  }

  const opfXml = await zip.file(opfPath)?.async("text");

  if (!opfXml) {
    throw new Error("无法读取 EPUB 的 OPF 文件。");
  }

  const opf = xmlParser.parse(opfXml);
  const packageNode = opf.package;
  const metadata = packageNode?.metadata ?? {};
  const manifestItems = toArray(packageNode?.manifest?.item) as Array<{
    id?: string;
    href?: string;
  }>;
  const spineItems = toArray(packageNode?.spine?.itemref) as Array<{
    idref?: string;
  }>;
  const manifestMap = new Map(
    manifestItems
      .filter((item) => item.id && item.href)
      .map((item) => [item.id as string, item]),
  );
  const opfDir = getOpfRootPath(opfPath);
  const sections: Array<{ title?: string; content: string }> = [];

  for (const spineItem of spineItems) {
    const manifestItem = spineItem.idref
      ? manifestMap.get(spineItem.idref)
      : undefined;

    if (!manifestItem?.href) {
      continue;
    }

    const chapterPath = resolveRelativePath(opfDir, manifestItem.href);
    const chapterFile = zip.file(chapterPath);

    if (!chapterFile) {
      continue;
    }

    const chapterHtml = await chapterFile.async("text");
    const chapterText = stripHtml(chapterHtml);

    if (chapterText) {
      sections.push({
        content: chapterText,
      });
    }
  }

  const plainText = normalizePlainText(
    sections.map((section) => section.content).join("\n\n"),
  );

  return {
    title:
      pickMetadataText(toArray(metadata["dc:title"])[0]) ||
      baseNameWithoutExt(file.name),
    author: pickMetadataText(toArray(metadata["dc:creator"])[0]) || "EPUB 导入",
    plainText,
    sourceType: "upload-epub",
    chunks: createChunksFromSections(sections),
  };
}

export async function parseImportedBookInBrowser(file: File) {
  const extension = file.name.split(".").pop()?.toLowerCase();

  if (extension === "txt") {
    return parseTxtInBrowser(file);
  }

  if (extension === "pdf") {
    return parsePdfInBrowser(file);
  }

  if (extension === "epub") {
    return parseEpubInBrowser(file);
  }

  throw new Error("目前仅支持导入 TXT、PDF、EPUB 文件。");
}
