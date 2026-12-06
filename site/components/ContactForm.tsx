"use client";

import { useRef, useState } from "react";
import { services } from "@/lib/content";
import { dept, mailHref } from "@/lib/contact";

type Fields = { name: string; email: string; company: string; region: string; need: string; message: string };
type Errors = Partial<Record<keyof Fields, string>>;

const empty: Fields = { name: "", email: "", company: "", region: "", need: "", message: "" };

function validate(f: Fields): Errors {
  const e: Errors = {};
  if (f.name.trim().length < 2) e.name = "Please tell us your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.trim())) e.email = "Please enter a valid email address.";
  if (f.region !== "US" && f.region !== "CA") e.region = "Choose United States or Canada.";
  if (!f.need) e.need = "Choose the closest match — we’ll route it.";
  if (f.message.trim().length < 10) e.message = "A sentence or two helps us prepare (10+ characters).";
  return e;
}

/** Dev posts at the local CRM. Production posts only when NEXT_PUBLIC_CRM_URL is set. */
function intakeUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_CRM_URL?.replace(/\/$/, "");
  if (configured) return `${configured}/api/intake`;
  if (process.env.NODE_ENV === "development") return "http://127.0.0.1:3001/api/intake";
  return null;
}

export default function ContactForm() {
  const [fields, setFields] = useState<Fields>(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const general = dept("general");

  const set = (k: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const value = e.target.value;
    setFields((f) => ({ ...f, [k]: value }));
    if (errors[k]) setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validate(fields);
    setErrors(found);
    setFormError(null);
    const firstBad = Object.keys(found)[0];
    if (firstBad) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstBad}"]`)?.focus();
      return;
    }
    const url = intakeUrl();
    if (!url) {
      setFormError(`This build is not connected to the CRM yet. Email ${general.email} and we will reply.`);
      return;
    }
    setSubmitting(true);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: fields.name,
          email: fields.email,
          company: fields.company,
          region: fields.region,
          need: fields.need,
          message: fields.message,
        }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setFormError(data?.error || `We could not send that. Email ${general.email} and we will reply.`);
        return;
      }
      setSent(true);
      requestAnimationFrame(() => successRef.current?.focus());
    } catch {
      setFormError(`We could not reach the desk. Email ${general.email} and we will reply.`);
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div className="form-success" role="status" tabIndex={-1} ref={successRef}>
        <p className="eyebrow">Received</p>
        <h3 className="display-s">Thank you, {fields.name.trim().split(" ")[0]}.</h3>
        <p>
          Your note about <strong>{fields.need}</strong> is in. A partner will reply to{" "}
          <strong>{fields.email}</strong>.
        </p>
        <p className="fineprint">
          You can also write to <a href={mailHref(general.email)}>{general.email}</a>.
        </p>
        <button
          type="button"
          className="btn btn--ghost btn--small"
          onClick={() => {
            setFields(empty);
            setSent(false);
          }}
        >
          Send another
        </button>
      </div>
    );
  }

  const field = (k: keyof Fields) => ({
    id: `f-${k}`,
    name: k,
    value: fields[k],
    onChange: set(k),
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `f-${k}-err` : undefined,
  });

  const err = (k: keyof Fields) =>
    errors[k] ? (
      <p className="field__error" id={`f-${k}-err`}>
        {errors[k]}
      </p>
    ) : null;

  return (
    <form className="form" noValidate onSubmit={onSubmit} ref={formRef} aria-label="Contact form">
      <div className="form__row">
        <div className="field">
          <label htmlFor="f-name">Name</label>
          <input type="text" autoComplete="name" required {...field("name")} />
          {err("name")}
        </div>
        <div className="field">
          <label htmlFor="f-email">Email</label>
          <input type="email" autoComplete="email" required {...field("email")} />
          {err("email")}
        </div>
      </div>
      <div className="form__row">
        <div className="field">
          <label htmlFor="f-company">
            Company <span className="field__opt">optional</span>
          </label>
          <input type="text" autoComplete="organization" {...field("company")} />
        </div>
        <div className="field">
          <label htmlFor="f-region">Where you are</label>
          <select required {...field("region")}>
            <option value="" disabled>
              Choose one
            </option>
            <option value="US">United States</option>
            <option value="CA">Canada</option>
          </select>
          {err("region")}
        </div>
      </div>
      <div className="field">
        <label htmlFor="f-need">What you need</label>
        <select required {...field("need")}>
          <option value="" disabled>
            Choose one
          </option>
          {services.map((s) => (
            <option key={s.slug} value={s.title}>
              {s.title}
            </option>
          ))}
          <option value="A package (Launch, Grow or Scale)">A package (Launch, Grow or Scale)</option>
          <option value="Not sure yet">Not sure yet</option>
        </select>
        {err("need")}
      </div>
      <div className="field">
        <label htmlFor="f-message">Message</label>
        <textarea rows={5} required {...field("message")} />
        {err("message")}
      </div>
      {formError ? (
        <p className="field__error" role="alert">
          {formError}
        </p>
      ) : null}
      <div className="form__foot">
        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? "Sending…" : "Send message"}
        </button>
        <p className="fineprint">We only use these details to reply to you.</p>
      </div>
    </form>
  );
}
