"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import type { MockBook } from "@/data/mock-books";
import { parseImportedBookInBrowser } from "@/lib/browser-book-parsers";

type HomeClientProps = {
  books: MockBook[];
};

export function HomeClient({ books }: HomeClientProps) {
  const router = useRouter();
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const uploadLabel = useMemo(() => {
    if (isUploading) {
      return "正在前端提取纯文本并入库...";
    }

    return "拖入 TXT、PDF 或 EPUB，ThoughtFlow 会先在浏览器里提取纯文本，再把文本入库成一本可对谈的新书。";
  }, [isUploading]);

  const importBookFile = async (file: File) => {
    const lowerName = file.name.toLowerCase();

    if (
      !lowerName.endsWith(".txt") &&
      !lowerName.endsWith(".pdf") &&
      !lowerName.endsWith(".epub")
    ) {
      setError("目前只支持导入 .txt、.pdf、.epub 文件。");
      return;
    }

    setError(null);
    setIsUploading(true);

    try {
      const parsedBook = await parseImportedBookInBrowser(file);

      const response = await fetch("/api/books/import-txt", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(parsedBook),
      });

      const payload = (await response.json()) as {
        error?: string;
        bookId?: string;
      };

      if (!response.ok || !payload.bookId) {
        throw new Error(payload.error ?? "文件导入失败。");
      }

      router.push(`/chat/${payload.bookId}`);
      router.refresh();
    } catch (uploadError) {
      setError(
        uploadError instanceof Error ? uploadError.message : "文件导入失败。",
      );
    } finally {
      setIsUploading(false);
      setIsDragging(false);
    }
  };

  const openFilePicker = () => {
    if (isUploading) {
      return;
    }

    fileInputRef.current?.click();
  };

  return (
    <main className="min-h-screen bg-[#0b0b0a] text-stone-100">
      <div className="mx-auto flex min-h-screen w-full max-w-7xl flex-col px-6 py-10 sm:px-10 lg:px-16">
        <header className="mb-10 flex flex-col gap-4 border-b border-white/10 pb-8">
          <p className="text-xs uppercase tracking-[0.3em] text-stone-400">
            ThoughtFlow / Mind Gallery
          </p>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-4xl font-semibold tracking-tight text-stone-50 sm:text-5xl">
                你的阅读，不再从目录开始。
              </h1>
              <p className="mt-3 text-sm leading-7 text-stone-400 sm:text-base">
                原始文件不会上传到云端，只会在浏览器里被提取为纯文本，再写入数据库。
              </p>
            </div>
            <div className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-stone-300 backdrop-blur">
              Phase 6 / File Import
            </div>
          </div>
        </header>

        <section
          role="button"
          tabIndex={0}
          aria-label="导入文档文件"
          onDragEnter={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragOver={(event) => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(event) => {
            event.preventDefault();

            if (event.currentTarget === event.target) {
              setIsDragging(false);
            }
          }}
          onDrop={(event) => {
            event.preventDefault();
            const file = event.dataTransfer.files?.[0];

            if (file) {
              void importBookFile(file);
            } else {
              setIsDragging(false);
            }
          }}
          onClick={() => {
            openFilePicker();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openFilePicker();
            }
          }}
          className={`mb-8 rounded-[32px] border border-dashed px-6 py-8 transition duration-300 ${
            isDragging
              ? "border-stone-300 bg-white/10"
              : "border-white/15 bg-white/[0.04]"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.pdf,.epub,text/plain,application/pdf,application/epub+zip"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];

              if (file) {
                void importBookFile(file);
              }

              event.currentTarget.value = "";
            }}
          />
          <div className="flex flex-col gap-3">
            <p className="text-xs uppercase tracking-[0.3em] text-stone-500">
              Drop & Parse
            </p>
            <h2 className="text-2xl font-semibold text-stone-50">
              全局文件入库
            </h2>
            <p className="max-w-3xl text-sm leading-7 text-stone-300">
              {uploadLabel}
            </p>
            <p className="text-sm text-stone-500">
              当前支持 `.txt`、`.pdf`、`.epub`。文件会先在前端完成纯文本提取，原始文件不会被上传保存。
            </p>
            <div>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  openFilePicker();
                }}
                disabled={isUploading}
                className="rounded-full border border-white/10 bg-white/8 px-4 py-2 text-sm text-stone-100 transition hover:border-white/20 hover:bg-white/12 disabled:cursor-not-allowed disabled:opacity-60"
              >
                选择文档文件
              </button>
            </div>
            {error ? (
              <div className="rounded-2xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-200">
                {error}
              </div>
            ) : null}
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {books.map((book) => (
            <Link
              key={book.id}
              href={`/chat/${book.id}`}
              className="group block"
            >
              <article className="relative overflow-hidden rounded-[28px] border border-white/10 bg-[#131311] p-6 transition duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-[#171715]">
                <div
                  className={`mb-6 h-64 rounded-[22px] bg-gradient-to-br ${book.coverTone} p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]`}
                >
                  <div className="flex h-full flex-col justify-between rounded-[18px] border border-black/10 bg-black/20 p-5 backdrop-blur-sm">
                    <div className="text-xs uppercase tracking-[0.3em] text-white/60">
                      {book.sourceType === "upload" ? "Imported Text" : "ThoughtFlow"}
                    </div>
                    <div>
                      <h2 className="max-w-[12rem] text-3xl font-semibold leading-tight text-white">
                        {book.title}
                      </h2>
                      <p className="mt-3 text-sm text-white/70">{book.author}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs uppercase tracking-[0.24em] text-stone-500">
                    <span>Card Back</span>
                    <span className="transition group-hover:text-stone-300">
                      Open Chat
                    </span>
                  </div>
                  <p className="text-sm leading-7 text-stone-300">
                    {book.insight}
                  </p>
                </div>
              </article>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}
