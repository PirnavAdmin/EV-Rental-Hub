export const languages = { en: "English", te: "తెలుగు", hi: "हिन्दी" };
export type Language = keyof typeof languages;
export const copy = {
  incident:["Safety incidents","భద్రతా ఘటనలు","सुरक्षा घटनाएँ"],
  title: ["Help & support", "సహాయం మరియు మద్దతు", "सहायता केंद्र"],
  ticket: ["Support ticket", "సహాయ టికెట్", "सहायता टिकट"],
  complaint: ["Complaint", "ఫిర్యాదు", "शिकायत"],
  chat: ["Live chat", "లైవ్ చాట్", "लाइव चैट"],
  callback: ["Request a callback", "కాల్ చేయమని కోరండి", "कॉल का अनुरोध करें"],
  online: [
    "Agent available",
    "ప్రతినిధి అందుబాటులో ఉన్నారు",
    "प्रतिनिधि उपलब्ध है",
  ],
  offline: [
    "Chat offline · Leave a ticket",
    "చాట్ అందుబాటులో లేదు · టికెట్ పంపండి",
    "चैट बंद है · टिकट भेजें",
  ],
  history: ["Conversations", "సంభాషణలు", "बातचीत"],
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
    "Never share OTPs, passwords or card details.",
    "ఓటీపీలు, పాస్‌వర్డ్‌లు లేదా కార్డు వివరాలు పంపవద్దు.",
    "ओटीपी, पासवर्ड या कार्ड की जानकारी न भेजें।",
  ],
  reopen: ["Reopen", "మళ్లీ తెరవండి", "फिर खोलें"],
  rate: ["Rate support", "సేవకు రేటింగ్ ఇవ్వండి", "सेवा को रेट करें"],
  empty: [
    "No conversations here yet",
    "ఇంకా సంభాషణలు లేవు",
    "अभी कोई बातचीत नहीं है",
  ],
  choose: [
    "Choose a conversation to see messages",
    "సందేశాలు చూడటానికి సంభాషణను ఎంచుకోండి",
    "संदेश देखने के लिए बातचीत चुनें",
  ],
  agent: ["Support team", "సహాయక బృందం", "सहायता टीम"],
  customer: ["Customer", "కస్టమర్", "ग्राहक"],
  faq: [
    "Frequently asked questions",
    "తరచుగా అడిగే ప్రశ్నలు",
    "अक्सर पूछे गए सवाल",
  ],
  retry: ["Retry", "మళ్లీ ప్రయత్నించండి", "फिर प्रयास करें"],
  loading: ["Loading…", "లోడ్ అవుతోంది…", "लोड हो रहा है…"],
  repair: ["Bike service", "బైక్ సర్వీస్", "बाइक सर्विस"],
  hubs: ["Battery hubs", "బ్యాటరీ కేంద్రాలు", "बैटरी केंद्र"],
  q1: [
    "What if my bike breaks down?",
    "బైక్ పాడైతే ఏం చేయాలి?",
    "बाइक खराब हो जाए तो क्या करें?",
  ],
  a1: [
    "Open Bike Service and enter your PIN to find a technician. Repair labour is free for the first 30 rental days. Parts cost extra.",
    "బైక్ సర్వీస్‌లో మీ పిన్ కోడ్ నమోదు చేసి టెక్నీషియన్‌ను కనుగొనండి. మొదటి 30 రోజులు సర్వీస్ ఉచితం. విడిభాగాలకు అదనపు చార్జీలు ఉంటాయి.",
    "बाइक सर्विस में पिन कोड डालकर तकनीशियन खोजें। पहले 30 दिन मरम्मत का श्रम शुल्क नहीं लगता। पुर्जों का शुल्क अलग है।",
  ],
  q2: [
    "Where can I swap a battery?",
    "బ్యాటరీ ఎక్కడ మార్చుకోవచ్చు?",
    "बैटरी कहाँ बदल सकते हैं?",
  ],
  a2: [
    "Open Battery hubs to find a location and check availability before travelling.",
    "బ్యాటరీ కేంద్రాల్లో మీ దగ్గరి కేంద్రాన్ని వెతికి వెళ్లే ముందు లభ్యతను చూడండి.",
    "बैटरी केंद्र में पास का स्थान खोजें और जाने से पहले उपलब्धता जाँचें।",
  ],
  q3: [
    "How do I follow a complaint?",
    "ఫిర్యాదు స్థితి ఎలా చూడాలి?",
    "शिकायत की स्थिति कैसे देखें?",
  ],
  a3: [
    "Select Complaint in Conversations. If the problem remains after resolution, choose Reopen.",
    "సంభాషణల్లో ఫిర్యాదు ఎంచుకోండి. సమస్య ఇంకా ఉంటే మళ్లీ తెరవండి.",
    "बातचीत में शिकायत चुनें। समस्या बनी रहे तो फिर खोलें।",
  ],
  q4: [
    "What if a payment is missing?",
    "చెల్లింపు కనిపించకపోతే?",
    "भुगतान नहीं दिख रहा है?",
  ],
  a4: [
    "Check Payments and raise a ticket with the booking ID. Do not send card details.",
    "చెల్లింపులు చూసి బుకింగ్ ఐడీతో టికెట్ పంపండి. కార్డు వివరాలు పంపవద్దు.",
    "भुगतान जाँचें और बुकिंग आईडी के साथ टिकट भेजें। कार्ड की जानकारी न भेजें।",
  ],
};
export type Label = keyof typeof copy;
export const translate = (lang: Language) => (key: Label) =>
  copy[key][lang === "te" ? 1 : lang === "hi" ? 2 : 0];
