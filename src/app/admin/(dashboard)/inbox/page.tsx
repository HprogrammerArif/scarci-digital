import Link from "next/link";
import {
  Mail,
  PenSquare,
  Search,
  Archive,
  ArchiveRestore,
  MailOpen,
  Paperclip,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownLeft,
} from "lucide-react";
import { requireAdmin } from "@/lib/admin-auth";
import {
  getEmailConfigStatus,
  getThread,
  listThreads,
  markThreadRead,
  type EmailFilter,
} from "@/lib/emails";
import { SITE_CONFIG } from "@/lib/constants";
import {
  archiveThreadAction,
  deleteThreadAction,
  markThreadReadAction,
} from "@/app/admin/actions";
import { ConfirmForm, fieldClass } from "@/components/admin/form-controls";
import { InboxComposer } from "@/components/admin/inbox-composer";
import { cn } from "@/lib/cn";

export const metadata = { title: "Inbox" };

const FILTERS: { key: EmailFilter; label: string }[] = [
  { key: "inbox", label: "Inbox" },
  { key: "unread", label: "Unread" },
  { key: "sent", label: "Sent" },
  { key: "archived", label: "Archived" },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function buildInboxHref(params: Record<string, string | undefined>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v) sp.set(k, v);
  }
  const qs = sp.toString();
  return qs ? `/admin/inbox?${qs}` : "/admin/inbox";
}

export default async function AdminInboxPage({
  searchParams,
}: {
  searchParams: Promise<{
    filter?: string;
    q?: string;
    thread?: string;
    compose?: string;
    to?: string;
    subject?: string;
    leadId?: string;
    name?: string;
    sent?: string;
    archived?: string;
    deleted?: string;
  }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const activeFilter: EmailFilter = FILTERS.some((f) => f.key === params.filter)
    ? (params.filter as EmailFilter)
    : "inbox";
  const query = params.q?.trim() || "";
  const isComposing = params.compose === "1";

  const [threads, config] = await Promise.all([
    listThreads({ filter: activeFilter, query }),
    Promise.resolve(getEmailConfigStatus()),
  ]);

  let selectedThread =
    !isComposing && params.thread ? await getThread(params.thread) : null;

  // Automatically mark a thread as read when opened
  if (selectedThread && selectedThread.unreadCount > 0) {
    try {
      await markThreadRead(selectedThread.threadId, true);
      selectedThread = {
        ...selectedThread,
        unreadCount: 0,
        messages: selectedThread.messages.map((m) => ({ ...m, read: true })),
      };
    } catch {
      // Non-fatal if storage is read-only
    }
  }

  const replySubject = selectedThread
    ? /^re:/i.test(selectedThread.subject)
      ? selectedThread.subject
      : `Re: ${selectedThread.subject}`
    : "";

  return (
    <div className="space-y-6 max-w-7xl">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Company Inbox</h1>
          <p className="text-sm text-slate-400 mt-1">
            Shared inbox for{" "}
            <span className="text-slate-200 font-medium">{config.fromAddress}</span> —
            every incoming email and sent reply stays visible to the whole team.
          </p>
        </div>

        <Link
          href={buildInboxHref({ filter: activeFilter, compose: "1" })}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition-colors"
        >
          <PenSquare className="w-4 h-4" />
          Compose email
        </Link>
      </div>

      {/* Status Toasts */}
      {params.sent === "1" && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          Email sent from {config.fromAddress} and saved to this thread.
        </div>
      )}
      {params.archived === "1" && (
        <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-slate-300">
          <Archive className="w-4 h-4 shrink-0" />
          Conversation archived.
        </div>
      )}
      {params.deleted === "1" && (
        <div className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-slate-300">
          Conversation deleted.
        </div>
      )}

      {/* Setup Status Banner when Resend or Inbound Webhook is not yet configured */}
      {(!config.resendConfigured || !config.inboundConfigured) && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs sm:text-sm text-amber-200 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Finish connecting live email (see docs/company-email-setup.md)</span>
          </div>
          <ul className="list-disc pl-6 space-y-1 text-amber-100/90">
            {!config.resendConfigured && (
              <li>
                <strong>Outbound sending:</strong> Add <code>RESEND_API_KEY</code> and{" "}
                <code>MAIL_FROM_EMAIL</code> in <code>.env.local</code> &amp; Vercel to send
                from <code>{config.fromAddress}</code>.
              </li>
            )}
            {!config.inboundConfigured && (
              <li>
                <strong>Inbound receiving:</strong> Set <code>INBOUND_EMAIL_SECRET</code> in{" "}
                <code>.env.local</code> &amp; Vercel, then deploy{" "}
                <code>docs/cloudflare-email-worker.js</code> in Cloudflare Email Workers so
                replies land here automatically.
              </li>
            )}
          </ul>
        </div>
      )}

      {/* Filters + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2 text-sm">
          {FILTERS.map((f) => (
            <Link
              key={f.key}
              href={buildInboxHref({ filter: f.key, q: query || undefined })}
              className={cn(
                "px-3.5 py-1.5 rounded-full border transition-colors",
                activeFilter === f.key
                  ? "bg-blue-600/20 border-blue-500/40 text-white font-medium"
                  : "border-white/10 text-slate-400 hover:text-white"
              )}
            >
              {f.label}
            </Link>
          ))}
        </div>

        <form action="/admin/inbox" method="GET" className="flex items-center gap-2 w-full sm:w-auto">
          <input type="hidden" name="filter" value={activeFilter} />
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Search sender, subject..."
              className={cn(fieldClass, "pl-9 py-1.5")}
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-white/10 hover:bg-white/15 border border-white/10 px-3 py-1.5 text-sm text-white cursor-pointer"
          >
            Search
          </button>
        </form>
      </div>

      {/* Main Split-Pane Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Pane: Thread List */}
        <div className="xl:col-span-5 rounded-xl border border-white/10 bg-[#0A1628] overflow-hidden">
          {threads.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <Mail className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-300">No conversations here</p>
              <p className="text-xs text-slate-500">
                {query
                  ? "Try clearing your search filter."
                  : "Incoming emails to hello@scarcidigital.com and sent replies will appear here."}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-white/5 max-h-[72vh] overflow-y-auto">
              {threads.map((t) => {
                const isSelected = !isComposing && selectedThread?.threadId === t.threadId;
                const isUnread = !isSelected && t.unreadCount > 0;
                return (
                  <li key={t.threadId}>
                    <Link
                      href={buildInboxHref({
                        filter: activeFilter,
                        q: query || undefined,
                        thread: t.threadId,
                      })}
                      className={cn(
                        "block p-4 transition-colors",
                        isSelected
                          ? "bg-blue-600/15 border-l-2 border-blue-400"
                          : "hover:bg-white/[0.03]"
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-2">
                          {isUnread && (
                            <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0" />
                          )}
                          <p
                            className={cn(
                              "text-sm truncate",
                              isUnread ? "font-bold text-white" : "font-medium text-slate-200"
                            )}
                          >
                            {t.counterpartyName || t.counterpartyEmail}
                          </p>
                        </div>
                        <time
                          className="text-[11px] text-slate-500 shrink-0"
                          dateTime={t.lastMessageAt}
                        >
                          {new Date(t.lastMessageAt).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </time>
                      </div>

                      <div className="mt-1 flex items-center gap-2">
                        <p
                          className={cn(
                            "text-xs truncate flex-1",
                            isUnread ? "text-slate-100 font-semibold" : "text-slate-300"
                          )}
                        >
                          {t.subject}
                        </p>
                        {t.messages.length > 1 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300 shrink-0">
                            {t.messages.length}
                          </span>
                        )}
                        {t.leadId && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                            Lead
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-xs text-slate-500 line-clamp-2">{t.snippet}</p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Right Pane: Compose OR Thread Detail */}
        <div className="xl:col-span-7 rounded-xl border border-white/10 bg-[#0A1628] p-5 sm:p-6">
          {isComposing ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">New Email</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Sent directly from {config.fromAddress} via Resend.
                  </p>
                </div>
                <Link
                  href={buildInboxHref({ filter: activeFilter })}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </Link>
              </div>

              <InboxComposer
                mode="compose"
                fromEmail={config.fromEmail}
                resendConfigured={config.resendConfigured}
                bookingUrl={SITE_CONFIG.bookingUrl}
                defaultTo={params.to || ""}
                defaultSubject={params.subject || ""}
                defaultRecipientName={params.name}
                leadId={params.leadId}
              />
            </div>
          ) : selectedThread ? (
            <div className="space-y-6">
              {/* Thread Header & Actions */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div className="min-w-0 space-y-1">
                  <h2 className="text-lg font-bold text-white break-words">
                    {selectedThread.subject}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {selectedThread.counterpartyName
                      ? `${selectedThread.counterpartyName} <${selectedThread.counterpartyEmail}>`
                      : selectedThread.counterpartyEmail}
                  </p>
                  {selectedThread.leadId && (
                    <Link
                      href="/admin/leads"
                      className="inline-flex items-center gap-1 text-xs text-emerald-300 hover:text-emerald-200 pt-1"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Linked to CRM Lead
                    </Link>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <form action={markThreadReadAction}>
                    <input type="hidden" name="threadId" value={selectedThread.threadId} />
                    <input type="hidden" name="read" value="false" />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      <MailOpen className="w-3.5 h-3.5" />
                      Mark unread
                    </button>
                  </form>

                  <form action={archiveThreadAction}>
                    <input type="hidden" name="threadId" value={selectedThread.threadId} />
                    <input
                      type="hidden"
                      name="archived"
                      value={selectedThread.archived ? "false" : "true"}
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
                    >
                      {selectedThread.archived ? (
                        <>
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          Move to Inbox
                        </>
                      ) : (
                        <>
                          <Archive className="w-3.5 h-3.5" />
                          Archive
                        </>
                      )}
                    </button>
                  </form>

                  <ConfirmForm
                    action={deleteThreadAction}
                    id={selectedThread.threadId}
                    message="Delete this entire email conversation permanently?"
                  >
                    Delete
                  </ConfirmForm>
                </div>
              </div>

              {/* Conversation Messages */}
              <div className="space-y-4 max-h-[48vh] overflow-y-auto pr-1">
                {selectedThread.messages.map((msg) => {
                  const isOutbound = msg.direction === "outbound";
                  return (
                    <article
                      key={msg.id}
                      className={cn(
                        "rounded-xl border p-4 space-y-2.5",
                        isOutbound
                          ? "bg-blue-600/10 border-blue-500/25 ml-4"
                          : "bg-white/[0.03] border-white/10 mr-4"
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          {isOutbound ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-medium">
                              <ArrowUpRight className="w-3 h-3" />
                              Sent · {msg.fromName || msg.from}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-slate-200 font-medium">
                              <ArrowDownLeft className="w-3 h-3 text-emerald-400" />
                              {msg.fromName ? `${msg.fromName} (${msg.from})` : msg.from}
                            </span>
                          )}
                        </div>
                        <time className="text-slate-500" dateTime={msg.createdAt}>
                          {new Date(msg.createdAt).toLocaleString("en-US", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </time>
                      </div>

                      <div className="text-sm text-slate-200 whitespace-pre-wrap break-words leading-relaxed">
                        {msg.bodyText}
                      </div>

                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="pt-2 border-t border-white/10 space-y-1">
                          <p className="text-[11px] text-slate-400">
                            Attachments (full files available in your Gmail backup copy):
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {msg.attachments.map((att, idx) => (
                              <span
                                key={`${att.filename}-${idx}`}
                                className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-slate-300"
                              >
                                <Paperclip className="w-3 h-3 text-blue-400" />
                                {att.filename}
                                <span className="text-slate-500">
                                  ({formatBytes(att.size)})
                                </span>
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Reply Composer */}
              <div className="pt-4 border-t border-white/10">
                <InboxComposer
                  mode="reply"
                  fromEmail={config.fromEmail}
                  resendConfigured={config.resendConfigured}
                  bookingUrl={SITE_CONFIG.bookingUrl}
                  defaultTo={selectedThread.counterpartyEmail}
                  defaultSubject={replySubject}
                  defaultRecipientName={selectedThread.counterpartyName}
                  threadId={selectedThread.threadId}
                  leadId={selectedThread.leadId}
                />
              </div>
            </div>
          ) : (
            <div className="py-16 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto text-blue-400">
                <Mail className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-white">
                  Select a conversation or start a new email
                </h2>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Read incoming replies, view linked CRM leads, and reply directly from{" "}
                  {config.fromAddress} without switching to personal Gmail.
                </p>
              </div>
              <Link
                href={buildInboxHref({ filter: activeFilter, compose: "1" })}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-4 py-2 text-sm font-semibold text-white transition-colors"
              >
                <PenSquare className="w-4 h-4" />
                Compose email
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
