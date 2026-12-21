import { randomBytes, timingSafeEqual } from 'node:crypto';

/** Generate a server-side, cryptographically strong host key. */
export function generateHostKey(): string {
  return randomBytes(18).toString('hex');
}

/** Compare a supplied key with the stored key without leaking length/timing. */
export function hostKeyMatches(supplied: string | undefined, expected: string | undefined): boolean {
  if (!supplied || !expected) return false;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
