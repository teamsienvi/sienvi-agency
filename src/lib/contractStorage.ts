import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const SUPABASE_CONTRACTS_SEGMENT_RE =
  /\/storage\/v1\/object\/(?:public|sign|authenticated)\/contracts\/(.+)$/i;

/**
 * Extracts the storage object key inside the private `contracts` bucket
 * from either a stored Supabase storage URL (public/sign/authenticated)
 * or a raw storage key. Returns `null` for external non-bucket URLs.
 */
export function extractContractStoragePath(urlOrPath?: string | null): string | null {
  if (!urlOrPath || typeof urlOrPath !== "string") return null;
  const trimmed = urlOrPath.trim();
  if (!trimmed) return null;

  const withoutHash = trimmed.split("#")[0];
  const withoutQuery = withoutHash.split("?")[0];

  const storageMatch = withoutQuery.match(SUPABASE_CONTRACTS_SEGMENT_RE);
  if (storageMatch?.[1]) {
    try {
      return decodeURIComponent(storageMatch[1]).replace(/^\/+/, "");
    } catch {
      return storageMatch[1].replace(/^\/+/, "");
    }
  }

  // Fallback for any Supabase URL referencing /contracts/<key>
  if (/supabase\.co\/.*\/contracts\//i.test(withoutQuery)) {
    const idx = withoutQuery.toLowerCase().lastIndexOf("/contracts/");
    const key = withoutQuery.slice(idx + "/contracts/".length).replace(/^\/+/, "");
    if (key) {
      try {
        return decodeURIComponent(key);
      } catch {
        return key;
      }
    }
  }

  // External HTTP(S) URL not in Supabase contracts bucket
  if (/^https?:\/\//i.test(withoutQuery)) {
    return null;
  }

  // Already a relative storage key
  const normalized = withoutQuery.replace(/^\/+/, "").replace(/^contracts\//i, "");
  if (!normalized) return null;
  try {
    return decodeURIComponent(normalized);
  } catch {
    return normalized;
  }
}

/**
 * Determines whether a contract URL/filename refers to a PDF, Word document, or other file,
 * safely ignoring query parameters (such as `?token=...` on signed URLs).
 */
export function getContractFileType(
  urlOrPath?: string | null,
  fileName?: string | null
): "pdf" | "docx" | "other" {
  const candidates = [
    urlOrPath ? urlOrPath.split("#")[0].split("?")[0] : "",
    fileName || "",
  ];

  for (const candidate of candidates) {
    const lower = candidate.trim().toLowerCase();
    if (!lower) continue;
    if (lower.endsWith(".pdf")) return "pdf";
    if (lower.endsWith(".docx") || lower.endsWith(".doc")) return "docx";
  }

  return "other";
}

/**
 * Resolves a stored contract/proposal URL into a short-lived authenticated signed URL
 * from the private `contracts` storage bucket.
 */
export async function resolveContractSignedUrl(
  urlOrPath?: string | null,
  expiresInSeconds = 3600
): Promise<string | null> {
  if (!urlOrPath || typeof urlOrPath !== "string") return null;
  const trimmed = urlOrPath.trim();
  if (!trimmed) return null;

  const storagePath = extractContractStoragePath(trimmed);
  if (!storagePath) {
    // External non-Supabase URL — return as-is
    return /^https?:\/\//i.test(trimmed) ? trimmed : null;
  }

  const { data, error } = await supabase.storage
    .from("contracts")
    .createSignedUrl(storagePath, expiresInSeconds);

  if (error || !data?.signedUrl) {
    console.error("Failed to create signed URL for contract document:", {
      storagePath,
      error: error?.message || error,
    });
    return null;
  }

  return data.signedUrl;
}

/**
 * Opens a contract or proposal document in a new tab using a fresh signed URL.
 * Opens the tab synchronously on click to avoid browser popup blockers.
 */
export async function openContractDocument(
  urlOrPath?: string | null,
  label = "contract document"
): Promise<boolean> {
  if (!urlOrPath) {
    toast.error(`No ${label} is attached.`);
    return false;
  }

  // Open blank tab synchronously inside the click event so popup blockers don't intercept it
  const popup = window.open("", "_blank");
  if (popup) {
    try {
      popup.document.title = `Loading ${label}...`;
      popup.document.body.innerHTML =
        '<div style="font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#0b1120;color:#e2e8f0;font-size:14px;">Opening secure document...</div>';
    } catch {
      // Ignore cross-origin document write errors
    }
  }

  const signedUrl = await resolveContractSignedUrl(urlOrPath, 3600);
  if (!signedUrl) {
    if (popup && !popup.closed) {
      popup.close();
    }
    toast.error(`Unable to open ${label}. Please ensure you are signed in and try again.`);
    return false;
  }

  if (popup && !popup.closed) {
    popup.opener = null;
    popup.location.replace(signedUrl);
  } else {
    const a = document.createElement("a");
    a.href = signedUrl;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  return true;
}
