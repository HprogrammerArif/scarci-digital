import { NextResponse } from "next/server";
import crypto from "crypto";
import PostalMime from "postal-mime";
import { z } from "zod";
import {
  saveInboundEmail,
  stripHtmlToText,
  type EmailAttachmentMeta,
} from "@/lib/emails";

const MAX_PAYLOAD_BYTES = 5 * 1024 * 1024; // 5 MB safety limit

const inboundSchema = z.object({
  from: z.string().trim().min(3).max(320),
  fromName: z.string().trim().max(200).optional(),
  to: z.string().trim().min(3).max(320),
  subject: z.string().max(500).optional(),
  raw: z.string().optional(),
  text: z.string().optional(),
  html: z.string().optional(),
  messageId: z.string().max(300).optional(),
  inReplyTo: z.string().max(300).optional(),
  references: z.union([z.string(), z.array(z.string())]).optional(),
});

function verifyBearerToken(headerValue: string | null, expected: string): boolean {
  if (!headerValue?.startsWith("Bearer ")) return false;
  const provided = headerValue.slice("Bearer ".length).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function parseReferences(value?: string | string[]): string[] | undefined {
  if (!value) return undefined;
  const rawList = Array.isArray(value) ? value : value.split(/\s+/);
  const cleaned = rawList.map((s) => s.trim()).filter(Boolean);
  return cleaned.length > 0 ? cleaned : undefined;
}

export async function POST(request: Request) {
  const secret = process.env.INBOUND_EMAIL_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { success: false, message: "INBOUND_EMAIL_SECRET is not configured." },
      { status: 503 }
    );
  }

  if (!verifyBearerToken(request.headers.get("authorization"), secret)) {
    return NextResponse.json(
      { success: false, message: "Unauthorized." },
      { status: 401 }
    );
  }

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (contentLength > MAX_PAYLOAD_BYTES) {
    return NextResponse.json(
      { success: false, message: "Payload too large." },
      { status: 413 }
    );
  }

  try {
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_PAYLOAD_BYTES) {
      return NextResponse.json(
        { success: false, message: "Payload too large." },
        { status: 413 }
      );
    }

    const parsedJson = inboundSchema.safeParse(JSON.parse(rawBody));
    if (!parsedJson.success) {
      return NextResponse.json(
        {
          success: false,
          message: parsedJson.error.issues[0]?.message || "Invalid payload.",
        },
        { status: 400 }
      );
    }

    const payload = parsedJson.data;

    let from = payload.from;
    let fromName = payload.fromName;
    let subject = payload.subject?.trim() || "(No subject)";
    let bodyText = payload.text?.trim() || "";
    let messageId = payload.messageId;
    let inReplyTo = payload.inReplyTo;
    let references = parseReferences(payload.references);
    let attachments: EmailAttachmentMeta[] | undefined;

    if (payload.raw) {
      const mime = await PostalMime.parse(payload.raw);
      if (mime.from?.address) from = mime.from.address;
      if (mime.from?.name) fromName = mime.from.name;
      if (mime.subject?.trim()) subject = mime.subject.trim();
      if (mime.text?.trim()) {
        bodyText = mime.text.trim();
      } else if (mime.html?.trim()) {
        bodyText = stripHtmlToText(mime.html);
      }
      if (mime.messageId) messageId = mime.messageId;
      if (mime.inReplyTo) inReplyTo = mime.inReplyTo;
      if (mime.references) references = parseReferences(mime.references);

      if (mime.attachments && mime.attachments.length > 0) {
        attachments = mime.attachments.map((att) => ({
          filename: att.filename || "attachment",
          mimeType: att.mimeType || "application/octet-stream",
          size:
            typeof att.content === "string"
              ? Buffer.byteLength(att.content, "utf8")
              : att.content.byteLength,
        }));
      }
    } else if (!bodyText && payload.html) {
      bodyText = stripHtmlToText(payload.html);
    }

    const saved = await saveInboundEmail({
      from,
      fromName,
      to: payload.to,
      subject,
      bodyText: bodyText || "(Empty message)",
      messageId,
      inReplyTo,
      references,
      attachments,
    });

    return NextResponse.json({
      success: true,
      id: saved.id,
      threadId: saved.threadId,
      leadId: saved.leadId ?? null,
    });
  } catch (error) {
    console.error("Inbound email webhook error:", error);
    return NextResponse.json(
      { success: false, message: "Failed to process inbound email." },
      { status: 500 }
    );
  }
}
