import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export function createTicketCode() {
  return randomBytes(18).toString('base64url');
}

export function signTicketCode(code, secret) {
  const signature = createHmac('sha256', secret).update(code).digest('base64url');
  return `${code}.${signature}`;
}

export function verifyTicketCode(value, secret) {
  if (typeof value !== 'string') return null;
  const [code, signature, ...extra] = value.split('.');
  if (!code || !signature || extra.length) return null;
  const expected = createHmac('sha256', secret).update(code).digest();
  let supplied;
  try {
    supplied = Buffer.from(signature, 'base64url');
  } catch {
    return null;
  }
  return supplied.length === expected.length && timingSafeEqual(supplied, expected) ? code : null;
}
