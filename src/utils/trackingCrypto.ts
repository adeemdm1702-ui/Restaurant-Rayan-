/**
 * Normalizes an Algerian phone number so tracking lookup matches regardless of spaces, dots, or +213 prefix.
 */
export function normalizePhone(rawPhone: string): string {
  const ascii = rawPhone
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
  const digits = ascii.replace(/\D/g, '');
  if (digits.startsWith('213') && digits.length === 12) {
    return '0' + digits.slice(3);
  }
  if (digits.startsWith('00213') && digits.length === 14) {
    return '0' + digits.slice(5);
  }
  return digits;
}

/**
 * Validates that a phone number is a plausible Algerian phone format (9 to 14 digits).
 */
export function isValidPhoneInput(rawPhone: string): boolean {
  const normalized = normalizePhone(rawPhone);
  return /^0[567]\d{8}$/.test(normalized) || /^0[234]\d{7}$/.test(normalized) || /^\d{9,12}$/.test(normalized);
}

/**
 * Generates a cryptographically random unique order number: RYN-YYMMDD-XXXX
 */
export function generateOrderNumber(dateKey: string): string {
  const compact = dateKey.replace(/-/g, '').slice(2); // YYMMDD
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  const rand4 = String(1000 + (arr[0] % 9000));
  return `RYN-${compact}-${rand4}`;
}

/**
 * Generates a safe Firestore document ID strictly matching ^[a-zA-Z0-9_-]+$
 */
export function generateSafeDocId(prefix: string): string {
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

/**
 * Computes a deterministic, unguessable tracking document ID from (orderNumber, phone)
 * using SHA-256 so customers can fetch ONLY their own zero-PII tracking status without listing orders.
 */
export async function computeTrackingKey(orderNumber: string, phone: string): Promise<string> {
  const cleanOrder = orderNumber.trim().toUpperCase();
  const cleanPhone = normalizePhone(phone);
  const payload = new TextEncoder().encode(`rayen-track::${cleanOrder}::${cleanPhone}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', payload);
  const hashHex = Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${cleanOrder}_${hashHex.slice(0, 24)}`;
}
