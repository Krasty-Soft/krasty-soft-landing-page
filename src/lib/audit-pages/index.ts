// Audit service pages (Nov 2026). The copy in content.json is the SEO team's
// approved text, converted 1:1 from the review document; edit it there, not
// in components, so it stays in sync with what the SEO team signed off.
import content from "./content.json";

export type AuditBlock =
  | { type: "h1" | "h2" | "h3" | "p" | "note"; text: string }
  | { type: "ul" | "ol"; items: string[] };

type AuditContent = {
  name: string;
  path: string;
  title: string;
  description: string;
  blocks: AuditBlock[];
};

export type AuditPage = AuditContent & {
  /** Short label for menus and breadcrumbs */
  label: string;
  /** Path of the parent service page, for child pages */
  parent?: string;
  /** Name for the Service structured data */
  serviceName: string;
  added?: string;
};

type Meta = {
  label: string;
  parent?: string;
  serviceName: string;
  /** Publication date (YYYY-MM-DD) for the sitemap; pages without one went live 2026-11-20 */
  added?: string;
};

const META: Record<string, Meta> = {
  "/code-audit": { label: "Code Audit", serviceName: "Code Audit Services" },
  "/application-security-audit": {
    label: "Application Security Audit",
    serviceName: "Application Security Audit",
  },
  "/web-application-security-audit": {
    label: "Web Application Security Audit",
    parent: "/application-security-audit",
    serviceName: "Web Application Security Audit",
  },
  "/mobile-application-security-audit": {
    label: "Mobile Application Security Audit",
    parent: "/application-security-audit",
    serviceName: "Mobile Application Security Audit",
  },
  "/api-security-audit": { label: "API Security Audit", serviceName: "API Security Audit" },
  "/ai-agent-security-audit": {
    label: "AI Agent Security Audit",
    serviceName: "AI Agent Security Audit",
  },
  // Dec 2026 batch
  "/llm-security-audit": {
    label: "LLM Security Audit",
    serviceName: "LLM Security Audit",
    added: "2026-12-17",
  },
  "/ai-generated-code-audit": {
    label: "AI-Generated Code Audit",
    serviceName: "AI-Generated Code Audit",
    added: "2026-12-17",
  },
  "/architecture-audit": {
    label: "Software Architecture Audit",
    serviceName: "Software Architecture Audit",
    added: "2026-12-17",
  },
  "/database-audit": {
    label: "Database Performance Audit",
    serviceName: "Database Performance Audit",
    added: "2026-12-17",
  },
  "/technical-due-diligence": {
    label: "Technical Due Diligence",
    serviceName: "Technical Due Diligence Services",
    added: "2026-12-17",
  },
};

export const AUDIT_PAGES: AuditPage[] = (content as AuditContent[]).map((page) => {
  const meta = META[page.path];
  if (!meta) throw new Error(`No META entry for audit page ${page.path}`);
  return { ...page, ...meta };
});

export function getAuditPage(path: string): AuditPage {
  const page = AUDIT_PAGES.find((p) => p.path === path);
  if (!page) throw new Error(`Unknown audit page ${path}`);
  return page;
}
