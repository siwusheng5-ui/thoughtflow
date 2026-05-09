export type ParsedBookChunkInput = {
  chunkIndex: number;
  title?: string;
  content: string;
  charCount: number;
};

export const MAX_INLINE_PARSED_TEXT_LENGTH = 50000;
const TARGET_CHUNK_LENGTH = 6000;
const MAX_CHUNK_LENGTH = 9000;

export function normalizePlainText(text: string) {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function createExcerpt(text: string, length: number) {
  const normalized = text.replace(/\s+/g, " ").trim();
  return normalized.length > length
    ? `${normalized.slice(0, length).trim()}...`
    : normalized;
}

function looksLikeHeading(line: string) {
  const normalized = line.trim();

  if (!normalized || normalized.length > 60) {
    return false;
  }

  return /^(chapter|part|section|第.{1,9}[章节回幕篇卷]|序|前言|后记|附录|\d+[.\-、])\s*/i.test(
    normalized,
  );
}

function splitIntoParagraphs(text: string) {
  return normalizePlainText(text)
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

function buildChunksFromParagraphs(
  paragraphs: string[],
  title?: string,
  startIndex = 0,
) {
  const chunks: ParsedBookChunkInput[] = [];
  let buffer = "";
  let currentTitle = title;
  let chunkIndex = startIndex;

  const pushChunk = () => {
    const content = normalizePlainText(buffer);

    if (!content) {
      return;
    }

    chunks.push({
      chunkIndex,
      title: currentTitle,
      content,
      charCount: content.length,
    });
    chunkIndex += 1;
    buffer = "";
    currentTitle = undefined;
  };

  for (const paragraph of paragraphs) {
    if (!buffer && looksLikeHeading(paragraph)) {
      currentTitle = paragraph;
      continue;
    }

    const candidate = buffer ? `${buffer}\n\n${paragraph}` : paragraph;

    if (candidate.length > MAX_CHUNK_LENGTH && buffer) {
      pushChunk();
      buffer = paragraph;
      continue;
    }

    buffer = candidate;

    if (buffer.length >= TARGET_CHUNK_LENGTH) {
      pushChunk();
    }
  }

  if (buffer) {
    pushChunk();
  }

  return chunks;
}

export function createChunksFromText(text: string, title?: string) {
  return buildChunksFromParagraphs(splitIntoParagraphs(text), title, 0);
}

export function createChunksFromSections(
  sections: Array<{
    title?: string;
    content: string;
  }>,
) {
  const chunks: ParsedBookChunkInput[] = [];
  let nextChunkIndex = 0;

  for (const section of sections) {
    const sectionParagraphs = splitIntoParagraphs(section.content);
    const sectionChunks = buildChunksFromParagraphs(
      sectionParagraphs,
      section.title,
      nextChunkIndex,
    );

    chunks.push(...sectionChunks);
    nextChunkIndex = chunks.length;
  }

  return chunks;
}

export function buildTextStoragePayload(
  plainText: string,
  chunks?: ParsedBookChunkInput[],
) {
  const normalizedText = normalizePlainText(plainText);
  const normalizedChunks = chunks?.filter((chunk) => chunk.content.trim()) ?? [];

  if (normalizedText.length <= MAX_INLINE_PARSED_TEXT_LENGTH) {
    return {
      parsedText: normalizedText,
      parsedTextCompression: "plain" as const,
      parsedTextCharCount: normalizedText.length,
      chunks: [] as ParsedBookChunkInput[],
    };
  }

  const fallbackChunks =
    normalizedChunks.length > 0 ? normalizedChunks : createChunksFromText(normalizedText);

  return {
    parsedText: null,
    parsedTextCompression: "chunked" as const,
    parsedTextCharCount: normalizedText.length,
    chunks: fallbackChunks,
  };
}
