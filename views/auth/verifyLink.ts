/** The email-verification page for an address; `resend` asks it to email a fresh code on arrival. */
export function verifyPageUrl(email: string, { resend = false }: { resend?: boolean } = {}): string {
  const params = new URLSearchParams({ email });
  if (resend) params.set("resend", "1");
  return `/verify?${params.toString()}`;
}
