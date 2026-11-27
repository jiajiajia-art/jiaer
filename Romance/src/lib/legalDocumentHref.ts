/**
 * 功能注释：拼主站协议页绝对路径。
 * 嵌入 funloom 时 BASE_URL 为 /funloom/ 或 /funloom-test/；勿写死 /legal，否则缺前缀打不开。
 */
export function legalDocumentHref(
  slug: "creator-agreement" | "work-review-standards",
  baseUrl: string = String(import.meta.env.BASE_URL || "/funloom/"),
): string {
  const base = String(baseUrl || "/funloom/").replace(/\/+$/, "") || "/funloom";
  return `${base}/legal/${slug}`;
}
