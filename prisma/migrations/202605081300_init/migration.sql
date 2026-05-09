-- CreateTable
CREATE TABLE "Book" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT,
    "parsedText" TEXT,
    "parsedTextCompression" TEXT NOT NULL DEFAULT 'plain',
    "parsedTextCharCount" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "coverTone" TEXT,
    "defaultInsight" TEXT,
    "premise" TEXT,
    "excerpt" TEXT,
    "sourceType" TEXT NOT NULL DEFAULT 'mock',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Book_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BookChunk" (
    "id" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "title" TEXT,
    "content" TEXT NOT NULL,
    "charCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BookChunk_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InsightCard" (
    "id" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "userQuote" TEXT,
    "roundNumber" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InsightCard_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BookChunk_bookId_chunkIndex_idx" ON "BookChunk"("bookId", "chunkIndex");

-- CreateIndex
CREATE UNIQUE INDEX "BookChunk_bookId_chunkIndex_key" ON "BookChunk"("bookId", "chunkIndex");

-- CreateIndex
CREATE INDEX "ChatMessage_bookId_createdAt_idx" ON "ChatMessage"("bookId", "createdAt");

-- CreateIndex
CREATE INDEX "InsightCard_bookId_createdAt_idx" ON "InsightCard"("bookId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "InsightCard_bookId_roundNumber_key" ON "InsightCard"("bookId", "roundNumber");

-- AddForeignKey
ALTER TABLE "BookChunk" ADD CONSTRAINT "BookChunk_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InsightCard" ADD CONSTRAINT "InsightCard_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;
