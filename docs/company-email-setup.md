# Scarci Digital — Company Email Setup Guide (`hello@scarcidigital.com`)

A simple, step-by-step checklist for running **`hello@scarcidigital.com`** (receive, reply, share with Drew, and connect to the website contact form) for **$0/month** using **Cloudflare Email Routing + Resend + Gmail**.

---

## How Everything Fits Together (The Big Picture)

```text
Client emails hello@scarcidigital.com
   │
   ▼
Cloudflare Email Routing (FREE)
   │  forwards to
   ▼
Your Gmail (work.mohammadarif@gmail.com)
   │  Gmail Filter copies ONLY hello@ / leads@ emails to
   ▼
Drew's Gmail (drewblon20@gmail.com)

When YOU reply or compose as hello@scarcidigital.com:
   Gmail ("Send mail as") ──► Resend SMTP ──► Client sees "Scarci Digital <hello@scarcidigital.com>"

When someone fills out the Website Contact Form / Chat:
   Website (src/lib/leads.ts) ──► Resend API ──► sends from leads@scarcidigital.com
                                                to hello@scarcidigital.com (both you & Drew get it!)
```

---

## Part 0: What Is Already Done ✅

- [x] Domain `scarcidigital.com` is active on **Cloudflare** (`Drewblon20@gmail.com` account).
- [x] **Resend** sending DNS records are already in Cloudflare DNS (`send.scarcidigital.com`, `rsend.scarcidigital.com`, `resend._domainkey`, `_dmarc`).
- [x] Removed the conflicting Resend Receiving `MX` record (`receive-apne1.forge.rmta.net`).
- [x] **Cloudflare Email Routing** is now **Enabled** (`DNS records: Locked`) for `scarcidigital.com`.
- [x] Added `drewblon20@gmail.com` in your Gmail **Forwarding and POP/IMAP** settings *(waiting on Drew to verify tomorrow)*.

> **DNS Rule — Do NOT delete these existing records in Cloudflare:**
> - `scarcidigital.com` & `www.scarcidigital.com` (`CNAME` → Vercel website)
> - `send.scarcidigital.com`, `rsend.scarcidigital.com`, `resend._domainkey` (Resend sending)
> - `_dmarc.scarcidigital.com` (email security)
> - Cloudflare Email Routing's locked `MX` & `SPF` records

---

## Part 1: What You Can Finish Today (Without Drew)

### 1A. Verify Your Gmail in Cloudflare
- [ ] In Cloudflare, go to **Email Service → Email Routing → Destination addresses**.
- [ ] If `work.mohammadarif@gmail.com` is not listed yet, type it in the bottom box and click **Add address**.
- [ ] Open your Gmail (`work.mohammadarif@gmail.com`) and click **Verify email address** in Cloudflare's email.
- [ ] Refresh Cloudflare and confirm status is **Verified** (green).

### 1B. Create Your Custom Company Addresses in Cloudflare
- [ ] In Cloudflare, go to **Email Service → Email Routing** and click **`scarcidigital.com`**.
- [ ] Open the **Routing rules** tab → under **Custom addresses**, click **Create address**:
  - **Custom address:** `hello` *(creates `hello@scarcidigital.com`)*
  - **Action:** `Send to an email`
  - **Destination:** `work.mohammadarif@gmail.com`
  - Click **Save**.
- [ ] *(Optional)* Repeat once more for **`leads@scarcidigital.com`** → `work.mohammadarif@gmail.com`.

### 1C. Quick Receive Test
- [ ] From a different email address (or ask a friend), send a test email to **`hello@scarcidigital.com`**.
- [ ] Confirm it arrives in `work.mohammadarif@gmail.com`.

---

## Part 2: What You & Drew Finish Tomorrow (~10 Minutes Total)

### 2A. Share Incoming Company Emails with Drew (Gmail Filter)
- [ ] Ask Drew to open the Gmail verification email sent to **`drewblon20@gmail.com`** and click **Confirm** *(if expired, click **Re-send email** in your Gmail → Settings → Forwarding and POP/IMAP)*.
- [ ] **Important:** On your Gmail **Forwarding and POP/IMAP** tab, keep **"Disable forwarding"** selected *(so personal emails are NOT forwarded to Drew)*.
- [ ] Click the **`Filters and Blocked Addresses`** tab → **Create a new filter**.
- [ ] In the **`To`** field, type:
  ```text
  hello@scarcidigital.com OR leads@scarcidigital.com
  ```
- [ ] Click **Create filter**.
- [ ] Check **`Forward it to:`** → select **`drewblon20@gmail.com`**.
- [ ] *(Optional)* Also check **`Apply the label:`** → create a label called `Scarci Digital`.
- [ ] Click **Create filter**.

### 2B. Get the Resend API Key (`re_...`)
- [ ] With Drew, log into [resend.com](https://resend.com) (the account that already has `scarcidigital.com` added).
- [ ] *(Optional tidy-up)* Under **Domains → `scarcidigital.com`**, toggle **Receiving** OFF (since Cloudflare handles receiving now). Make sure **Sending** shows **Verified** (green).
- [ ] Go to **API Keys → Create API Key**:
  - **Name:** `Scarci Digital Platform & Gmail`
  - **Permission:** `Sending access` (Domain: `scarcidigital.com`)
  - Copy the key (starts with `re_...`) and save it safely — Resend only shows it once.

### 2C. Enable Sending FROM `hello@scarcidigital.com` in Gmail
*(You do this in your Gmail; Drew can repeat the exact same steps in Drew's Gmail if Drew also wants to reply as `hello@scarcidigital.com`.)*

- [ ] Open Gmail (desktop) → **Settings (⚙️) → See all settings → Accounts and Import**.
- [ ] Under **`Send mail as:`**, click **`Add another email address`**.
- [ ] Page 1 of popup:
  - **Name:** `Scarci Digital` *(or `Mohammad Arif | Scarci Digital`)*
  - **Email address:** `hello@scarcidigital.com`
  - Keep **"Treat as an alias"** checked → click **Next Step**.
- [ ] Page 2 of popup (SMTP settings):
  - **SMTP Server:** `smtp.resend.com`
  - **Port:** `465`
  - **Username:** `resend`
  - **Password:** paste your `re_...` Resend API key
  - Select **Secured connection using SSL** → click **Add Account**.
- [ ] Gmail emails a confirmation code/link to `hello@scarcidigital.com` → it lands right in your Gmail inbox → click the link (or enter the code).
- [ ] Back under **`Accounts and Import → Send mail as:`**, select:
  - **`Reply from the same address the message was sent to`**

**How to use it every day:** Click **Compose** or **Reply** in Gmail → click the **`From`** dropdown → select **`hello@scarcidigital.com`**. Clients only ever see `hello@scarcidigital.com`.

### 2D. Connect the Website (`.env.local` & Vercel)
- [ ] Update **`.env.local`** on your computer:
  ```env
  RESEND_API_KEY=re_paste_your_actual_key_here
  LEAD_FROM_EMAIL="Scarci Digital <leads@scarcidigital.com>"
  LEAD_NOTIFICATION_EMAIL=hello@scarcidigital.com
  ```
- [ ] Add the **exact same 3 variables** in **Vercel → Project (`scarcidigital`) → Settings → Environment Variables** (Production & Preview).
- [ ] **Redeploy** the Vercel project so the new environment variables take effect.

*(Optional later: Update `NEXT_PUBLIC_BOOKING_URL` in `.env.local` and Vercel once you create a Scarci Digital Cal.com link instead of your personal one.)*

---

## Part 3: Final 2-Minute Test (Verify Everything Works!)

- [ ] **Test 1 — Contact Form:** Go to `https://www.scarcidigital.com/contact` and submit a test inquiry with a test email address.
  - Check that the lead alert arrives in **your Gmail** AND **Drew's Gmail**.
  - Check that it came from **`Scarci Digital <leads@scarcidigital.com>`**.
- [ ] **Test 2 — Replying to a Client:** Click **Reply** on that lead alert in Gmail.
  - Confirm **To** is automatically the client's email (your code in `src/lib/leads.ts` sets `reply_to`).
  - Confirm **From** is **`hello@scarcidigital.com`**.
  - Send the reply and confirm the test email receives it cleanly from `hello@scarcidigital.com`.

---

## Optional Future Upgrade
If you ever want a **standalone company inbox** (separate from personal Gmail, with its own Google Calendar & Drive under `@scarcidigital.com`), you can switch later to **Google Workspace (~$7/mo)** or **Zoho Mail Free** — you'll just swap the MX records in Cloudflare and keep using Resend for the website.
