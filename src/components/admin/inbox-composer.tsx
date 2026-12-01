"use client";

import * as React from "react";
import { useActionState } from "react";
import { Send, Sparkles, AlertCircle } from "lucide-react";
import { sendEmailAction } from "@/app/admin/actions";
import { SubmitButton, fieldClass, labelClass } from "@/components/admin/form-controls";
import { cn } from "@/lib/cn";

interface InboxComposerProps {
  mode: "compose" | "reply";
  fromEmail: string;
  resendConfigured: boolean;
  bookingUrl?: string;
  defaultTo?: string;
  defaultSubject?: string;
  defaultRecipientName?: string;
  threadId?: string;
  leadId?: string;
}

export function InboxComposer({
  mode,
  fromEmail,
  resendConfigured,
  bookingUrl,
  defaultTo = "",
  defaultSubject = "",
  defaultRecipientName,
  threadId,
  leadId,
}: InboxComposerProps) {
  const [state, formAction] = useActionState(sendEmailAction, undefined);
  const [body, setBody] = React.useState("");

  React.useEffect(() => {
    if (state?.success) {
      setBody("");
    }
  }, [state?.success]);

  const greetingName = defaultRecipientName?.split(/\s+/)[0] || "there";

  const templates = [
    {
      label: "Book 30-min call",
      text: `Hi ${greetingName},\n\nThanks for reaching out to Scarci Digital! I'd love to learn more about what you're building and walk through timeline and architecture options.\n\n${
        bookingUrl
          ? `You can grab a 30-minute slot directly on our calendar here:\n${bookingUrl}`
          : "What days and times work best for a quick 30-minute intro call this week?"
      }\n\nBest,\nScarci Digital`,
    },
    {
      label: "Ask scope questions",
      text: `Hi ${greetingName},\n\nThanks for getting in touch with Scarci Digital. To put together a clear fixed-milestone scope and estimate, could you share a bit more on:\n\n1. The main problem the software should solve for your users\n2. Any must-have integrations (payments, CRM, third-party APIs)\n3. Your target launch window\n\nHappy to jump on a quick call if that's easier.\n\nBest,\nScarci Digital`,
    },
    {
      label: "Quick follow-up",
      text: `Hi ${greetingName},\n\nJust checking back in on your project — let me know if you have any questions or if you'd like to schedule a quick call to talk through next steps.\n\nBest,\nScarci Digital`,
    },
  ];

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="mode" value={mode} />
      {threadId && <input type="hidden" name="threadId" value={threadId} />}
      {leadId && <input type="hidden" name="leadId" value={leadId} />}

      {!resendConfigured && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p>
            <strong>RESEND_API_KEY</strong> is not set yet, so sending is disabled until you
            add your Resend API key in <code>.env.local</code> (and Vercel).
          </p>
        </div>
      )}

      <div className="text-xs text-slate-400">
        From: <span className="text-slate-200 font-medium">{fromEmail}</span>
      </div>

      {mode === "compose" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="compose-to" className={labelClass}>
              To (client email) *
            </label>
            <input
              id="compose-to"
              name="to"
              type="email"
              required
              defaultValue={defaultTo}
              placeholder="client@company.com"
              className={fieldClass}
            />
          </div>
          <div>
            <label htmlFor="compose-subject" className={labelClass}>
              Subject *
            </label>
            <input
              id="compose-subject"
              name="subject"
              type="text"
              required
              defaultValue={defaultSubject}
              placeholder="Following up on your Scarci Digital inquiry"
              className={fieldClass}
            />
          </div>
        </div>
      ) : (
        <>
          <input type="hidden" name="to" value={defaultTo} />
          <input type="hidden" name="subject" value={defaultSubject} />
          <div className="text-xs text-slate-400">
            Replying to <span className="text-slate-200 font-medium">{defaultTo}</span> ·{" "}
            <span className="text-slate-300">{defaultSubject}</span>
          </div>
        </>
      )}

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <label htmlFor={`email-body-${mode}`} className="text-xs font-semibold text-slate-300">
            {mode === "compose" ? "Message *" : "Your reply *"}
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Quick insert:
            </span>
            {templates.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => setBody(tpl.text)}
                className="text-[11px] px-2 py-0.5 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <textarea
          id={`email-body-${mode}`}
          name="body"
          required
          rows={mode === "compose" ? 8 : 5}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={
            mode === "compose"
              ? "Write your email to the client..."
              : "Write your reply..."
          }
          className={cn(fieldClass, "resize-y leading-relaxed")}
        />
      </div>

      {state?.error && (
        <p className="text-sm text-red-400" role="alert">
          {state.error}
        </p>
      )}
      {state?.success && (
        <p className="text-sm text-emerald-400" role="status">
          {state.success}
        </p>
      )}

      <div className="flex items-center justify-end gap-3">
        <SubmitButton variant="primary">
          <Send className="w-4 h-4" />
          {mode === "compose" ? "Send email" : "Send reply"}
        </SubmitButton>
      </div>
    </form>
  );
}
