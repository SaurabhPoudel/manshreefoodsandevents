/** Returns the value if it is an http(s) URL or a site-relative path, otherwise "". Blocks javascript:, data: and similar. */
export function safeUrl(value: string): string {
  const v = value.trim();
  if (!v) return "";
  if (v.startsWith("/") && !v.startsWith("//") && !v.startsWith("/\\")) return v;
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : "";
  } catch {
    return "";
  }
}
