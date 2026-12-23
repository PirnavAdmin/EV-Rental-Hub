import type { BookingEstimateResponse } from "./customerApi";

export type Fields = Record<string, string>;
export interface RentalRow {
  id: string;
  customerId: string;
  bikeId: string;
  state: string;
  submitted?: string;
  paise: number;
  name: string;
  customer: string;
  start?: string;
  end?: string;
}
export interface Application extends Omit<RentalRow, "name" | "customer"> {
  revision: number;
  fields: Fields;
  step: number;
  price?: BookingEstimateResponse;
  minimum: number;
  licence: boolean | null;
  ids: string[];
  required: string[];
  files: Record<string, { mime: string; size: number; uploaded: string }>;
  phoneVerified: boolean;
  emailVerified: boolean;
  eligible: boolean;
  reason: string;
  version?: string;
  privacy?: string;
  terms?: string;
  damage?: string;
  comment?: string;
  validUntil?: string;
  history?: {
    reviewer: string;
    from: string;
    to: string;
    time: string;
    comment: string;
  }[];
}
export const steps = [
  "Personal",
  "Addresses",
  "KYC",
  "Emergency",
  "Rental",
  "Review",
  "Payment",
];
export const addresses = [
  "House",
  "Street",
  "City",
  "District",
  "State",
  "Pin",
];
export const relationships = [
  "Father",
  "Mother",
  "Guardian",
  "Spouse",
  "Brother",
  "Sister",
  "Relative",
  "Friend",
  "Other trusted contact",
];
export const labels: Fields = {
  name: "Full name as on ID",
  dob: "Date of birth",
  phone: "Mobile",
  alternate: "Alternate mobile",
  email: "Email",
  gender: "Gender",
  aadhaarLast4: "Aadhaar number (last 4 digits)",
  pan: "PAN card number",
  idType: "Government ID",
  identity: "Identity document • front",
  reverse: "Masked Aadhaar • back",
  licence: "Driving licence number",
  expiry: "Licence expiry",
  licenceFront: "Licence • front",
  licenceBack: "Licence • back",
  photo: "Profile photo",
  addressProof: "Address proof",
  selfie: "Selfie",
  contact: "Emergency contact name",
  contactPhone: "Emergency mobile",
  relationship: "Relationship",
  contactAlt: "Alternate contact number",
  plan: "Rental plan",
  pickup: "Pickup (IST)",
  return: "Return (IST)",
  address: "Delivery address",
  delivery: "Home delivery",
  House: "House / flat number",
  City: "Village, town or city",
  Pin: "PIN code",
};
export function age(
  dob: string,
  today = new Date(Date.now() + 19800000).toISOString().slice(0, 10),
) {
  return (
    Number(today.slice(0, 4)) -
    Number(dob.slice(0, 4)) -
    Number(today.slice(5) < dob.slice(5))
  );
}
export const mobile = (s: string) => /^[6-9]\d{9}$/.test(s);
export const email = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export const addressKeys = (p: string) => addresses.map((k) => p + k);
export const groups = [
  ["name", "dob", "phone", "email", "gender", "alternate"],
  [...addressKeys("permanent"), ...addressKeys("current")],
  ["aadhaarLast4", "pan", "idType", "licence", "expiry"],
  ["contact", "relationship", "contactPhone", "contactAlt"],
  ["plan", "pickup", "return", "delivery", "address"],
];
const activeFields = new Set(groups.flat());
export function bookingFields(fields: Fields): Fields {
  return Object.fromEntries(
    Object.entries(fields).filter(([key]) => activeFields.has(key)),
  );
}

export function identityError(f: Fields) {
  if (f.aadhaarLast4 && !/^[0-9]{4}$/.test(f.aadhaarLast4))
    return "Enter only the last four Aadhaar digits.";
  if (f.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(f.pan))
    return "Enter a valid PAN in the format AAAAA9999A.";
  return "";
}
export function licenceFileError(file: Pick<File, "name" | "type" | "size">) {
  const allowed = /\.jpe?g$/i.test(file.name)
    ? "image/jpeg"
    : /\.png$/i.test(file.name)
      ? "image/png"
      : /\.pdf$/i.test(file.name)
        ? "application/pdf"
        : "";
  return allowed &&
    file.type === allowed &&
    file.size > 0 &&
    file.size <= 5 * 1024 * 1024
    ? ""
    : "Choose a JPG, PNG or PDF up to 5 MB.";
}
export function errors(a: Application, f: Fields) {
  const now = new Date(Date.now() + 19800000).toISOString().slice(0, 16);
  return [
    !a.minimum || a.licence == null
      ? "Vehicle eligibility rules are unavailable."
      : !f.dob || age(f.dob) < a.minimum
        ? "Minimum age is " + a.minimum + "."
        : (f.name?.trim().length || 0) < 2 ||
            !mobile(f.phone) ||
            !email(f.email) ||
            (f.alternate && !mobile(f.alternate))
          ? "Check your name and contact details."
          : !(
                a.phoneVerified &&
                a.emailVerified &&
                f.phone === a.fields.phone &&
                f.email === a.fields.email
              )
            ? "Verify both contacts."
            : !a.files.photo
              ? "Upload your profile photo."
              : "",
    groups[1].some(
      (k) => !f[k]?.trim() || (k.endsWith("Pin") && !/^[1-9]\d{5}$/.test(f[k])),
    )
      ? "Complete both addresses with six-digit PIN codes."
      : "",
    identityError(f) ||
      (!a.ids.includes(f.idType) ||
      f.idType !== a.fields.idType ||
      a.required.some((k) => !a.files[k])
        ? "Save the ID selection and upload the required documents."
        : a.licence &&
            (!/^[A-Za-z]{2}[A-Za-z0-9 -]{6,20}$/.test(f.licence || "") ||
              !f.expiry ||
              f.expiry < now.slice(0, 10))
          ? "Check licence number and expiry."
          : ""),
    (f.contact?.trim().length || 0) < 2 ||
    !relationships.includes(f.relationship) ||
    !mobile(f.contactPhone) ||
    f.contactPhone === f.phone ||
    (f.contactAlt && !mobile(f.contactAlt))
      ? "Enter a trusted contact with a different mobile number."
      : "",
    !f.plan || !f.pickup || f.pickup <= now || !f.return || f.return <= f.pickup
      ? "Select a future pickup and a later return."
      : a.licence && f.expiry < f.return.slice(0, 10)
        ? "Licence expires before return."
        : f.delivery === "yes" && !(f.address?.trim().length >= 8)
          ? "Add the delivery address."
          : "",
  ];
}

/** The older estimate endpoint bills by date only. Never present a partial day as a timed quote. */
export function dailyEstimateInput(bikeId: string, f: Fields) {
  if (
    f.plan !== "Daily" ||
    !f.pickup ||
    !f.return ||
    f.pickup >= f.return ||
    f.pickup.slice(11) !== f.return.slice(11)
  )
    return null;
  return {
    bikeId,
    pickupDate: f.pickup.slice(0, 10),
    returnDate: f.return.slice(0, 10),
    fulfilment:
      f.delivery === "yes"
        ? ("Doorstep delivery" as const)
        : ("Hub pickup" as const),
    withDriver: false,
    driverId: null,
    promoCode: null,
  };
}

export function canSubmitApplication(
  a: Application,
  f: Fields,
  quote: BookingEstimateResponse | undefined,
  checks: boolean[],
) {
  return Boolean(
    a.id &&
      ["Draft", "Rejected", "Resubmission Required"].includes(a.state) &&
      quote &&
      quote.bikeId === a.bikeId &&
      quote.totalPayable > 0 &&
      a.version &&
      [a.terms, a.damage, a.privacy].every((p) => p?.startsWith("https://")) &&
      !errors(a, f).some(Boolean) &&
      checks.length === 5 &&
      checks.every(Boolean),
  );
}

export function customerLanding(bikeId: unknown) {
  return typeof bikeId === "string" && /^[A-Za-z0-9_-]{1,20}$/.test(bikeId)
    ? "/customer/book/" + encodeURIComponent(bikeId)
    : "/customer";
}
