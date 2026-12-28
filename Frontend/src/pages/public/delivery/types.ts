export type DeliveryCategory =
  | "Food Delivery"
  | "Grocery & Quick Commerce"
  | "E-Commerce & Parcel"
  | "Courier & Logistics";

export type FilterCategory =
  | "All"
  | "Food Delivery"
  | "Grocery Delivery"
  | "Parcel Delivery"
  | "E-Commerce Delivery"
  | "Courier Delivery";

export type PayoutType =
  | "per-order"
  | "completion-bonus"
  | "delivery-block"
  | "hourly-estimate";

export type OfferVerificationStatus =
  | "verified"
  | "verification-pending"
  | "unverified";

export type OfferComputedStatus =
  | "Live Now"
  | "Starting Soon"
  | "Upcoming"
  | "Ending Soon"
  | "Expired"
  | "Verification Pending";

export type TimeSlotFilter =
  | "all"
  | "morning"
  | "afternoon"
  | "evening"
  | "night";

export type DateOfferFilter =
  | "all"
  | "today"
  | "tomorrow"
  | "weekend"
  | "upcoming"
  | "live";

export type RegistrationMode =
  | "direct"
  | "partner-3pl"
  | "open-network"
  | "acquired";

export interface DeliveryPlatform {
  id: string;
  name: string;
  shortMark: string;
  category: DeliveryCategory;
  subTags: ("food" | "grocery" | "parcel" | "ecommerce" | "courier")[];
  accent: string;
  accentBg: string;
  accentText?: string;
  description: string;
  registrationMode: RegistrationMode;
  registrationLabel: string;
  partnerNote?: string;
  evEligibleNote: string;
  hyderabadAvailable: boolean;
  availabilityNote: string;
  officialUrl: string;
  officialLinkLabel: string;
  logoUrl?: string;
  playStoreUrl?: string;
  coverImage?: string;
  peakWindows: string[];
  peakSlots: ("morning" | "afternoon" | "evening" | "night")[];
  areas: string[];
  sourceUrl: string;
  lastVerified: string;
}

export interface DeliveryOffer {
  offerId: string;
  platformId: string;
  platformName: string;
  category: DeliveryCategory;
  offerTitle: string;
  offerDescription: string;
  payoutType: PayoutType;
  basePayout?: number;
  additionalIncentiveAmount?: number;
  incentiveLabel: string;
  minimumOrders?: number;
  startDate: string; // YYYY-MM-DD (Asia/Kolkata)
  endDate: string; // YYYY-MM-DD (Asia/Kolkata)
  startTime: string; // HH:mm (24h, Asia/Kolkata)
  endTime: string; // HH:mm (24h, Asia/Kolkata)
  timeZone: "Asia/Kolkata";
  applicableAreas: string[];
  eligibilityConditions: string[];
  bannerImage?: string;
  officialSourceUrl: string;
  verificationStatus: OfferVerificationStatus;
  lastVerifiedDate: string;
  lastUpdatedTimestamp: string;
  campaignTag?:
    | "friday"
    | "saturday"
    | "sunday"
    | "weekend"
    | "new-year"
    | "sankranti"
    | "ugadi"
    | "ramadan-eid"
    | "diwali"
    | "christmas"
    | "seasonal";
}

export interface BannerSlide {
  id: string;
  platformId: string;
  platformName: string;
  eyebrow: string;
  headline: string;
  timingLabel: string;
  locationLabel: string;
  image: string;
  accent: string;
  offerId?: string;
}

export interface HyderabadArea {
  id: string;
  name: string;
  zone: string;
  lat: number;
  lng: number;
  suggestedPlatforms: string[];
  peakTimings: string;
  areaFocus: string;
}

export interface PeakWindow {
  id: string;
  label: string;
  range: string;
  startHour: number;
  endHour: number;
  slot: "morning" | "afternoon" | "evening" | "night";
  opportunity: string;
  categories: DeliveryCategory[];
  relativeIndex: number; // Illustrative typical schedule focus (NOT live order count)
}
