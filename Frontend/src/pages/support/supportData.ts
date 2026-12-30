import type { Language } from "../helpText";

// Verified contact details from PublicLayout.tsx (no unverified WhatsApp number invented).
export const SUPPORT_CONTACT = {
  phoneDisplay: "+91 40 4850 1100",
  phoneHref: "tel:+914048501100",
  email: "support@evrentalhub.in",
  hours: "7:00 AM – 10:00 PM IST",
  emergencyNumber: "112",
} as const;

export interface IssueTemplate {
  id: string;
  label: Record<Language, string>;
  subject: Record<Language, string>;
  guidance: Record<Language, string>;
  suggestedFields: Record<Language, string[]>;
  recommendedChannel: "ticket" | "complaint" | "callback";
}

export const issueTemplates: IssueTemplate[] = [
  {
    id: "battery",
    label: { en: "Battery Issue / Swap", te: "బ్యాటరీ సమస్య / స్వాప్", hi: "बैटरी समस्या / स्वैप" },
    subject: {
      en: "Battery issue with my rented EV bike",
      te: "నా రెంటల్ EV బైక్‌లో బ్యాటరీ సమస్య",
      hi: "मेरी रेंटल EV बाइक में बैटरी की समस्या",
    },
    guidance: {
      en: "Stop safely if battery warnings appear. Visit a nearby EV hub if range allows.",
      te: "బ్యాటరీ హెచ్చరిక కనిపిస్తే సురక్షితంగా ఆపండి.",
      hi: "बैटरी चेतावनी आने पर सुरक्षित जगह पर रुकें।",
    },
    suggestedFields: {
      en: ["Bike model", "Current battery %", "When issue started", "Issue description"],
      te: ["బైక్ మోడల్", "ప్రస్తుత బ్యాటరీ %", "సమస్య ఎప్పుడు మొదలైంది"],
      hi: ["बाइक मॉडल", "वर्तमान बैटरी %", "समस्या कब शुरू हुई"],
    },
    recommendedChannel: "ticket",
  },
  {
    id: "payment",
    label: { en: "Payment / Deposit Refund", te: "చెల్లింపు / డిపాజిట్ రీఫండ్", hi: "भुगतान / डिपॉज़िट रिफंड" },
    subject: {
      en: "Payment or security deposit refund enquiry",
      te: "చెల్లింపు లేదా డిపాజిట్ రీఫండ్ విచారణ",
      hi: "भुगतान या सिक्योरिटी डिपॉज़िट रिफंड पूछताछ",
    },
    guidance: {
      en: "Check Payments for status first. Never include card numbers or OTPs.",
      te: "ముందుగా చెల్లింపుల పేజీని చూడండి. కార్డు నంబర్లు పంపవద్దు.",
      hi: "पहले भुगतान पेज देखें। कार्ड नंबर या ओटीपी कभी न भेजें।",
    },
    suggestedFields: {
      en: ["Booking ID", "Payment ID", "Amount paid", "Payment date"],
      te: ["బుకింగ్ ID", "పేమెంట్ ID", "చెల్లించిన మొత్తం"],
      hi: ["बुकिंग ID", "पेमेंट ID", "भुगतान राशि"],
    },
    recommendedChannel: "ticket",
  },
  {
    id: "extend",
    label: { en: "Extend Rental", te: "రెంటల్ పొడిగింపు", hi: "रेंटल विस्तार" },
    subject: {
      en: "Request to extend my active EV rental",
      te: "నా యాక్టివ్ EV రెంటల్ పొడిగింపు అభ్యర్థన",
      hi: "मेरा सक्रिय EV रेंटल बढ़ाने का अनुरोध",
    },
    guidance: {
      en: "Submit before your scheduled return time; confirmation depends on availability.",
      te: "రిటర్న్ సమయానికి ముందే అభ్యర్థించండి.",
      hi: "वापसी समय से पहले अनुरोध करें; पुष्टि उपलब्धता पर निर्भर है।",
    },
    suggestedFields: {
      en: ["Booking ID", "Requested new return date", "Preferred plan"],
      te: ["బుకింగ్ ID", "కొత్త రిటర్న్ తేదీ", "ప్లాన్"],
      hi: ["बुकिंग ID", "नई वापसी तिथि", "पसंदीदा प्लान"],
    },
    recommendedChannel: "callback",
  },
  {
    id: "breakdown",
    label: { en: "Bike Breakdown", te: "బైక్ బ్రేక్‌డౌన్", hi: "बाइक ब्रेकडाउन" },
    subject: {
      en: "Breakdown assistance needed for my rented bike",
      te: "నా రెంటల్ బైక్‌కు బ్రేక్‌డౌన్ సహాయం అవసరం",
      hi: "मेरी रेंटल बाइक के लिए ब्रेकडाउन सहायता चाहिए",
    },
    guidance: {
      en: "If stopped in traffic or an unsafe spot, move to safety and use Safety & SOS.",
      te: "అసੁਰక్షిత ప్రదేశంలో ఉంటే Safety & SOS ఉపయోగించండి.",
      hi: "असुरक्षित स्थान पर हों तो सुरक्षा और SOS का उपयोग करें।",
    },
    suggestedFields: {
      en: ["Current area / landmark", "Symptoms observed", "Safe to wait?"],
      te: ["ప్రస్తుత ప్రాంతం", "సమస్య వివరాలు"],
      hi: ["वर्तमान क्षेत्र / लैंडमार्क", "समस्या का विवरण"],
    },
    recommendedChannel: "callback",
  },
  {
    id: "pickup",
    label: { en: "Pickup / Handover Delay", te: "పికప్ / హ్యాండోవర్ ఆలస్యం", hi: "पिकअप / हैंडओवर देरी" },
    subject: {
      en: "Delay with bike pickup or doorstep handover",
      te: "బైక్ పికప్ లేదా డెలివరీ ఆలస్యం",
      hi: "बाइक पिकअप या हैंडओवर में देरी",
    },
    guidance: {
      en: "Share your booking ID and scheduled slot without including any handover OTP.",
      te: "బుకింగ్ ID ఇవ్వండి (OTP పంపవద్దు).",
      hi: "बुकिंग ID साझा करें (OTP कभी न लिखें)।",
    },
    suggestedFields: {
      en: ["Booking ID", "Scheduled time", "Pickup hub / delivery area"],
      te: ["బుకింగ్ ID", "సమయం", "హబ్ / ప్రాంతం"],
      hi: ["बुकिंग ID", "निर्धारित समय", "हब / क्षेत्र"],
    },
    recommendedChannel: "callback",
  },
  {
    id: "cancel",
    label: { en: "Booking Cancellation", te: "బుకింగ్ రద్దు", hi: "बुकिंग रद्दीकरण" },
    subject: {
      en: "Assistance with booking cancellation",
      te: "బుకింగ్ రద్దులో సహాయం",
      hi: "बुकिंग रद्द करने में सहायता",
    },
    guidance: {
      en: "Eligible upcoming bookings can also be cancelled directly from My Bookings.",
      te: "మై బుకింగ్స్ నుండి కూడా నేరుగా రద్దు చేయవచ్చు.",
      hi: "पात्र आगामी बुकिंग मेरी बुकिंग पेज से भी रद्द की जा सकती हैं।",
    },
    suggestedFields: {
      en: ["Booking ID", "Reason for cancellation"],
      te: ["బుకింగ్ ID", "రద్దు కారణం"],
      hi: ["बुकिंग ID", "रद्द करने का कारण"],
    },
    recommendedChannel: "ticket",
  },
  {
    id: "return",
    label: { en: "Vehicle Return", te: "వాహనం రిటర్న్", hi: "वाहन वापसी" },
    subject: {
      en: "Question about returning my EV bike",
      te: "EV బైక్ రిటర్న్ గురించి ప్రశ్న",
      hi: "EV बाइक वापस करने के बारे में प्रश्न",
    },
    guidance: {
      en: "Bring keys, charger, and accessories to your designated hub for inspection.",
      te: "కీలు, ఛార్జర్ మరియు ఉపకరణాలు తీసుకురండి.",
      hi: "निरीक्षण के लिए चाबी, चार्जर और एक्सेसरीज़ साथ लाएँ।",
    },
    suggestedFields: {
      en: ["Booking ID", "Planned return date & time", "Hub name"],
      te: ["బుకింగ్ ID", "రిటర్న్ తేదీ & సమయం"],
      hi: ["बुकिंग ID", "वापसी तिथि व समय"],
    },
    recommendedChannel: "ticket",
  },
  {
    id: "kyc",
    label: { en: "Account or KYC Issue", te: "ఖాతా లేదా KYC సమస్య", hi: "खाता या KYC समस्या" },
    subject: {
      en: "Help with account or KYC verification",
      te: "ఖాతా లేదా KYC ధృవీకరణ సహాయం",
      hi: "खाता या KYC सत्यापन में मदद",
    },
    guidance: {
      en: "Do not type full Aadhaar or PAN numbers inside the ticket description.",
      te: "పూర్తి ఆధార్ లేదా PAN నంబర్లు రాయవద్దు.",
      hi: "टिकट विवरण में पूरा आधार या PAN नंबर न लिखें।",
    },
    suggestedFields: {
      en: ["Application ID (if any)", "Issue description"],
      te: ["అప్లికేషన్ ID", "సమస్య వివరాలు"],
      hi: ["एप्लिकेशन ID", "समस्या विवरण"],
    },
    recommendedChannel: "ticket",
  },
  {
    id: "app",
    label: { en: "App or Technical Issue", te: "యాప్ / సాంకేతిక సమస్య", hi: "ऐप या तकनीकी समस्या" },
    subject: {
      en: "Technical issue inside EV Rental Hub app",
      te: "EV రెంటల్ హబ్ యాప్‌లో సాంకేతిక సమస్య",
      hi: "EV रेंटल हब ऐप में तकनीकी समस्या",
    },
    guidance: {
      en: "Mention the page name and error text (avoid screenshots with passwords or OTPs).",
      te: "పేజీ పేరు మరియు సమస్య వివరాలు రాయండి.",
      hi: "पेज का नाम और समस्या बताएँ (पासवर्ड/OTP वाले स्क्रीनशॉट न भेजें)।",
    },
    suggestedFields: {
      en: ["Page / screen name", "Device & browser", "Steps to reproduce"],
      te: ["పేజీ పేరు", "పరికరం & బ్రౌజర్"],
      hi: ["पेज का नाम", "डिवाइस और ब्राउज़र"],
    },
    recommendedChannel: "ticket",
  },
  {
    id: "other",
    label: { en: "Other Issues", te: "ఇతర సమస్యలు", hi: "अन्य समस्याएँ" },
    subject: {
      en: "General enquiry or complaint",
      te: "సాధారణ విచారణ లేదా ఫిర్యాదు",
      hi: "सामान्य पूछताछ या शिकायत",
    },
    guidance: {
      en: "Describe your request clearly so our team can assist faster.",
      te: "మీ అభ్యర్థనను స్పష్టంగా వివరించండి.",
      hi: "अपने अनुरोध को स्पष्ट रूप से लिखें।",
    },
    suggestedFields: {
      en: ["Brief summary", "Preferred contact time (IST)"],
      te: ["సంక్షిప్త వివరణ", "సంప్రదించే సమయం"],
      hi: ["संक्षिप्त विवरण", "संपर्क समय (IST)"],
    },
    recommendedChannel: "complaint",
  },
];

export interface OfflineDraft {
  kind: "ticket" | "complaint" | "callback";
  categoryLabel: string;
  subject: string;
  body: string;
  bookingSummary?: string;
  savedAtIso: string;
}

export function draftStorageKey(userId?: string | null) {
  return `evhub_support_draft_${userId || "anon"}`;
}

export function formatSupportRequestMessage(draft: OfflineDraft) {
  const istTime = new Date(draft.savedAtIso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "medium",
    timeStyle: "short",
  });
  return [
    "EV Rental Hub – Customer Support Request",
    draft.bookingSummary ? draft.bookingSummary : null,
    `Issue Category: ${draft.categoryLabel || draft.kind}`,
    `Subject: ${draft.subject}`,
    `Description: ${draft.body}`,
    `Request Date: ${istTime} IST`,
    "Status: Not Submitted – Saved Draft",
  ]
    .filter(Boolean)
    .join("\n");
}
