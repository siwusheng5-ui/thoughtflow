import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createUploadedBook } from "@/lib/book-store";
import { normalizePlainText, type ParsedBookChunkInput } from "@/lib/text-chunking";

type ImportParsedTextBody = {
  title?: string;
  author?: string;
  plainText?: string;
  sourceType?: "upload-txt" | "upload-pdf" | "upload-epub";
  chunks?: ParsedBookChunkInput[];
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "请先登录后再导入书籍。" }, { status: 401 });
    }

    const body = (await request.json()) as ImportParsedTextBody;
    const title = body.title?.trim();
    const plainText = normalizePlainText(body.plainText ?? "");

    if (!title) {
      return NextResponse.json({ error: "缺少文档标题。" }, { status: 400 });
    }

    if (!plainText) {
      return NextResponse.json(
        { error: "文件解析成功，但没有提取到可用文本。" },
        { status: 400 },
      );
    }

    if (
      body.sourceType !== "upload-txt" &&
      body.sourceType !== "upload-pdf" &&
      body.sourceType !== "upload-epub"
    ) {
      return NextResponse.json({ error: "文档来源类型不合法。" }, { status: 400 });
    }

    const book = await createUploadedBook({
      userId: user.id,
      title,
      author: body.author?.trim(),
      plainText,
      sourceType: body.sourceType,
    });

    return NextResponse.json({
      bookId: book.id,
      title: book.title,
    });
  } catch {
    return NextResponse.json(
      { error: "文档入库失败，请确认解析结果是否正常。" },
      { status: 400 },
    );
  }
}
