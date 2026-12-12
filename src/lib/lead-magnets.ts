import { safeGetEntries } from "@/lib/cms";

export type LeadMagnet = {
  id: string;
  label: string;
  kind: "file" | "link";
  url: string;
};

export const LEAD_MAGNET_TYPES = ["leadMagnetFile", "leadMagnetLink"];

function fileUrl(asset: any): string {
  const url = asset?.fields?.file?.url;
  if (typeof url !== "string" || !url) return "";
  return url.startsWith("//") ? `https:${url}` : url;
}

function linkUrl(value: any): string {
  const url = typeof value === "string" ? value.trim() : "";
  return /^https?:\/\//.test(url) ? url : "";
}

export function toLeadMagnet(entry: any): LeadMagnet | null {
  const id = entry?.sys?.id;
  const type = entry?.sys?.contentType?.sys?.id;
  const label = entry?.fields?.label?.trim?.() || "";
  if (!id || !label) return null;

  if (type === "leadMagnetFile") {
    const url = fileUrl(entry.fields.file);
    return url ? { id, label, kind: "file", url } : null;
  }

  if (type === "leadMagnetLink") {
    const url = linkUrl(entry.fields.url);
    return url ? { id, label, kind: "link", url } : null;
  }

  return null;
}

export async function getLeadMagnet(id: string) {
  const res = await safeGetEntries({ "sys.id": id, include: 1 });
  return res?.items?.[0] ? toLeadMagnet(res.items[0]) : null;
}
