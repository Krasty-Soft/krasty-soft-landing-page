"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

import { Modal } from "@/components/ui";
import type { LeadMagnet } from "@/lib/lead-magnets";

const STORAGE_KEY = "lead-email";
const FALLBACK_ERROR = "Something went wrong. Please try again.";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const labelClass = "mb-2 block text-sm font-medium tracking-wide text-white/70";
const inputBase =
  "w-full rounded-[var(--radius-md)] bg-white/[0.04] px-4 py-3 text-[0.9375rem] text-white placeholder:text-white/35 outline-none border transition-[border-color,box-shadow,background-color] duration-200 focus:bg-white/[0.06] focus:border-[var(--brand-red)] focus:shadow-[0_0_0_3px_rgba(229,6,6,0.15)]";
const errText = "mt-1.5 text-sm text-[var(--brand-red)]";

type FieldErrors = { email?: string; consent?: string };

const ctaClass =
  "inline-flex items-center justify-center px-6 py-3.5 rounded-lg font-semibold disabled:opacity-60 disabled:cursor-not-allowed";
const ctaStyle = {
  background: "linear-gradient(135deg, var(--brand-red), #c92a2a)",
  color: "white",
  boxShadow: "0 8px 24px rgba(229, 6, 6, 0.28)",
  cursor: "pointer",
  border: "none",
  textDecoration: "none",
};
const ctaMotion = {
  whileHover: { scale: 1.02 },
  whileTap: { scale: 0.98 },
  transition: { duration: 0.2 },
};

function readSavedEmail(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function saveEmail(email: string) {
  try {
    localStorage.setItem(STORAGE_KEY, email);
  } catch {}
}

function MaterialLink({
  magnet,
  children,
  onClick,
}: {
  magnet: LeadMagnet;
  children: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <motion.a
      href={magnet.url}
      target="_blank"
      rel="noopener noreferrer"
      className={ctaClass}
      style={ctaStyle}
      onClick={onClick}
      {...ctaMotion}
    >
      {children}
    </motion.a>
  );
}

export function LeadMagnetButton({ magnet }: { magnet: LeadMagnet }) {
  const [mounted, setMounted] = useState(false);
  const [savedEmail, setSavedEmail] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [loadedAt, setLoadedAt] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [done, setDone] = useState(false);

  useEffect(() => {
    setMounted(true);
    setSavedEmail(readSavedEmail());
  }, []);

  const close = useCallback(() => setIsOpen(false), []);

  function open() {
    setError("");
    setErrors({});
    setLoadedAt(Date.now());
    setIsOpen(true);
  }

  function notifyReturning() {
    const data = new FormData();
    data.set("email", savedEmail);
    data.set("label", magnet.label);
    data.set("page", location.pathname);
    data.set("returning", "1");
    navigator.sendBeacon?.("/api/lead-magnet", data);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") || "").trim();

    const next: FieldErrors = {};
    if (!EMAIL_REGEX.test(email))
      next.email = "Please enter a valid email address.";
    if (data.get("consent") !== "on")
      next.consent = "Please agree so we can send you the material.";
    setErrors(next);
    if (Object.keys(next).length) return;

    data.set("email", email);
    data.set("label", magnet.label);
    data.set("page", location.pathname);
    data.set("form_loaded_at", String(loadedAt));

    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/lead-magnet", {
        method: "POST",
        body: data,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        setError(body?.error || FALLBACK_ERROR);
        return;
      }
      saveEmail(email);
      setSavedEmail(email);
      setDone(true);
    } catch {
      setError(FALLBACK_ERROR);
    } finally {
      setSubmitting(false);
    }
  }

  if (savedEmail && !isOpen) {
    return (
      <MaterialLink magnet={magnet} onClick={notifyReturning}>
        {magnet.label}
      </MaterialLink>
    );
  }

  return (
    <>
      <motion.button
        type="button"
        onClick={open}
        className={ctaClass}
        style={ctaStyle}
        {...ctaMotion}
      >
        {magnet.label}
      </motion.button>
      {mounted &&
        createPortal(
          <Modal isOpen={isOpen} onClose={close} title={magnet.label}>
            {done ? (
              <div className="flex flex-col items-start gap-6">
                <p style={{ color: "var(--text-secondary)" }}>
                  Thanks! Your material is ready.
                </p>
                <MaterialLink magnet={magnet}>
                  {magnet.kind === "file" ? "Download the file" : "Open the link"}
                </MaterialLink>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="flex flex-col gap-5"
              >
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: "-9999px",
                    width: "1px",
                    height: "1px",
                    overflow: "hidden",
                  }}
                >
                  <label htmlFor={`lm-company-website-${magnet.id}`}>
                    Company website
                  </label>
                  <input
                    id={`lm-company-website-${magnet.id}`}
                    type="text"
                    name="company_website"
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>
                <div>
                  <label htmlFor={`lm-email-${magnet.id}`} className={labelClass}>
                    Email <span className="text-[var(--brand-red)]">*</span>
                  </label>
                  <input
                    id={`lm-email-${magnet.id}`}
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="jane@company.com"
                    aria-invalid={!!errors.email}
                    onChange={() => setErrors((p) => ({ ...p, email: undefined }))}
                    className={`${inputBase} ${errors.email ? "border-[var(--brand-red)]" : "border-white/10"}`}
                  />
                  {errors.email && <p className={errText}>{errors.email}</p>}
                </div>
                <div>
                  <label className="flex items-start gap-3 text-sm text-white/70">
                    <input
                      type="checkbox"
                      name="consent"
                      aria-invalid={!!errors.consent}
                      onChange={() =>
                        setErrors((p) => ({ ...p, consent: undefined }))
                      }
                      className="mt-1 accent-[var(--brand-red)]"
                    />
                    I agree that Krasty Soft may contact me about this request
                  </label>
                  {errors.consent && <p className={errText}>{errors.consent}</p>}
                </div>
                <AnimatePresence>
                  {error && (
                    <motion.p
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="text-[0.875rem] text-[var(--brand-red)]"
                    >
                      {error}
                    </motion.p>
                  )}
                </AnimatePresence>
                <motion.button
                  type="submit"
                  disabled={submitting}
                  className={`${ctaClass} self-start`}
                  style={ctaStyle}
                  {...ctaMotion}
                >
                  {magnet.kind === "file" ? "Get the file" : "Get the link"}
                </motion.button>
              </form>
            )}
          </Modal>,
          document.body,
        )}
    </>
  );
}
