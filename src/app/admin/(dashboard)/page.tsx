import Link from "next/link";
import {
  Inbox,
  Mail,
  Briefcase,
  MessageSquareQuote,
  HelpCircle,
  ArrowRight,
  PenSquare,
} from "lucide-react";
import { requireAdmin } from "@/lib/admin-auth";
import { listLeads, leadSourceLabel } from "@/lib/leads";
import { listThreads } from "@/lib/emails";
import { readFaqs, readProjects, readTestimonials } from "@/lib/content";

export const metadata = { title: "Overview" };

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [leads, threads, projects, testimonials, faqs] = await Promise.all([
    listLeads(),
    listThreads({ filter: "inbox" }),
    readProjects(),
    readTestimonials(),
    readFaqs(),
  ]);
  const newLeads = leads.filter((l) => l.status === "new");
  const unreadEmails = threads.reduce((sum, t) => sum + t.unreadCount, 0);

  const cards = [
    {
      label: "Unread emails",
      value: unreadEmails,
      sub: `${threads.length} active thread${threads.length === 1 ? "" : "s"}`,
      href: "/admin/inbox",
      icon: Mail,
    },
    {
      label: "New leads",
      value: newLeads.length,
      sub: `${leads.length} total`,
      href: "/admin/leads",
      icon: Inbox,
    },
    {
      label: "Case studies",
      value: projects.length,
      sub: `${projects.filter((p) => p.featured).length} featured on home`,
      href: "/admin/projects",
      icon: Briefcase,
    },
    {
      label: "Testimonials",
      value: testimonials.length,
      sub: "Shown on home & work",
      href: "/admin/testimonials",
      icon: MessageSquareQuote,
    },
    {
      label: "FAQs",
      value: faqs.length,
      sub: "Shown on home page",
      href: "/admin/faqs",
      icon: HelpCircle,
    },
  ];

  return (
    <div className="space-y-8 max-w-6xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-white">Overview</h1>
        <Link
          href="/admin/inbox?compose=1"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-sm font-semibold text-white transition-colors"
        >
          <PenSquare className="w-4 h-4" />
          Compose email
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        {cards.map(({ label, value, sub, href, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className="rounded-xl bg-[#0A1628] border border-white/10 hover:border-blue-500/40 p-5 transition-colors"
          >
            <div className="flex items-center justify-between text-slate-400 text-sm">
              {label}
              <Icon className="w-4 h-4" />
            </div>
            <p className="mt-3 text-3xl font-bold text-white">{value}</p>
            <p className="mt-1 text-xs text-slate-500">{sub}</p>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-xl bg-[#0A1628] border border-white/10">
          <div className="flex items-center justify-between p-5 border-b border-white/10">
            <h2 className="font-semibold text-white">Latest leads</h2>
            <Link
              href="/admin/leads"
              className="text-sm text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
            >
              All leads <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          {leads.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">
              No leads yet. Contact form, chat, and newsletter submissions will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-white/5">
              {leads.slice(0, 6).map((lead) => (
                <li
                  key={lead.id}
                  className="p-5 flex flex-wrap items-center justify-between gap-2 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-white truncate">
                      {lead.name || lead.email || lead.phone}
                    </p>
                    <p className="text-xs text-slate-500">
                      {leadSourceLabel(lead.source)}
                      {lead.service ? ` · ${lead.service}` : ""}
                    </p>
                  </div>
                  <time className="text-xs text-slate-500" dateTime={lead.createdAt}>
                    {new Date(lead.createdAt).toLocaleString("en-US", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl bg-[#0A1628] border border-white/10">
          <div className="flex items-center justify-between p-5 border-b border-white/10">
            <h2 className="font-semibold text-white">Recent email threads</h2>
            <Link
              href="/admin/inbox"
              className="text-sm text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
            >
              Open inbox <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          {threads.length === 0 ? (
            <p className="p-5 text-sm text-slate-500">
              No email threads yet. Incoming emails to hello@scarcidigital.com and sent replies will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-white/5">
              {threads.slice(0, 6).map((thread) => (
                <li key={thread.threadId}>
                  <Link
                    href={`/admin/inbox?thread=${encodeURIComponent(thread.threadId)}`}
                    className="p-5 flex items-center justify-between gap-3 text-sm hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-white truncate flex items-center gap-2">
                        {thread.unreadCount > 0 && (
                          <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0" />
                        )}
                        <span className="truncate">{thread.subject}</span>
                      </p>
                      <p className="text-xs text-slate-400 truncate mt-0.5">
                        {thread.counterpartyName
                          ? `${thread.counterpartyName} (${thread.counterpartyEmail})`
                          : thread.counterpartyEmail}
                      </p>
                    </div>
                    <time
                      className="text-xs text-slate-500 shrink-0"
                      dateTime={thread.lastMessageAt}
                    >
                      {new Date(thread.lastMessageAt).toLocaleString("en-US", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </time>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
