"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Inbox,
  Mail,
  Briefcase,
  MessageSquareQuote,
  HelpCircle,
} from "lucide-react";
import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/inbox", label: "Inbox", icon: Mail },
  { href: "/admin/leads", label: "Leads", icon: Inbox },
  { href: "/admin/projects", label: "Case studies", icon: Briefcase },
  { href: "/admin/testimonials", label: "Testimonials", icon: MessageSquareQuote },
  { href: "/admin/faqs", label: "FAQs", icon: HelpCircle },
];

export function AdminNav({ unreadCount = 0 }: { unreadCount?: number }) {
  const pathname = usePathname();
  return (
    <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar">
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
        const showBadge = href === "/admin/inbox" && unreadCount > 0;
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors",
              active ? "bg-blue-600/20 text-white" : "text-slate-400 hover:text-white hover:bg-white/5"
            )}
          >
            <span className="flex items-center gap-2.5">
              <Icon className="w-4 h-4" />
              {label}
            </span>
            {showBadge && (
              <span className="px-1.5 py-0.5 text-[11px] font-bold leading-none rounded-full bg-blue-500 text-white">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
