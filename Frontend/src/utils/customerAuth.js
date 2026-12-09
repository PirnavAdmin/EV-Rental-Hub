const ITERATIONS = 120000;

const encode = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const decode = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));

async function derive(password, salt, iterations = ITERATIONS) {
  if (!globalThis.crypto?.subtle) {
    throw new Error("Secure password hashing is unavailable in this browser.");
  }
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    key,
    256,
  );
}

export async function hashCustomerPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt);
  return { salt: encode(salt), hash: encode(hash), iterations: ITERATIONS };
}

export async function verifyCustomerPassword(password, credential) {
  const hash = await derive(password, decode(credential.salt), credential.iterations);
  const actual = new Uint8Array(hash);
  const expected = decode(credential.hash);
  return actual.length === expected.length && actual.every((value, index) => value === expected[index]);
}
