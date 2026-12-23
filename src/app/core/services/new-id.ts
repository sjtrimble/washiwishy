export function newId(): string {
  // crypto.randomUUID is missing on plain http, such as a phone opening the dev server.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
