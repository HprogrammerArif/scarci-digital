/**
 * Shared admin email inbox (/admin/inbox).
 *
 * Stores inbound & outbound emails in the same store as leads/content
 * (Upstash Redis on Vercel, .data/store.json locally), threads conversations
 * by RFC-5322 headers or normalized subject, links threads to CRM leads,
 * and sends outbound messages through Resend (https://resend.com).
 */
import {
  getStorageMode,
  hashDelete,
  hashGetAllJSON,
  hashSetJSON,
} from "@/lib/store";
import { SITE_CONFIG } from "@/lib/constants";
import { getLead, listLeads, updateLead } from "@/lib/leads";

export interface EmailAttachmentMeta {
  filename: string;
  mimeType: string;
  size: number;
}

export interface EmailMessage {
  id: string;
  threadId: string;
  direction: "inbound" | "outbound";
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  bodyText: string;
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
  createdAt: string;
  read: boolean;
  archived?: boolean;
  leadId?: string;
  resendId?: string;
  attachments?: EmailAttachmentMeta[];
}

export interface EmailThread {
  threadId: string;
  subject: string;
  counterpartyEmail: string;
  counterpartyName?: string;
  leadId?: string;
  lastMessageAt: string;
  snippet: string;
  unreadCount: number;
  hasInbound: boolean;
  hasOutbound: boolean;
  archived: boolean;
  messages: EmailMessage[];
}

export type EmailFilter = "inbox" | "unread" | "sent" | "archived";

export interface EmailConfigStatus {
  resendConfigured: boolean;
  inboundConfigured: boolean;
  fromEmail: string;
  fromAddress: string;
  autoReplyEnabled: boolean;
}

const EMAILS_KEY = "emails";
const MAX_BODY_CHARS = 50_000;

export function extractEmailAddress(raw: string): string {
  const match = raw.match(/<([^>]+)>/);
  return (match ? match[1] : raw).trim().toLowerCase();
}

export function extractDisplayName(raw: string): string | undefined {
  const match = raw.match(/^\s*"?([^"<]+?)"?\s*<[^>]+>/);
  return match ? match[1].trim() || undefined : undefined;
}

export function normalizeSubject(subject: string): string {
  return subject
    .replace(/^(\s*(re|fwd|fw)\s*:\s*)+/i, "")
    .trim()
    .toLowerCase();
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function getMailFromEmail(): string {
  return (
    process.env.MAIL_FROM_EMAIL?.trim() ||
    `${SITE_CONFIG.name} <${SITE_CONFIG.contact.email}>`
  );
}

export function getEmailConfigStatus(): EmailConfigStatus {
  const fromEmail = getMailFromEmail();
  return {
    resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
    inboundConfigured: Boolean(process.env.INBOUND_EMAIL_SECRET?.trim()),
    fromEmail,
    fromAddress: extractEmailAddress(fromEmail),
    autoReplyEnabled: process.env.LEAD_AUTO_REPLY === "true",
  };
}

function truncateBody(text: string): string {
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (cleaned.length <= MAX_BODY_CHARS) return cleaned;
  return `${cleaned.slice(0, MAX_BODY_CHARS)}\n\n[Message truncated at 50,000 characters]`;
}

function makeSnippet(text: string): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  if (oneLine.length <= 120) return oneLine;
  return `${oneLine.slice(0, 117)}…`;
}

async function listAllMessages(): Promise<EmailMessage[]> {
  const messages = await hashGetAllJSON<EmailMessage>(EMAILS_KEY);
  return messages.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

function resolveThreadId(
  existing: EmailMessage[],
  opts: {
    counterpartyEmail: string;
    subject: string;
    inReplyTo?: string;
    references?: string[];
    explicitThreadId?: string;
  }
): string {
  if (opts.explicitThreadId) {
    const found = existing.find((m) => m.threadId === opts.explicitThreadId);
    if (found) return found.threadId;
  }

  // 1. Match by RFC-5322 In-Reply-To / References headers
  const refIds = new Set(
    [opts.inReplyTo, ...(opts.references ?? [])]
      .filter((v): v is string => Boolean(v && v.trim()))
      .map((v) => v.trim().toLowerCase())
  );
  if (refIds.size > 0) {
    const matched = existing.find(
      (m) => m.messageId && refIds.has(m.messageId.trim().toLowerCase())
    );
    if (matched) return matched.threadId;
  }

  // 2. Fallback: match by counterparty email + normalized subject
  const normSubj = normalizeSubject(opts.subject);
  if (normSubj && normSubj !== "(no subject)") {
    for (let i = existing.length - 1; i >= 0; i--) {
      const m = existing[i];
      const mCounterparty =
        m.direction === "inbound"
          ? extractEmailAddress(m.from)
          : extractEmailAddress(m.to);
      if (
        mCounterparty === opts.counterpartyEmail &&
        normalizeSubject(m.subject) === normSubj
      ) {
        return m.threadId;
      }
    }
  }

  return crypto.randomUUID();
}

async function findLeadIdByEmail(email: string): Promise<string | undefined> {
  const target = extractEmailAddress(email);
  if (!target) return undefined;
  try {
    const leads = await listLeads();
    return leads.find((l) => l.email?.trim().toLowerCase() === target)?.id;
  } catch {
    return undefined;
  }
}

function buildThreads(messages: EmailMessage[]): EmailThread[] {
  const groups = new Map<string, EmailMessage[]>();
  for (const msg of messages) {
    const list = groups.get(msg.threadId) ?? [];
    list.push(msg);
    groups.set(msg.threadId, list);
  }

  const threads: EmailThread[] = [];
  for (const [threadId, msgs] of groups.entries()) {
    msgs.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const first = msgs[0];
    const last = msgs[msgs.length - 1];

    const firstInbound = msgs.find((m) => m.direction === "inbound");
    const counterpartyEmail = firstInbound
      ? extractEmailAddress(firstInbound.from)
      : extractEmailAddress(first.to);
    const counterpartyName =
      firstInbound?.fromName ||
      (firstInbound ? extractDisplayName(firstInbound.from) : undefined);

    const leadId = [...msgs].reverse().find((m) => m.leadId)?.leadId;
    const unreadCount = msgs.filter((m) => !m.read).length;
    const archived = msgs.every((m) => Boolean(m.archived));

    threads.push({
      threadId,
      subject: first.subject || "(No subject)",
      counterpartyEmail,
      counterpartyName,
      leadId,
      lastMessageAt: last.createdAt,
      snippet: makeSnippet(last.bodyText),
      unreadCount,
      hasInbound: msgs.some((m) => m.direction === "inbound"),
      hasOutbound: msgs.some((m) => m.direction === "outbound"),
      archived,
      messages: msgs,
    });
  }

  return threads.sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
}

export async function listThreads(options?: {
  filter?: EmailFilter;
  query?: string;
}): Promise<EmailThread[]> {
  const all = buildThreads(await listAllMessages());
  const filter = options?.filter ?? "inbox";
  const q = options?.query?.trim().toLowerCase();

  let filtered = all;
  if (filter === "inbox") {
    filtered = all.filter((t) => !t.archived);
  } else if (filter === "unread") {
    filtered = all.filter((t) => !t.archived && t.unreadCount > 0);
  } else if (filter === "sent") {
    filtered = all.filter((t) => !t.archived && t.hasOutbound);
  } else if (filter === "archived") {
    filtered = all.filter((t) => t.archived);
  }

  if (q) {
    filtered = filtered.filter(
      (t) =>
        t.subject.toLowerCase().includes(q) ||
        t.counterpartyEmail.toLowerCase().includes(q) ||
        (t.counterpartyName?.toLowerCase().includes(q) ?? false) ||
        t.messages.some((m) => m.bodyText.toLowerCase().includes(q))
    );
  }

  return filtered;
}

export async function getThread(threadId: string): Promise<EmailThread | null> {
  const all = buildThreads(await listAllMessages());
  return all.find((t) => t.threadId === threadId) ?? null;
}

export async function getUnreadEmailCount(): Promise<number> {
  const threads = buildThreads(await listAllMessages());
  return threads
    .filter((t) => !t.archived)
    .reduce((sum, t) => sum + t.unreadCount, 0);
}

/**
 * Returns a lookup map from lowercased client email -> latest thread summary
 * so /admin/leads can show quick "Open Thread" links without N+1 queries.
 */
export async function getLeadEmailThreadMap(): Promise<
  Record<string, { threadId: string; messageCount: number; unreadCount: number }>
> {
  const threads = buildThreads(await listAllMessages());
  const map: Record<
    string,
    { threadId: string; messageCount: number; unreadCount: number }
  > = {};
  for (const t of threads) {
    const key = t.counterpartyEmail.toLowerCase();
    if (!map[key]) {
      map[key] = {
        threadId: t.threadId,
        messageCount: t.messages.length,
        unreadCount: t.unreadCount,
      };
    } else {
      map[key].messageCount += t.messages.length;
      map[key].unreadCount += t.unreadCount;
    }
  }
  return map;
}

export interface SaveInboundEmailInput {
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  bodyText: string;
  messageId?: string;
  inReplyTo?: string;
  references?: string[];
  attachments?: EmailAttachmentMeta[];
  createdAt?: string;
}

export async function saveInboundEmail(
  input: SaveInboundEmailInput
): Promise<EmailMessage> {
  const existing = await listAllMessages();

  // Deduplicate if the same Message-ID is delivered twice
  if (input.messageId) {
    const dup = existing.find(
      (m) =>
        m.direction === "inbound" &&
        m.messageId?.trim().toLowerCase() === input.messageId!.trim().toLowerCase()
    );
    if (dup) return dup;
  }

  const fromAddress = extractEmailAddress(input.from);
  const fromName = input.fromName || extractDisplayName(input.from);
  const subject = input.subject.trim() || "(No subject)";

  const threadId = resolveThreadId(existing, {
    counterpartyEmail: fromAddress,
    subject,
    inReplyTo: input.inReplyTo,
    references: input.references,
  });

  const existingLeadId = existing.find(
    (m) => m.threadId === threadId && m.leadId
  )?.leadId;
  const leadId = existingLeadId ?? (await findLeadIdByEmail(fromAddress));

  const message: EmailMessage = {
    id: crypto.randomUUID(),
    threadId,
    direction: "inbound",
    from: fromAddress,
    fromName,
    to: extractEmailAddress(input.to),
    subject,
    bodyText: truncateBody(input.bodyText || "(Empty message)"),
    messageId: input.messageId?.trim() || undefined,
    inReplyTo: input.inReplyTo?.trim() || undefined,
    references: input.references?.filter(Boolean),
    createdAt: input.createdAt || new Date().toISOString(),
    read: false,
    archived: false,
    leadId,
    attachments:
      input.attachments && input.attachments.length > 0
        ? input.attachments
        : undefined,
  };

  console.log("[INBOUND EMAIL]", JSON.stringify({
    id: message.id,
    threadId: message.threadId,
    from: message.from,
    to: message.to,
    subject: message.subject,
  }));

  if (getStorageMode() !== "unconfigured") {
    await hashSetJSON(EMAILS_KEY, message.id, message);

    // If this thread was previously archived, unarchive it so the new reply surfaces in Inbox.
    const archivedPeers = existing.filter(
      (m) => m.threadId === threadId && m.archived
    );
    for (const peer of archivedPeers) {
      await hashSetJSON(EMAILS_KEY, peer.id, { ...peer, archived: false });
    }
  }

  return message;
}

export interface SendOutboundEmailInput {
  to: string;
  subject: string;
  bodyText: string;
  threadId?: string;
  leadId?: string;
}

export async function sendOutboundEmail(
  input: SendOutboundEmailInput
): Promise<EmailMessage> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "RESEND_API_KEY is not configured yet. Add it to .env.local (and Vercel) to send emails from hello@scarcidigital.com."
    );
  }

  const from = getMailFromEmail();
  const fromAddress = extractEmailAddress(from);
  const fromDomain = fromAddress.split("@")[1] || "scarcidigital.com";
  const toAddress = extractEmailAddress(input.to);
  const subject = input.subject.trim() || "(No subject)";
  const bodyText = truncateBody(input.bodyText);

  const existing = await listAllMessages();
  const threadId = resolveThreadId(existing, {
    counterpartyEmail: toAddress,
    subject,
    explicitThreadId: input.threadId,
  });

  // Collect RFC-5322 threading headers from previous messages in the thread
  const threadMsgs = existing.filter((m) => m.threadId === threadId);
  const lastWithId = [...threadMsgs].reverse().find((m) => m.messageId);
  const inReplyTo = lastWithId?.messageId;
  const references = threadMsgs
    .map((m) => m.messageId)
    .filter((id): id is string => Boolean(id));

  const generatedMessageId = `<${crypto.randomUUID()}@${fromDomain}>`;
  const headers: Record<string, string> = {
    "Message-ID": generatedMessageId,
  };
  if (inReplyTo) headers["In-Reply-To"] = inReplyTo;
  if (references.length > 0) headers["References"] = references.join(" ");

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [toAddress],
      reply_to: fromAddress,
      subject,
      text: bodyText,
      headers,
    }),
  });

  if (!res.ok) {
    const errBody = await res.text();
    let detail = errBody;
    try {
      const parsed = JSON.parse(errBody) as { message?: string };
      if (parsed.message) detail = parsed.message;
    } catch {
      // keep raw text
    }
    throw new Error(`Resend failed (${res.status}): ${detail}`);
  }

  const resendData = (await res.json()) as { id?: string };

  const existingLeadId = threadMsgs.find((m) => m.leadId)?.leadId;
  const leadId =
    input.leadId || existingLeadId || (await findLeadIdByEmail(toAddress));

  const message: EmailMessage = {
    id: crypto.randomUUID(),
    threadId,
    direction: "outbound",
    from: fromAddress,
    fromName: extractDisplayName(from) || SITE_CONFIG.name,
    to: toAddress,
    subject,
    bodyText,
    messageId: generatedMessageId,
    inReplyTo,
    references: references.length > 0 ? references : undefined,
    createdAt: new Date().toISOString(),
    read: true,
    archived: false,
    leadId,
    resendId: resendData.id,
  };

  if (getStorageMode() !== "unconfigured") {
    await hashSetJSON(EMAILS_KEY, message.id, message);

    // Mark all messages in this thread as read and unarchived when replying
    for (const peer of threadMsgs) {
      if (!peer.read || peer.archived) {
        await hashSetJSON(EMAILS_KEY, peer.id, {
          ...peer,
          read: true,
          archived: false,
        });
      }
    }
  }

  // Auto-advance linked lead from "new" -> "contacted"
  if (leadId) {
    try {
      const lead = await getLead(leadId);
      if (lead && lead.status === "new") {
        await updateLead(leadId, { status: "contacted" });
      }
    } catch {
      // Non-fatal if lead was deleted
    }
  }

  return message;
}

export async function markThreadRead(
  threadId: string,
  read: boolean
): Promise<void> {
  const msgs = (await listAllMessages()).filter((m) => m.threadId === threadId);
  for (const msg of msgs) {
    if (msg.read !== read) {
      await hashSetJSON(EMAILS_KEY, msg.id, { ...msg, read });
    }
  }
}

export async function archiveThread(
  threadId: string,
  archived: boolean
): Promise<void> {
  const msgs = (await listAllMessages()).filter((m) => m.threadId === threadId);
  for (const msg of msgs) {
    await hashSetJSON(EMAILS_KEY, msg.id, {
      ...msg,
      archived,
      read: archived ? true : msg.read,
    });
  }
}

export async function deleteThread(threadId: string): Promise<void> {
  const msgs = (await listAllMessages()).filter((m) => m.threadId === threadId);
  for (const msg of msgs) {
    await hashDelete(EMAILS_KEY, msg.id);
  }
}
