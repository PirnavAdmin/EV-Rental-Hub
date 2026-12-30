export const languages = { en: "English", te: "తెలుగు", hi: "हिन्दी" };
export type Language = keyof typeof languages;

export const copy = {
  incident: ["Safety incidents", "భద్రతా ఘటనలు", "सुरक्षा घटनाएँ"],
  title: ["How Can We Help You Today?", "ఈరోజు మీకు ఎలా సహాయం చేయగలము?", "आज हम आपकी कैसे मदद कर सकते हैं?"],
  centreLabel: ["EV Rental Hub Support Centre", "EV రెంటల్ హబ్ సహాయ కేంద్రం", "EV रेंटल हब सहायता केंद्र"],
  centreSubtitle: [
    "Get assistance with your rentals, payments, battery swaps, bookings, and EV-related concerns.",
    "మీ రెంటల్స్, చెల్లింపులు, బ్యాటరీ స్వాప్‌లు, బుకింగ్‌లు మరియు EV సంబంధిత సమస్యలకు సహాయం పొందండి.",
    "अपनी रेंटल, भुगतान, बैटरी स्वैप, बुकिंग और EV से जुड़ी मदद प्राप्त करें।",
  ],
  ticket: ["Support ticket", "సహాయ టికెట్", "सहायता टिकट"],
  complaint: ["Complaint", "ఫిర్యాదు", "शिकायत"],
  chat: ["Live chat", "లైవ్ చాట్", "लाइव चैट"],
  callback: ["Request a callback", "కాల్ చేయమని కోరండి", "कॉल का अनुरोध करें"],
  online: ["Agent available", "ప్రతినిధి అందుబాటులో ఉన్నారు", "प्रतिनिधि उपलब्ध है"],
  offline: [
    "Chat offline · Leave a ticket",
    "చాట్ అందుబాటులో లేదు · టికెట్ పంపండి",
    "चैट बंद है · टिकट भेजें",
  ],
  connecting: ["Connecting…", "కనెక్ట్ అవుతోంది…", "कनेक्ट हो रहा है…"],
  serviceDownTitle: [
    "Support Messaging Is Temporarily Unavailable",
    "సహాయ సందేశ సేవ తాత్కాలికంగా అందుబాటులో లేదు",
    "सहायता संदेश सेवा अस्थायी रूप से अनुपलब्ध है",
  ],
  serviceDownBody: [
    "You can still contact our support team directly or save your request details as a draft for later submission.",
    "మీరు ఇప్పటికీ మా సహాయ బృందాన్ని నేరుగా సంప్రదించవచ్చు లేదా మీ అభ్యర్థన వివరాలను డ్రాఫ్ట్‌గా సేవ్ చేయవచ్చు.",
    "आप अभी भी हमारी सहायता टीम से सीधे संपर्क कर सकते हैं या अपने अनुरोध का विवरण ड्राफ्ट के रूप में सहेज सकते हैं।",
  ],
  authExpiredTitle: [
    "Sign In Required to View Support Messages",
    "సహాయ సందేశాలను చూడటానికి సైన్ ఇన్ చేయండి",
    "सहायता संदेश देखने के लिए साइन इन करें",
  ],
  authExpiredBody: [
    "Your session could not be verified. Please sign in again to access tickets and chat.",
    "మీ సెషన్ ధృవీకరించబడలేదు. టికెట్లు మరియు చాట్ చూడటానికి మళ్లీ సైన్ ఇన్ చేయండి.",
    "आपका सत्र सत्यापित नहीं हो सका। टिकट और चैट देखने के लिए फिर से साइन इन करें।",
  ],
  emergencyTitle: [
    "Emergency Assistance",
    "అత్యవసర సహాయం",
    "आपातकालीन सहायता",
  ],
  emergencyBody: [
    "For road accidents, medical emergencies, battery smoke/fire, or breakdowns in unsafe locations, do not wait for a support ticket.",
    "రోడ్డు ప్రమాదాలు, వైద్య అత్యవసర పరిస్థితులు, బ్యాటరీ పొగ/మంట లేదా అసੁਰక్షిత ప్రదేశాల్లో బైక్ ఆగిపోతే టికెట్ కోసం వేచి ఉండకండి.",
    "सड़क दुर्घटना, चिकित्सा आपातकाल, बैटरी से धुआँ/आग या असुरक्षित जगह पर वाहन खराब होने पर टिकट का इंतज़ार न करें।",
  ],
  emergencySosBtn: ["Open Safety & SOS", "భద్రత & SOS తెరవండి", "सुरक्षा और SOS खोलें"],
  callSupport: ["Call Support", "సపోర్ట్‌కు కాల్ చేయండి", "सपोर्ट को कॉल करें"],
  emailSupport: ["Email Support", "సపోర్ట్‌కు ఇమెయిల్", "सपोर्ट को ईमेल करें"],
  copySupportMsg: ["Copy Support Message", "సందేశాన్ని కాపీ చేయండి", "संदेश कॉपी करें"],
  retryConn: ["Retry Connection", "మళ్లీ కనెక్ట్ చేయండి", "पुनः कनेक्ट करें"],
  quickResolve: ["Resolve Your Issue Faster", "సమస్యను వేగంగా పరిష్కరించండి", "अपनी समस्या जल्दी हल करें"],
  guidedTitle: ["What Do You Need Help With?", "మీకు దేనికి సహాయం కావాలి?", "आपको किस चीज़ में मदद चाहिए?"],
  attachBooking: ["Attach active booking details", "యాక్టివ్ బుకింగ్ వివరాలు జోడించండి", "सक्रिय बुकिंग विवरण जोड़ें"],
  removeBooking: ["Remove attachment", "తొలగించండి", "हटाएँ"],
  savedDraftBadge: ["Not Submitted – Saved Draft", "సబ్మిట్ కాలేదు – సేవ్ చేసిన డ్రాఫ్ట్", "सबमिट नहीं हुआ – सहेजा गया ड्राफ्ट"],
  copyDetails: ["Copy Request Details", "వివరాలను కాపీ చేయండి", "अनुरोध विवरण कॉपी करें"],
  openEmailDraft: ["Open Email Draft", "ఇమెయిల్ డ్రాఫ్ట్ తెరవండి", "ईमेल ड्राफ्ट खोलें"],
  clearDraft: ["Clear Draft", "డ్రాఫ్ట్ తొలగించండి", "ड्राफ्ट हटाएँ"],
  saveDraftOffline: ["Save Draft Locally", "డ్రాఫ్ట్ సేవ్ చేయండి", "ड्राफ्ट सहेजें"],
  hubHelpTitle: ["Need Help at a Nearby EV Hub?", "దగ్గరి EV హబ్‌లో సహాయం కావాలా?", "पास के EV हब पर मदद चाहिए?"],
  callHub: ["Call Hub", "హబ్‌కు కాల్ చేయండి", "हब को कॉल करें"],
  directions: ["Get Directions", "మార్గం చూడండి", "दिशा-निर्देश"],
  hubDetails: ["View Hub Details", "హబ్ వివరాలు", "हब विवरण"],
  history: ["Conversations & Ticket History", "సంభాషణలు & టికెట్ చరిత్ర", "बातचीत और टिकट इतिहास"],
  all: ["All", "అన్నీ", "सभी"],
  Open: ["Open", "ప్రారంభమైంది", "खुला है"],
  "In review": ["In review", "పరిశీలనలో ఉంది", "समीक्षा में"],
  Resolved: ["Resolved", "పరిష్కరించబడింది", "हल हो गया"],
  subject: ["Subject", "విషయం", "विषय"],
  message: ["Message", "సందేశం", "संदेश"],
  send: ["Send", "పంపండి", "भेजें"],
  files: [
    "Photos · up to 3 JPG or PNG files, 1 MB each",
    "ఫొటోలు · 3 వరకు JPG లేదా PNG, ఒక్కొక్కటి 1 MB",
    "फ़ोटो · अधिकतम 3 JPG या PNG, प्रत्येक 1 MB",
  ],
  show: ["View photos", "ఫొటోలు చూడండి", "फ़ोटो देखें"],
  time: [
    "Include a preferred time (IST). We’ll use your registered phone.",
    "మీకు అనుకూలమైన సమయం (IST) రాయండి. నమోదైన నంబరుకు కాల్ చేస్తాము.",
    "अपना पसंदीदा समय (IST) लिखें। हम आपके पंजीकृत नंबर पर कॉल करेंगे।",
  ],
  privacy: [
    "Never share OTPs, passwords, Aadhaar, or card details.",
    "ఓటీపీలు, పాస్‌వర్డ్‌లు, ఆధార్ లేదా కార్డు వివరాలు పంపవద్దు.",
    "ओटीपी, पासवर्ड, आधार या कार्ड की जानकारी न भेजें।",
  ],
  reopen: ["Reopen Ticket", "టికెట్ మళ్లీ తెరవండి", "टिकट फिर खोलें"],
  rate: ["How Was Your Support Experience?", "మా సహాయ అనుభవం ఎలా ఉంది?", "आपका सहायता अनुभव कैसा रहा?"],
  empty: ["No conversations here yet", "ఇంకా సంభాషణలు లేవు", "अभी कोई बातचीत नहीं है"],
  choose: ["Choose a conversation to see messages", "సందేశాలు చూడటానికి సంభాషణను ఎంచుకోండి", "संदेश देखने के लिए बातचीत चुनें"],
  agent: ["Support team", "సహాయక బృందం", "सहायता टीम"],
  customer: ["Customer", "కస్టమర్", "ग्राहक"],
  faq: ["Frequently asked questions", "తరచుగా అడిగే ప్రశ్నలు", "अक्सर पूछे गए सवाल"],
  faqSearch: ["Search FAQs…", "ప్రశ్నలను వెతకండి…", "सवाल खोजें…"],
  clearSearch: ["Clear", "క్లియర్", "हटाएँ"],
  noFaqResults: ["No matching FAQs found.", "సరిపోలే ప్రశ్నలు కనిపించలేదు.", "कोई मेल खाते सवाल नहीं मिले।"],
  retry: ["Retry", "మళ్లీ ప్రయత్నించండి", "फिर प्रयास करें"],
  loading: ["Loading…", "లోడ్ అవుతోంది…", "लोड हो रहा है…"],
  repair: ["Bike service", "బైక్ సర్వీస్", "बाइक सर्विस"],
  hubs: ["Battery hubs", "బ్యాటరీ కేంద్రాలు", "बैटरी केंद्र"],
  q1: ["What if my bike breaks down?", "బైక్ పాడైతే ఏం చేయాలి?", "बाइक खराब हो जाए तो क्या करें?"],
  a1: [
    "Open Bike Service and enter your PIN to find a technician. Repair labour is free for the first 30 rental days. Parts cost extra.",
    "బైక్ సర్వీస్‌లో మీ పిన్ కోడ్ నమోదు చేసి టెక్నీషియన్‌ను కనుగొనండి. మొదటి 30 రోజులు సర్వీస్ ఉచితం. విడిభాగాలకు అదనపు చార్జీలు ఉంటాయి.",
    "बाइक सर्विस में पिन कोड डालकर तकनीशियन खोजें। पहले 30 दिन मरम्मत का श्रम शुल्क नहीं लगता। पुर्जों का शुल्क अलग है।",
  ],
  q2: ["Where can I swap a battery?", "బ్యాటరీ ఎక్కడ మార్చుకోవచ్చు?", "बैटरी कहाँ बदल सकते हैं?"],
  a2: [
    "Open Battery hubs to find a location and confirm swap availability before travelling.",
    "బ్యాటరీ కేంద్రాల్లో మీ దగ్గరి కేంద్రాన్ని వెతికి వెళ్లే ముందు లభ్యతను నిర్ధారించండి.",
    "बैटरी केंद्र में पास का स्थान खोजें और जाने से पहले उपलब्धता की पुष्टि करें।",
  ],
  q3: ["How do I follow a complaint?", "ఫిర్యాదు స్థితి ఎలా చూడాలి?", "शिकायत की स्थिति कैसे देखें?"],
  a3: [
    "Select Complaint in Conversations. If the problem remains after resolution, choose Reopen Ticket.",
    "సంభాషణల్లో ఫిర్యాదు ఎంచుకోండి. సమస్య ఇంకా ఉంటే మళ్లీ తెరవండి.",
    "बातचीत में शिकायत चुनें। समस्या बनी रहे तो टिकट फिर खोलें।",
  ],
  q4: ["What if a payment is missing?", "చెల్లింపు కనిపించకపోతే?", "भुगतान नहीं दिख रहा है?"],
  a4: [
    "Check Payments and raise a ticket with the booking ID. Do not send card details.",
    "చెల్లింపులు చూసి బుకింగ్ ఐడీతో టికెట్ పంపండి. కార్డు వివరాలు పంపవద్దు.",
    "भुगतान जाँचें और बुकिंग आईडी के साथ टिकट भेजें। कार्ड की जानकारी न भेजें।",
  ],
};

export type Label = keyof typeof copy;
export const translate = (lang: Language) => (key: Label) =>
  copy[key][lang === "te" ? 1 : lang === "hi" ? 2 : 0];

export type FaqCategory =
  | "All"
  | "Rentals & Extensions"
  | "Battery & Swaps"
  | "Payments & Deposits"
  | "Breakdown & Safety"
  | "KYC & Account";

export interface LocalizedFaq {
  id: string;
  category: Exclude<FaqCategory, "All">;
  q: Record<Language, string>;
  a: Record<Language, string>;
  linkTo?: string;
  linkLabel?: Record<Language, string>;
}

export const faqCategories: { id: FaqCategory; label: Record<Language, string> }[] = [
  { id: "All", label: { en: "All", te: "అన్నీ", hi: "सभी" } },
  { id: "Rentals & Extensions", label: { en: "Rentals & Extensions", te: "రెంటల్స్ & పొడిగింపు", hi: "रेंटल और विस्तार" } },
  { id: "Battery & Swaps", label: { en: "Battery & Swaps", te: "బ్యాటరీ & స్వాప్", hi: "बैटरी और स्वैप" } },
  { id: "Payments & Deposits", label: { en: "Payments & Deposits", te: "చెల్లింపులు & డిపాజిట్", hi: "भुगतान और डिपॉज़िट" } },
  { id: "Breakdown & Safety", label: { en: "Breakdown & Safety", te: "బ్రేక్‌డౌన్ & భద్రత", hi: "ब्रेकडाउन और सुरक्षा" } },
  { id: "KYC & Account", label: { en: "KYC & Account", te: "KYC & ఖాతా", hi: "KYC और खाता" } },
];

export const localizedFaqs: LocalizedFaq[] = [
  {
    id: "extend-rental",
    category: "Rentals & Extensions",
    q: {
      en: "How can I extend my current rental?",
      te: "నా ప్రస్తుత రెంటల్‌ను ఎలా పొడిగించాలి?",
      hi: "मैं अपना वर्तमान रेंटल कैसे बढ़ा सकता हूँ?",
    },
    a: {
      en: "Request an extension before your scheduled return time by contacting support or visiting your assigned hub. Extensions depend on bike availability and approved charges.",
      te: "షెడ్యూల్ చేసిన రిటర్న్ సమయానికి ముందే సపోర్ట్‌ను సంప్రదించి లేదా మీ హబ్‌లో పొడిగింపు కోసం అభ్యర్థించండి. పొడిగింపు బైక్ లభ్యతపై ఆధారపడి ఉంటుంది.",
      hi: "निर्धारित वापसी समय से पहले सपोर्ट से संपर्क कर या अपने हब पर जाकर विस्तार का अनुरोध करें। विस्तार बाइक की उपलब्धता और स्वीकृत शुल्क पर निर्भर करता है।",
    },
    linkTo: "/customer/active",
    linkLabel: { en: "Active Rental", te: "యాక్టివ్ రెంటల్", hi: "सक्रिय रेंटल" },
  },
  {
    id: "early-return",
    category: "Rentals & Extensions",
    q: {
      en: "How can I return my bike early?",
      te: "బైక్‌ను ముందుగానే ఎలా తిరిగి ఇవ్వాలి?",
      hi: "मैं बाइक समय से पहले कैसे वापस कर सकता हूँ?",
    },
    a: {
      en: "Contact your pickup hub or support team to schedule an early inspection and handover. Any eligible settlement follows your disclosed rental agreement terms.",
      te: "ముందస్తు తనిఖీ మరియు హ్యాండోవర్ కోసం మీ పికప్ హబ్ లేదా సపోర్ట్ బృందాన్ని సంప్రదించండి. సెటిల్‌మెంట్ మీ రెంటల్ ఒప్పందం ప్రకారం జరుగుతుంది.",
      hi: "जल्दी निरीक्षण और हैंडओवर के लिए अपने पिकअप हब या सपोर्ट टीम से संपर्क करें। अंतिम निपटान आपके रेंटल समझौते के अनुसार होता है।",
    },
    linkTo: "/customer/bookings",
    linkLabel: { en: "My Bookings", te: "నా బుకింగ్‌లు", hi: "मेरी बुकिंग" },
  },
  {
    id: "late-return",
    category: "Rentals & Extensions",
    q: {
      en: "What happens if I return my bike late?",
      te: "బైక్ ఆలస్యంగా తిరిగి ఇస్తే ఏమవుతుంది?",
      hi: "अगर मैं बाइक देर से वापस करूँ तो क्या होगा?",
    },
    a: {
      en: "Inform EV Rental Hub in advance if you expect a delay. Late return charges and any applicable grace period are governed by your booking rental agreement.",
      te: "ఆలస్యం అవుతుందనిపిస్తే ముందుగానే EV రెంటల్ హబ్‌కు తెలియజేయండి. ఆలస్య రుసుములు మీ బుకింగ్ ఒప్పందం ప్రకారం వర్తిస్తాయి.",
      hi: "देरी होने की संभावना हो तो पहले ही EV रेंटल हब को सूचित करें। लेट रिटर्न शुल्क आपके बुकिंग समझौते के अनुसार लागू होते हैं।",
    },
  },
  {
    id: "low-battery",
    category: "Battery & Swaps",
    q: {
      en: "What should I do if my battery is running low?",
      te: "బ్యాటరీ తక్కువగా ఉంటే ఏం చేయాలి?",
      hi: "बैटरी कम होने पर मुझे क्या करना चाहिए?",
    },
    a: {
      en: "Check your estimated remaining range on the Active Rental page and locate a nearby EV hub for charging or swapping. Stop safely if the battery indicator becomes critical.",
      te: "యాక్టివ్ రెంటల్ పేజీలో అంచనా రేంజ్ చూసి, దగ్గరి EV హబ్‌లో ఛార్జ్ లేదా స్వాప్ చేయండి. బ్యాటరీ క్రిటికల్‌గా ఉంటే సురక్షితంగా ఆపండి.",
      hi: "सक्रिय रेंटल पेज पर अनुमानित रेंज देखें और चार्ज या स्वैप के लिए पास के EV हब पर जाएँ। बैटरी क्रिटिकल होने पर सुरक्षित स्थान पर रुकें।",
    },
    linkTo: "/customer/active",
    linkLabel: { en: "Active Rental", te: "యాక్టివ్ రెంటల్", hi: "सक्रिय रेंटल" },
  },
  {
    id: "swap-hubs",
    category: "Battery & Swaps",
    q: {
      en: "Where can I find nearby battery swap hubs?",
      te: "దగ్గరి బ్యాటరీ స్వాప్ హబ్‌లను ఎక్కడ చూడాలి?",
      hi: "मैं पास के बैटरी स्वैप हब कहाँ खोज सकता हूँ?",
    },
    a: {
      en: "Open Battery Hubs to view hub locations, hours, and directions on the map. Confirm swap availability directly with the hub before travelling.",
      te: "మ్యాప్‌లో హబ్ స్థానాలు, సమయాలు మరియు మార్గం చూడటానికి బ్యాటరీ హబ్స్ తెరవండి. వెళ్లే ముందు లభ్యతను నిర్ధారించండి.",
      hi: "मैप पर हब स्थान, समय और दिशा-निर्देश देखने के लिए बैटरी हब खोलें। जाने से पहले उपलब्धता की पुष्टि करें।",
    },
    linkTo: "/customer/hubs",
    linkLabel: { en: "Battery Hubs", te: "బ్యాటరీ హబ్స్", hi: "बैटरी हब" },
  },
  {
    id: "swaps-included",
    category: "Battery & Swaps",
    q: {
      en: "Are battery swaps included in my rental plan?",
      te: "నా రెంటల్ ప్లాన్‌లో బ్యాటరీ స్వాప్‌లు ఉంటాయా?",
      hi: "क्या मेरे रेंटल प्लान में बैटरी स्वैप शामिल हैं?",
    },
    a: {
      en: "Swap inclusions depend on the specific rental plan and terms shown before checkout. Any additional swap charges must be disclosed before service.",
      te: "స్వాప్ సౌకర్యం మీ బుకింగ్ సమయంలో చూపిన రెంటల్ ప్లాన్ మరియు నిబంధనలపై ఆధారపడి ఉంటుంది.",
      hi: "स्वैप की सुविधा चेकआउट से पहले दिखाए गए आपके रेंटल प्लान और शर्तों पर निर्भर करती है।",
    },
    linkTo: "/customer/membership",
    linkLabel: { en: "Membership Plans", te: "మెంబర్‌షిప్ ప్లాన్స్", hi: "मेंबरशिप प्लान" },
  },
  {
    id: "payment-status",
    category: "Payments & Deposits",
    q: {
      en: "How can I check my payment status?",
      te: "నా చెల్లింపు స్థితిని ఎలా తనిఖీ చేయాలి?",
      hi: "मैं अपने भुगतान की स्थिति कैसे देख सकता हूँ?",
    },
    a: {
      en: "Visit Payments to view confirmed, pending, failed, and refunded payment records along with printable personal summaries. Never share card details in support tickets.",
      te: "చెల్లింపుల పేజీలో నిర్ధారించిన, పెండింగ్ మరియు రీఫండ్ అయిన రికార్డులను చూడవచ్చు. సపోర్ట్ టికెట్లలో కార్డు వివరాలు పంపవద్దు.",
      hi: "पुष्ट, लंबित, विफल और रिफंड किए गए भुगतान रिकॉर्ड देखने के लिए भुगतान पेज खोलें। टिकट में कार्ड विवरण साझा न करें।",
    },
    linkTo: "/customer/payments",
    linkLabel: { en: "Payments", te: "చెల్లింపులు", hi: "भुगतान" },
  },
  {
    id: "deposit-refund",
    category: "Payments & Deposits",
    q: {
      en: "When will my security deposit be refunded?",
      te: "నా సెక్యూరిటీ డిపాజిట్ ఎప్పుడు రీఫండ్ అవుతుంది?",
      hi: "मेरी सिक्योरिटी डिपॉज़िट कब रिफंड होगी?",
    },
    a: {
      en: "After vehicle return inspection and settlement of any applicable dues, eligible remaining deposits are processed according to the disclosed refund period in your rental agreement.",
      te: "వాహన రిటర్న్ తనిఖీ మరియు బకాయిల సెటిల్‌మెంట్ తర్వాత, అర్హత గల డిపాజిట్ మీ ఒప్పందంలో పేర్కొన్న గడువులో ప్రాసెస్ చేయబడుతుంది.",
      hi: "वाहन वापसी निरीक्षण और लागू बकाया के निपटान के बाद, पात्र डिपॉज़िट आपके समझौते में बताई गई अवधि के अनुसार प्रोसेस की जाती है।",
    },
  },
  {
    id: "bike-breakdown",
    category: "Breakdown & Safety",
    q: {
      en: "What should I do if my EV bike breaks down?",
      te: "EV బైక్ పాడైతే ఏం చేయాలి?",
      hi: "EV बाइक खराब हो जाए तो क्या करें?",
    },
    a: {
      en: "Move to a safe location and do not attempt unauthorized repairs. Open Bike Service to find a technician or call support directly during operating hours.",
      te: "సురక్షిత ప్రదేశానికి వెళ్లి అనధికార మరమ్మతులు చేయకండి. బైక్ సర్వీస్‌లో టెక్నీషియన్‌ను చూడండి లేదా సపోర్ట్‌కు కాల్ చేయండి.",
      hi: "सुरक्षित जगह पर जाएँ और अनधिकृत मरम्मत न करें। बाइक सर्विस में तकनीशियन देखें या सपोर्ट को कॉल करें।",
    },
    linkTo: "/customer/tracking",
    linkLabel: { en: "Bike Service", te: "బైక్ సర్వీస్", hi: "बाइक सर्विस" },
  },
  {
    id: "accident-emergency",
    category: "Breakdown & Safety",
    q: {
      en: "How can I report an accident or emergency?",
      te: "ప్రమాదం లేదా అత్యవసర పరిస్థితిని ఎలా నివేదించాలి?",
      hi: "दुर्घटना या आपातकाल की रिपोर्ट कैसे करें?",
    },
    a: {
      en: "Call 112 immediately for medical or urgent safety emergencies. Once safe, open Safety & SOS to notify emergency contacts and submit an incident report.",
      te: "వైద్య లేదా అత్యవసర భద్రతా పరిస్థితుల్లో వెంటనే 112కు కాల్ చేయండి. ఆ తర్వాత Safety & SOS తెరిచి నివేదించండి.",
      hi: "चिकित्सा या तत्काल सुरक्षा आपातकाल में तुरंत 112 पर कॉल करें। सुरक्षित होने पर सुरक्षा और SOS खोलें।",
    },
    linkTo: "/customer/safety",
    linkLabel: { en: "Safety & SOS", te: "భద్రత & SOS", hi: "सुरक्षा और SOS" },
  },
  {
    id: "update-kyc",
    category: "KYC & Account",
    q: {
      en: "How can I complete or update my KYC?",
      te: "నా KYCని ఎలా పూర్తి చేయాలి లేదా అప్‌డేట్ చేయాలి?",
      hi: "मैं अपना KYC कैसे पूरा या अपडेट कर सकता हूँ?",
    },
    a: {
      en: "Open Documents & KYC to view application status, upload accepted ID proofs (such as Masked Aadhaar where supported), and resubmit any rejected documents.",
      te: "మీ దరఖాస్తు స్థితి చూడటానికి మరియు ఆమోదించబడిన ID పత్రాలు అప్‌లోడ్ చేయడానికి డాక్యుమెంట్స్ & KYC తెరవండి.",
      hi: "अपनी स्थिति देखने और स्वीकृत ID दस्तावेज़ अपलोड करने के लिए दस्तावेज़ और KYC खोलें।",
    },
    linkTo: "/customer/kyc",
    linkLabel: { en: "Documents & KYC", te: "డాక్యుమెంట్స్ & KYC", hi: "दस्तावेज़ और KYC" },
  },
  {
    id: "update-account",
    category: "KYC & Account",
    q: {
      en: "How can I update my account information?",
      te: "నా ఖాతా వివరాలను ఎలా అప్‌డేట్ చేయాలి?",
      hi: "मैं अपनी खाता जानकारी कैसे अपडेट कर सकता हूँ?",
    },
    a: {
      en: "Go to Profile & settings to review your account details, switch light/dark theme, and update local preferences.",
      te: "మీ ఖాతా వివరాలు, లైట్/డార్క్ థీమ్ మరియు ప్రాధాన్యతలను మార్చడానికి ప్రొఫైల్ & సెట్టింగ్స్ తెరవండి.",
      hi: "खाता विवरण, लाइट/डार्क थीम और प्राथमिकताएँ बदलने के लिए प्रोफ़ाइल और सेटिंग्स खोलें।",
    },
    linkTo: "/customer/profile",
    linkLabel: { en: "Profile & Settings", te: "ప్రొఫైల్ & సెట్టింగ్స్", hi: "प्रोफ़ाइल और सेटिंग्स" },
  },
];
