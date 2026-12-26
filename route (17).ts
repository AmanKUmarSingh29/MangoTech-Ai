import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { PDFParse } from "pdf-parse";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { requireUser, UnauthorizedError } from "@/lib/auth";

export const dynamic = "force-dynamic";

const MAX_PDF_BYTES = 25 * 1024 * 1024; // 25MB

/** Only the signed-in user's own documents. */
export async function GET() {
  try {
    const session = await requireUser();
    const docs = await db
      .select({
        id: documents.id,
        userId: documents.userId,
        title: documents.title,
        filename: documents.filename,
        fileSize: documents.fileSize,
        pageCount: documents.pageCount,
        createdAt: documents.createdAt,
        updatedAt: documents.updatedAt,
      })
      .from(documents)
      .where(eq(documents.userId, session.id))
      .orderBy(desc(documents.createdAt));

    return NextResponse.json(docs);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Failed to load documents" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser();

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      return NextResponse.json(
        { error: "Only PDF files are accepted" },
        { status: 400 }
      );
    }

    if (file.size > MAX_PDF_BYTES) {
      return NextResponse.json(
        { error: "File is too large (max 25MB)" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const uint8 = new Uint8Array(arrayBuffer);

    let extractedText = "";
    let pageCount = 1;

    try {
      const pdf = new PDFParse({ data: uint8 });
      const textResult = await pdf.getText();
      extractedText = textResult.text?.trim() || "";
      pageCount = textResult.total || 1;
      await pdf.destroy();
    } catch (err) {
      console.error("[upload] PDF parse failed:", err);
      return NextResponse.json(
        {
          error:
            "Failed to parse the PDF. Please make sure it is a valid, text-based PDF.",
        },
        { status: 400 }
      );
    }

    if (!extractedText || extractedText.length < 50) {
      return NextResponse.json(
        {
          error:
            "Could not extract enough text from this PDF. It may be image-based or empty.",
        },
        { status: 400 }
      );
    }

    const title =
      file.name
        .replace(/\.pdf$/i, "")
        .replace(/[-_]/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .slice(0, 160) || "Untitled Document";

    const [doc] = await db
      .insert(documents)
      .values({
        userId: session.id, // ← every document is owned by the uploader
        title,
        filename: file.name,
        content: extractedText,
        fileSize: file.size,
        pageCount,
      })
      .returning();

    return NextResponse.json(doc, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    console.error("Upload error:", error);
    return NextResponse.json(
      { error: "Failed to process upload" },
      { status: 500 }
    );
  }
}
