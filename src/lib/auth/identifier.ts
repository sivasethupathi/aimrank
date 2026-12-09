export type Identifier =
  | { kind: "email"; value: string }
  | { kind: "mobile"; value: string };

/**
 * Accepts an email address or an Indian mobile number and returns a normalised form.
 * Mobiles are stored as E.164 (+91XXXXXXXXXX).
 */
export function parseIdentifier(input: string): Identifier | null {
  const raw = input.trim();
  if (raw.includes("@")) {
    const email = raw.toLowerCase();
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? { kind: "email", value: email } : null;
  }
  const digits = raw.replace(/[\s\-()]/g, "");
  const m = digits.match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  return m ? { kind: "mobile", value: `+91${m[1]}` } : null;
}

export function maskIdentifier(id: Identifier): string {
  if (id.kind === "email") {
    const [user, domain] = id.value.split("@");
    return `${user.slice(0, 2)}${"*".repeat(Math.max(1, user.length - 2))}@${domain}`;
  }
  return `${id.value.slice(0, 3)} ******${id.value.slice(-4)}`;
}
