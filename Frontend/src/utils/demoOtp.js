export const normalizeMobileNumber = (value) => {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.length === 12 && digits.startsWith("91")
    ? digits.slice(2)
    : digits;
};

export const isValidIndianMobileNumber = (value) =>
  /^[6-9]\d{9}$/.test(normalizeMobileNumber(value));

export const generateDemoOtp = () => {
  const values = new Uint32Array(1);
  globalThis.crypto.getRandomValues(values);
  return String(values[0] % 1_000_000).padStart(6, "0");
};

export const maskMobileNumber = (value) =>
  `••••••${normalizeMobileNumber(value).slice(-4)}`;
