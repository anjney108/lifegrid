"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (
      phone.trim() &&
      !/^(?:\+[1-9]\d{0,2}[\s-]?)?\d{5}[\s-]?\d{5}$/.test(phone.trim())
    ) {
      setError(
        "Enter a valid 10-digit phone number (optional country code, e.g. +91 98765 43210)."
      );
      return;
    }
    setSubmitting(true);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = (await res.json()) as { error?: string; message?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to send your message.");
        return;
      }

      setSuccess(
        data.message ??
          "Thank you for reaching out. Our team will get back to you soon."
      );
      setName("");
      setEmail("");
      setPhone("");
      setSubject("");
      setMessage("");
    } catch {
      setError("Network error while sending message.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900/75 dark:backdrop-blur-xl p-6 shadow-sm sm:p-8"
    >
      {error ? (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#E04F5F]"
        >
          {error}
        </div>
      ) : null}

      {success ? (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-purple-200 bg-purple-50 px-4 py-3 text-sm text-[#7C3AED] dark:text-purple-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {success}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label
            htmlFor="contact-name"
            className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
          >
            Your Name
          </label>
          <input
            id="contact-name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="contact-email"
            className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
          >
            Email Address
          </label>
          <input
            id="contact-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="contact-phone"
            className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
          >
            Phone <span className="text-[#64748B] dark:text-slate-400">(optional)</span>
          </label>
          <input
            id="contact-phone"
            type="tel"
            maxLength={16}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98765 43210"
            className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="contact-subject"
            className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
          >
            Subject <span className="text-[#64748B] dark:text-slate-400">(optional)</span>
          </label>
          <input
            id="contact-subject"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Hospital onboarding / Support"
            className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
          />
        </div>

        <div className="sm:col-span-2">
          <label
            htmlFor="contact-message"
            className="mb-1.5 block text-sm font-medium text-[#0F172A] dark:text-slate-100"
          >
            Message
          </label>
          <textarea
            id="contact-message"
            required
            minLength={10}
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell us how we can help..."
            className="w-full rounded-xl border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-sm text-[#0F172A] dark:text-slate-100 focus:border-[#7C3AED] focus:outline-none"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-200 hover:from-violet-700 hover:to-indigo-700 active:scale-[0.98] disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Sending...
          </>
        ) : (
          <>
            <Send className="h-4 w-4" />
            Send Message
          </>
        )}
      </button>
    </form>
  );
}
