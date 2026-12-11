"use client";
// The contact form: the page's working message form. It posts to the site's
// own Worker (/api/_site/contact), which stores the message in the site's
// D1 table and answers whether it was stored; the status line under the
// button says so, live for screen readers too.
import { useState, type FormEvent } from "react";

export type ContactStrings = {
  nameLabel: string;
  emailLabel: string;
  messageLabel: string;
  send: string;
  sending: string;
  sent: string;
  failed: string;
};

export default function ContactForm({ strings }: { strings: ContactStrings }) {
  const [tone, setTone] = useState<"idle" | "busy" | "ok" | "error">("idle");
  const [status, setStatus] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (tone === "busy") return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setTone("busy");
    setStatus(strings.sending);
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
          path: window.location.pathname,
        }),
      });
      const body = (await response.json().catch(() => null)) as { stored?: boolean; message?: string } | null;
      if (response.ok && body?.stored) {
        setTone("ok");
        setStatus(body.message || strings.sent);
        form.reset();
      } else {
        setTone("error");
        setStatus(body?.message || strings.failed);
      }
    } catch {
      setTone("error");
      setStatus(strings.failed);
    }
  }

  return (
    <form className="ss-form" data-shipsite-contact onSubmit={onSubmit}>
      <div className="ss-field">
        <label htmlFor="contact-name">{strings.nameLabel}</label>
        <input id="contact-name" name="name" type="text" autoComplete="name" maxLength={200} />
      </div>
      <div className="ss-field">
        <label htmlFor="contact-email">{strings.emailLabel}</label>
        <input id="contact-email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="ss-field">
        <label htmlFor="contact-message">{strings.messageLabel}</label>
        <textarea id="contact-message" name="message" rows={7} required />
      </div>
      <div className="ss-form-foot">
        <button type="submit" className="ss-primary ss-form-send" aria-busy={tone === "busy"}>
          {tone === "busy" ? strings.sending : strings.send}
        </button>
        <p
          className={"ss-status" + (tone === "ok" ? " is-ok" : tone === "error" ? " is-error" : "")}
          data-shipsite-status
          role="status"
          aria-live="polite"
        >
          {status}
        </p>
      </div>
    </form>
  );
}
