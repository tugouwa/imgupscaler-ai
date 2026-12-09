"use client";

// The contact form: posts to the site's own Worker, which stores the message
// in D1. One status line reports what happened.
import { useState } from "react";

export default function ContactForm() {
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus("Sending…");
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: data.get("name") || "",
          email: data.get("email"),
          kind: data.get("kind") || "",
          message: data.get("message"),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && body.ok) {
        setStatus("Message stored — we reply by email, usually within two working days.");
        form.reset();
      } else if (res.status === 429) {
        setStatus("Too many messages from this address just now. Try again later.");
      } else if (res.status === 400) {
        setStatus("Please fill in a valid email and a message before sending.");
      } else {
        setStatus(body.error ? `Sending failed: ${body.error}` : "Sending failed — please try again.");
      }
    } catch {
      setStatus("Sending failed — please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={onSubmit}>
      <label className="field">
        <span className="field-label">Your name</span>
        <input className="input" type="text" name="name" autoComplete="name" />
      </label>
      <label className="field">
        <span className="field-label">Email (for the reply)</span>
        <input className="input" type="email" name="email" required autoComplete="email" />
      </label>
      <label className="field">
        <span className="field-label">What is it about?</span>
        <select className="select" name="kind" defaultValue="billing">
          <option value="result">A result that looks wrong</option>
          <option value="billing">A plan, charge or billing question</option>
          <option value="feature">A feature request or missing option</option>
          <option value="privacy">A privacy or deletion request</option>
        </select>
      </label>
      <label className="field">
        <span className="field-label">Message</span>
        <textarea className="textarea" name="message" rows={6} required />
      </label>
      <button type="submit" className="btn btn-primary" disabled={busy} aria-busy={busy}>
        {busy ? "Sending…" : "Send message"}
      </button>
      <p className="contact-status" data-shipsite-status role="status" aria-live="polite">
        {status}
      </p>
    </form>
  );
}
