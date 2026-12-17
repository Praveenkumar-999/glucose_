import {
  analyzeGlucoseContext,
  filterFoodsByPreferences,
} from './nutritionEngine.js';

export const LANGUAGE_CONFIG = {
  en: { code: 'en', name: 'English', bcp47: 'en-US' },
  hi: { code: 'hi', name: 'हिन्दी (Hindi)', bcp47: 'hi-IN' },
  te: { code: 'te', name: 'తెలుగు (Telugu)', bcp47: 'te-IN' },
  ta: { code: 'ta', name: 'தமிழ் (Tamil)', bcp47: 'ta-IN' },
  kn: { code: 'kn', name: 'ಕನ್ನಡ (Kannada)', bcp47: 'kn-IN' },
  ml: { code: 'ml', name: 'മലയാളം (Malayalam)', bcp47: 'ml-IN' },
  bn: { code: 'bn', name: 'বাংলা (Bengali)', bcp47: 'bn-IN' },
  mr: { code: 'mr', name: 'मराठी (Marathi)', bcp47: 'mr-IN' },
  es: { code: 'es', name: 'Español (Spanish)', bcp47: 'es-ES' },
  fr: { code: 'fr', name: 'Français (French)', bcp47: 'fr-FR' },
  de: { code: 'de', name: 'Deutsch (German)', bcp47: 'de-DE' },
  ar: { code: 'ar', name: 'العربية (Arabic)', bcp47: 'ar-SA' },
};

export function detectLanguage(text = '', preferredCode = 'auto') {
  const cleanPref = String(preferredCode || 'auto').trim().toLowerCase().split('-')[0];
  const str = String(text || '');

  // Script-based detection always takes priority if user wrote/spoke in non-Latin script
  if (/[\u0C00-\u0C7F]/.test(str)) return LANGUAGE_CONFIG.te;
  if (/[\u0B80-\u0BFF]/.test(str)) return LANGUAGE_CONFIG.ta;
  if (/[\u0C80-\u0CFF]/.test(str)) return LANGUAGE_CONFIG.kn;
  if (/[\u0D00-\u0D7F]/.test(str)) return LANGUAGE_CONFIG.ml;
  if (/[\u0980-\u09FF]/.test(str)) return LANGUAGE_CONFIG.bn;
  if (/[\u0600-\u06FF]/.test(str)) return LANGUAGE_CONFIG.ar;
  if (/[\u0900-\u097F]/.test(str)) {
    if (/(काय|माझी|माझा|जेवण|साखर|खाऊ)/.test(str) || cleanPref === 'mr') {
      return LANGUAGE_CONFIG.mr;
    }
    return LANGUAGE_CONFIG.hi;
  }

  if (cleanPref && cleanPref !== 'auto' && LANGUAGE_CONFIG[cleanPref]) {
    return LANGUAGE_CONFIG[cleanPref];
  }

  const lower = str.toLowerCase();
  if (/[¿¡ñáéíóú]/.test(lower) || /\b(qué|como|comida|glucosa|desayuno|almuerzo|cena|azúcar|puedo|hola)\b/.test(lower)) {
    return LANGUAGE_CONFIG.es;
  }
  if (/[çàâêîôûéè]|(\b(bonjour|repas|glycémie|manger|déjeuner|dîner|sucre|que)\b)/.test(lower)) {
    return LANGUAGE_CONFIG.fr;
  }
  if (/[äöüß]|(\b(blutzucker|essen|frühstück|mittagessen|abendessen|hallo|kann)\b)/.test(lower)) {
    return LANGUAGE_CONFIG.de;
  }
  if (/\b(kya|khana|khau|khaoon|chahiye|mera|kitna|shukar|namaste|batao)\b/.test(lower)) {
    return LANGUAGE_CONFIG.hi;
  }
  if (/\b(tinali|emi|naa|cheppu|bhojanam|tinavacha|ela)\b/.test(lower)) {
    return LANGUAGE_CONFIG.te;
  }
  if (/\b(saapadu|enna|saapidanum|sarkkarai|eppadi)\b/.test(lower)) {
    return LANGUAGE_CONFIG.ta;
  }

  return LANGUAGE_CONFIG.en;
}

function pickRelevantFoods(question, eligibleFoods, targetCategory) {
  const lower = String(question || '').toLowerCase();

  let slotHint = targetCategory;
  if (/(breakfast|morning|nashta|tiffins|tiffin|desayuno|petit|नाश्ता|ఉదయం|காலை)/i.test(lower)) {
    slotHint = 'breakfast';
  } else if (/(lunch|afternoon|midday|almuerzo|déjeuner|दोपहर|మధ్యాహ్నం|மதியம்)/i.test(lower)) {
    slotHint = 'lunch';
  } else if (/(dinner|night|evening meal|cena|dîner|रात|రాత్రి|இரவு)/i.test(lower)) {
    slotHint = 'dinner';
  } else if (/(snack|tea time|evening|merienda|नाश्ते|స్నాక్|சிற்றுண்டி)/i.test(lower)) {
    slotHint = 'snacks';
  }

  // Match explicit food keywords mentioned by user
  const directMatches = eligibleFoods.filter((f) => {
    const words = f.name.toLowerCase().split(/\s+/).filter((w) => w.length >= 4);
    return words.some((w) => lower.includes(w));
  });

  if (directMatches.length > 0) {
    const rest = eligibleFoods.filter(
      (f) => f.category === slotHint && !directMatches.some((d) => d.id === f.id)
    );
    return [...directMatches, ...rest].slice(0, 3);
  }

  const slotMatches = eligibleFoods.filter((f) => f.category === slotHint);
  if (slotMatches.length >= 3) return slotMatches.slice(0, 3);
  return [...slotMatches, ...eligibleFoods.filter((f) => f.category !== slotHint)].slice(0, 3);
}

function buildLocalizedTemplates(langCode, data) {
  const {
    readingVal,
    slotLabel,
    recentCount,
    recentAvg,
    foodNames,
    safetyLevel,
    dietLabel,
    allergiesList,
  } = data;

  const hasReading = readingVal !== null && readingVal !== undefined;
  const foodsText = foodNames.join(', ');
  const allergyNote = allergiesList.length > 0 ? allergiesList.join(', ') : null;

  const map = {
    en: {
      summary: hasReading
        ? `Your latest recorded sample is ${readingVal} mg/dL (${slotLabel}). Across your last ${recentCount} logged readings, your average is ${recentAvg} mg/dL — a single reading alone isn't used for medical decisions, so looking at your multi-day pattern together with balanced meals helps most.`
        : `You haven't logged a glucose reading yet today. Focusing on fiber-rich, protein-paired balanced meals is a great foundation while you start tracking.`,
      foodGuide: `Based on your ${dietLabel} preference${allergyNote ? ` (excluding ${allergyNote})` : ''}, balanced choices to consider next include ${foodsText}. Pair whole grains or millets with dal, vegetables, or lean protein, and drink plain water between meals.`,
      safetyUrgent: `Important safety note: Your recent reading (${readingVal} mg/dL) is unusually low. Please follow your clinician-provided care plan right away, and if you feel shaky, dizzy, confused, or suspect hypoglycemia, seek urgent medical care immediately.`,
      safetyWarning: `Important safety note: Your recent reading (${readingVal} mg/dL) is outside typical ranges. Please follow your clinician-provided care plan and contact your healthcare team if unusual readings continue or you feel unwell.`,
      disclaimer: 'General nutrition & tracking guidance only — not medical advice or a diagnosis.',
    },
    hi: {
      summary: hasReading
        ? `आपकी हालिया ग्लूकोज़ रीडिंग ${readingVal} mg/dL (${slotLabel}) है। आपकी पिछली ${recentCount} रीडिंग का औसत ${recentAvg} mg/dL है — केवल एक रीडिंग के आधार पर कोई चिकित्सा निर्णय नहीं लिया जाता, इसलिए पूरे पैटर्न और संतुलित भोजन पर ध्यान देना बेहतर होता है।`
        : `अभी तक कोई ग्लूकोज़ रीडिंग दर्ज नहीं है। नियमित ट्रैकिंग के साथ फाइबर और प्रोटीन युक्त संतुलित भोजन चुनना एक अच्छा तरीका है।`,
      foodGuide: `आपकी ${dietLabel} पसंद${allergyNote ? ` (${allergyNote} को छोड़कर)` : ''} के अनुसार अगले भोजन के लिए ${foodsText} अच्छे संतुलित विकल्प हैं। साबुत अनाज या बाजरा/रागी को दाल, सब्ज़ियों और पर्याप्त पानी के साथ लें।`,
      safetyUrgent: `सुरक्षा सूचना: आपकी हालिया रीडिंग (${readingVal} mg/dL) काफी कम है। कृपया तुरंत अपने डॉक्टर द्वारा दिए गए केयर प्लान का पालन करें। यदि चक्कर आना, पसीना या कमजोरी महसूस हो तो तुरंत चिकित्सकीय सहायता लें।`,
      safetyWarning: `सुरक्षा सूचना: आपकी हालिया रीडिंग (${readingVal} mg/dL) सामान्य सीमा से अलग है। कृपया अपने डॉक्टर के केयर प्लान का पालन करें और समस्या बनी रहने पर स्वास्थ्य टीम से संपर्क करें।`,
      disclaimer: 'यह केवल सामान्य पोषण जानकारी है, चिकित्सीय सलाह या निदान नहीं है।',
    },
    te: {
      summary: hasReading
        ? `మీ తాజా గ్లూకోజ్ రీడింగ్ ${readingVal} mg/dL (${slotLabel}). గత ${recentCount} రీడింగ్‌ల సగటు ${recentAvg} mg/dL — ఒక్క రీడింగ్‌తో మాత్రమే వైద్య నిర్ణయాలు తీసుకోకూడదు, మొత్తం ధోరణి మరియు సమతుల్య ఆహారం ముఖ్యం.`
        : `ఇప్పటివరకు గ్లూకోజ్ రీడింగ్ నమోదు కాలేదు. ట్రాకింగ్‌తో పాటు ఫైబర్ మరియు ప్రోటీన్ ఉన్న సమతుల్య ఆహారం తీసుకోవడం మంచిది.`,
      foodGuide: `మీ ${dietLabel} ఆహార ప్రాధాన్యత${allergyNote ? ` (${allergyNote} లేకుండా)` : ''} ప్రకారం ${foodsText} తదుపరి భోజనానికి మంచి ఎంపికలు. పప్పు, కూరగాయలు మరియు సరిపడినంత నీటితో కలిపి తీసుకోండి.`,
      safetyUrgent: `ముఖ్యమైన భద్రతా సూచన: మీ రీడింగ్ (${readingVal} mg/dL) చాలా తక్కువగా ఉంది. దయచేసి వెంటనే మీ డాక్టర్ సూచించిన కేర్ ప్లాన్ పాటించండి. తలతిరగడం, చెమటలు లేదా బలహీనత ఉంటే తక్షణ వైద్య సహాయం పొందండి.`,
      safetyWarning: `భద్రతా సూచన: మీ రీడింగ్ (${readingVal} mg/dL) సాధారణ పరిధి కంటే భిన్నంగా ఉంది. దయచేసి మీ వైద్యుల సూచనలను పాటించండి.`,
      disclaimer: 'ఇది సాధారణ పోషకాహార సమాచారం మాత్రమే, వైద్య సలహా కాదు.',
    },
    ta: {
      summary: hasReading
        ? `உங்கள் சமீபத்திய குளுக்கோஸ் அளவு ${readingVal} mg/dL (${slotLabel}). கடந்த ${recentCount} பதிவுகளின் சராசரி ${recentAvg} mg/dL ஆகும் — ஒரே ஒரு அளவை வைத்து மருத்துவ முடிவு எடுக்கக்கூடாது; முழுப் போக்கையும் சமச்சீரான உணவையும் கவனத்தில் கொள்வது சிறந்தது.`
        : `இன்னும் குளுக்கோஸ் அளவு பதிவு செய்யப்படவில்லை. நார்ச்சத்து மற்றும் புரதம் நிறைந்த சமச்சீரான உணவைத் தேர்ந்தெடுப்பது நல்லது.`,
      foodGuide: `உங்கள் ${dietLabel} உணவு விருப்பத்திற்கு ஏற்ப${allergyNote ? ` (${allergyNote} தவிர்த்து)` : ''}, அடுத்த உணவுக்கு ${foodsText} ஆகியவை நல்ல தேர்வுகளாகும். காய்கறிகள், பருப்பு மற்றும் போதிய தண்ணீருடன் சேர்த்து சாப்பிடவும்.`,
      safetyUrgent: `பாதுகாப்பு குறிப்பு: உங்கள் அளவு (${readingVal} mg/dL) மிகவும் குறைவாக உள்ளது. உடனடியாக உங்கள் மருத்துவரின் பராமரிப்புத் திட்டத்தைப் பின்பற்றவும்; மயக்கம் அல்லது நடுக்கம் இருந்தால் அவசர மருத்துவ உதவியை நாடவும்.`,
      safetyWarning: `பாதுகாப்பு குறிப்பு: உங்கள் அளவு (${readingVal} mg/dL) வழக்கத்தை விட மாறுபட்டுள்ளது. தயவுசெய்து உங்கள் மருத்துவரின் ஆலோசனையைப் பின்பற்றவும்.`,
      disclaimer: 'இது பொதுவான ஊட்டச்சத்து தகவல் மட்டுமே, மருத்துவ ஆலோசனை அல்ல.',
    },
    kn: {
      summary: hasReading
        ? `ನಿಮ್ಮ ಇತ್ತೀಚಿನ ಗ್ಲೂಕೋಸ್ ಮಟ್ಟ ${readingVal} mg/dL (${slotLabel}). ಕಳೆದ ${recentCount} ದಾಖಲೆಗಳ ಸರಾಸರಿ ${recentAvg} mg/dL ಆಗಿದೆ — ಕೇವಲ ಒಂದೇ ರೀಡಿಂಗ್ ಆಧಾರದ ಮೇಲೆ ವೈದ್ಯಕೀಯ ನಿರ್ಧಾರ ತೆಗೆದುಕೊಳ್ಳಬಾರದು.`
        : `ಇದುವರೆಗೆ ಗ್ಲೂಕೋಸ್ ರೀಡಿಂಗ್ ದಾಖಲಾಗಿಲ್ಲ. ಫೈಬರ್ ಮತ್ತು ಪ್ರೋಟೀನ್ ಯುಕ್ತ ಸಮತೋಲಿತ ಆಹಾರ ಉತ್ತಮ ಆಯ್ಕೆಯಾಗಿದೆ.`,
      foodGuide: `ನಿಮ್ಮ ${dietLabel} ಆಯ್ಕೆಯ ಪ್ರಕಾರ ${foodsText} ಮುಂದಿನ ಊಟಕ್ಕೆ ಉತ್ತಮ ಸಮತೋಲಿತ ಆಯ್ಕೆಗಳಾಗಿವೆ. ತರಕಾರಿಗಳು ಮತ್ತು ಸಾಕಷ್ಟು ನೀರಿನೊಂದಿಗೆ ಸೇವಿಸಿ.`,
      safetyUrgent: `ಸುರಕ್ಷತಾ ಸೂಚನೆ: ನಿಮ್ಮ ರೀಡಿಂಗ್ (${readingVal} mg/dL) ತುಂಬಾ ಕಡಿಮೆಯಾಗಿದೆ. ದಯವಿಟ್ಟು ತಕ್ಷಣ ನಿಮ್ಮ ವೈದ್ಯರ ಆರೈಕೆ ಯೋಜನೆಯನ್ನು ಅನುಸರಿಸಿ ಮತ್ತು ತುರ್ತು ವೈದ್ಯಕೀಯ ನೆರವು ಪಡೆಯಿರಿ.`,
      safetyWarning: `ಸುರಕ್ಷತಾ ಸೂಚನೆ: ನಿಮ್ಮ ರೀಡಿಂಗ್ (${readingVal} mg/dL) ಸಾಮಾನ್ಯಕ್ಕಿಂತ ಭಿನ್ನವಾಗಿದೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ವೈದ್ಯರ ಮಾರ್ಗದರ್ಶನವನ್ನು ಅನುಸರಿಸಿ.`,
      disclaimer: 'ಇದು ಸಾಮಾನ್ಯ ಪೋಷಣಾ ಮಾಹಿತಿ ಮಾತ್ರ, ವೈದ್ಯಕೀಯ ಸಲಹೆಯಲ್ಲ.',
    },
    ml: {
      summary: hasReading
        ? `നിങ്ങളുടെ ഏറ്റവും പുതിയ ഗ്ലൂക്കോസ് റീഡിംഗ് ${readingVal} mg/dL (${slotLabel}) ആണ്. കഴിഞ്ഞ ${recentCount} റീഡിംഗുകളുടെ ശരാശരി ${recentAvg} mg/dL ആണ് — ഒരു റീഡിംഗ് മാത്രം അടിസ്ഥാനമാക്കി ചികിത്സാ തീരുമാനങ്ങൾ എടുക്കരുത്.`
        : `ഇതുവരെ ഗ്ലൂക്കോസ് റീഡിംഗ് രേഖപ്പെടുത്തിയിട്ടില്ല. നാരുകളും പ്രോട്ടീനും അടങ്ങിയ സമീകൃതാഹാരം തിരഞ്ഞെടുക്കുക.`,
      foodGuide: `നിങ്ങളുടെ ${dietLabel} ഭക്ഷണരീതിക്കനുസരിച്ച് ${foodsText} അടുത്ത ഭക്ഷണത്തിന് നല്ല തിരഞ്ഞെടുപ്പുകളാണ്. പച്ചക്കറികളും ധാരാളം വെള്ളവും ഉൾപ്പെടുത്തുക.`,
      safetyUrgent: `സുരക്ഷാ മുന്നറിയിപ്പ്: നിങ്ങളുടെ റീഡിംഗ് (${readingVal} mg/dL) വളരെ കുറവാണ്. ഉടൻ തന്നെ ഡോക്ടറുടെ നിർദ്ദേശങ്ങൾ പാലിക്കുകയും അടിയന്തിര വൈദ്യസഹായം തേടുകയും ചെയ്യുക.`,
      safetyWarning: `സുരക്ഷാ മുന്നറിയിപ്പ്: നിങ്ങളുടെ റീഡിംഗ് (${readingVal} mg/dL) പതിവിലും വ്യത്യസ്തമാണ്. ദയവായി ഡോക്ടറുടെ കെയർ പ്ലാൻ പിന്തുടരുക.`,
      disclaimer: 'ഇത് പൊതുവായ പോഷകാഹാര വിവരം മാത്രമാണ്, വൈദ്യോപദേശമല്ല.',
    },
    bn: {
      summary: hasReading
        ? `আপনার সাম্প্রতিক গ্লুকোজ রিডিং ${readingVal} mg/dL (${slotLabel})। শেষ ${recentCount}টি রিডিংয়ের গড় ${recentAvg} mg/dL — শুধুমাত্র একটি রিডিংয়ের ওপর ভিত্তি করে চিকিৎসা সিদ্ধান্ত নেওয়া উচিত নয়।`
        : `এখনো কোনো গ্লুকোজ রিডিং যোগ করা হয়নি। নিয়মিত ট্র্যাকিংয়ের সাথে আঁশ ও প্রোটিনসমৃদ্ধ সুষম খাবার বেছে নিন।`,
      foodGuide: `আপনার ${dietLabel} পছন্দ অনুযায়ী পরবর্তী খাবারের জন্য ${foodsText} ভালো সুষম বিকল্প হতে পারে। সবজি, ডাল এবং পর্যাপ্ত পানির সাথে গ্রহণ করুন।`,
      safetyUrgent: `সতর্কতা: আপনার সাম্প্রতিক রিডিং (${readingVal} mg/dL) অনেক কম। অনুগ্রহ করে অবিলম্বে চিকিৎসকের পরামর্শ অনুসরণ করুন এবং জরুরি চিকিৎসা সহায়তা নিন।`,
      safetyWarning: `সতর্কতা: আপনার সাম্প্রতিক রিডিং (${readingVal} mg/dL) স্বাভাবিক সীমার বাইরে। অনুগ্রহ করে চিকিৎসকের পরামর্শ মেনে চলুন।`,
      disclaimer: 'এটি শুধুমাত্র সাধারণ পুষ্টি তথ্য, কোনো চিকিৎসা পরামর্শ নয়।',
    },
    mr: {
      summary: hasReading
        ? `तुमची ताजी ग्लुकोज नोंद ${readingVal} mg/dL (${slotLabel}) आहे. मागील ${recentCount} नोंदींची सरासरी ${recentAvg} mg/dL आहे — केवळ एका नोंदीवरून वैद्यकीय निर्णय घेऊ नये.`
        : `अद्याप ग्लुकोज नोंद केलेली नाही. फायबर आणि प्रथिनेयुक्त संतुलित आहार निवडा.`,
      foodGuide: `तुमच्या ${dietLabel} पसंतीनुसार पुढील जेवणासाठी ${foodsText} हे उत्तम संतुलित पर्याय आहेत. भाज्या आणि पुरेशा पाण्यासोबत घ्या.`,
      safetyUrgent: `सुरक्षा सूचना: तुमची नोंद (${readingVal} mg/dL) खूप कमी आहे. कृपया तात्काळ तुमच्या डॉक्टरांच्या सल्ल्याचे पालन करा आणि गरज असल्यास तातडीची वैद्यकीय मदत घ्या.`,
      safetyWarning: `सुरक्षा सूचना: तुमची नोंद (${readingVal} mg/dL) नेहमीपेक्षा वेगळी आहे. कृपया डॉक्टरांच्या केअर प्लॅनचे पालन करा.`,
      disclaimer: 'ही केवळ सामान्य पोषण माहिती आहे, वैद्यकीय सल्ला नाही.',
    },
    es: {
      summary: hasReading
        ? `Tu lectura más reciente es ${readingVal} mg/dL (${slotLabel}). En tus últimas ${recentCount} mediciones, el promedio es ${recentAvg} mg/dL — una sola lectura no basta para tomar decisiones médicas, por eso observamos la tendencia junto con comidas equilibradas.`
        : `Aún no has registrado una lectura de glucosa. Priorizar comidas ricas en fibra y proteína es un gran punto de partida.`,
      foodGuide: `Según tu preferencia ${dietLabel}${allergyNote ? ` (sin ${allergyNote})` : ''}, buenas opciones equilibradas para tu próxima comida son ${foodsText}. Acompáñalas con verduras y agua natural.`,
      safetyUrgent: `Aviso importante de seguridad: Tu lectura reciente (${readingVal} mg/dL) es muy baja. Sigue de inmediato el plan indicado por tu médico y busca atención médica urgente si presentas mareos, temblores o síntomas de hipoglucemia.`,
      safetyWarning: `Aviso importante: Tu lectura reciente (${readingVal} mg/dL) está fuera de los rangos habituales. Sigue tu plan médico y consulta a tu equipo de salud si persiste.`,
      disclaimer: 'Esto es orientación nutricional general, no un consejo médico ni diagnóstico.',
    },
    fr: {
      summary: hasReading
        ? `Votre dernière mesure est de ${readingVal} mg/dL (${slotLabel}). Sur vos ${recentCount} dernières mesures, la moyenne est de ${recentAvg} mg/dL — une seule mesure ne suffit pas pour une décision médicale.`
        : `Vous n'avez pas encore enregistré de glycémie. Privilégiez des repas équilibrés riches en fibres et en protéines.`,
      foodGuide: `Selon votre profil ${dietLabel}${allergyNote ? ` (sans ${allergyNote})` : ''}, voici des choix équilibrés pour votre prochain repas : ${foodsText}. Associez légumes, protéines et bonne hydratation.`,
      safetyUrgent: `Note de sécurité importante : Votre mesure récente (${readingVal} mg/dL) est très basse. Suivez immédiatement le plan de votre médecin et consultez un service d'urgence en cas de malaise ou d'hypoglycémie suspectée.`,
      safetyWarning: `Note de sécurité : Votre mesure récente (${readingVal} mg/dL) est inhabituelle. Veuillez suivre les recommandations de votre professionnel de santé.`,
      disclaimer: 'Conseils nutritionnels généraux uniquement, et non un avis médical.',
    },
    de: {
      summary: hasReading
        ? `Dein letzter Messwert liegt bei ${readingVal} mg/dL (${slotLabel}). Über deine letzten ${recentCount} Messungen beträgt der Durchschnitt ${recentAvg} mg/dL — ein einzelner Wert allein reicht nicht für medizinische Entscheidungen.`
        : `Du hast noch keinen Blutzuckerwert eingetragen. Ausgewogene Mahlzeiten mit Ballaststoffen und Eiweiß sind eine gute Basis.`,
      foodGuide: `Passend zu deiner ${dietLabel}-Ernährung${allergyNote ? ` (ohne ${allergyNote})` : ''} sind ${foodsText} ausgewogene Ideen für deine nächste Mahlzeit. Kombiniere Gemüse mit ausreichend Wasser.`,
      safetyUrgent: `Wichtiger Sicherheitshinweis: Dein aktueller Wert (${readingVal} mg/dL) ist sehr niedrig. Bitte befolge sofort deinen ärztlichen Behandlungsplan und suche bei Beschwerden umgehend medizinische Hilfe.`,
      safetyWarning: `Sicherheitshinweis: Dein aktueller Wert (${readingVal} mg/dL) ist ungewöhnlich. Bitte halte dich an deinen ärztlichen Plan.`,
      disclaimer: 'Nur allgemeine Ernährungshinweise, keine medizinische Beratung.',
    },
    ar: {
      summary: hasReading
        ? `أحدث قراءة مسجلة لديك هي ${readingVal} mg/dL (${slotLabel}). ومتوسط آخر ${recentCount} قراءات هو ${recentAvg} mg/dL — لا تكفي قراءة واحدة لاتخاذ قرار طبي، لذا ننظر للنمط العام مع وجبات متوازنة.`
        : `لم تسجل قراءة جلوكوز بعد. اختيار وجبات متوازنة غنية بالألياف والبروتين يعد بداية رائعة.`,
      foodGuide: `بناءً على تفضيلاتك الغذائية (${dietLabel})${allergyNote ? ` مع استبعاد ${allergyNote}` : ''}، تشمل الخيارات المتوازنة للوجبة القادمة: ${foodsText}. احرص على شرب الماء وتناول الخضروات.`,
      safetyUrgent: `تنبيه سلامة مهم: قراءتك الأخيرة (${readingVal} mg/dL) منخفضة جداً. يرجى اتباع خطة الرعاية الطبية فوراً وطلب الرعاية الطبية العاجلة إذا شعرت بدوار أو أعراض هبوط السكر.`,
      safetyWarning: `تنبيه سلامة: قراءتك الأخيرة (${readingVal} mg/dL) غير معتادة. يرجى اتباع خطة طبيبك والتواصل مع فريقك الطبي عند استمرارها.`,
      disclaimer: 'هذه معلومات غذائية عامة فقط وليست استشارة طبية أو تشخيصاً.',
    },
  };

  return map[langCode] || map.en;
}

export function buildRuleBasedMultilingualReply({
  question,
  preferredLanguage = 'auto',
  foods = [],
  readings = [],
  preferences = {},
  favoriteIds = new Set(),
  readingContext = null,
}) {
  const lang = detectLanguage(question, preferredLanguage);
  const glucoseContext = analyzeGlucoseContext(readings);
  const eligible = filterFoodsByPreferences(foods, preferences);
  const pool = eligible.length > 0 ? eligible : foods;

  const targetReading = readingContext?.glucose_value
    ? {
        glucose_value: Number(readingContext.glucose_value),
        time_slot: readingContext.time_slot || 'morning_fasting',
        time_slot_label: readingContext.time_slot_label || readingContext.time_slot || 'Logged sample',
      }
    : glucoseContext.latestReading;

  const suggestedFoods = pickRelevantFoods(
    question,
    pool,
    glucoseContext.suggestedCategory
  ).map((f) => ({
    ...f,
    calories: Number(f.calories),
    carbohydrates: Number(f.carbohydrates),
    protein: Number(f.protein),
    fat: Number(f.fat),
    fiber: Number(f.fiber),
    isFavorite: favoriteIds.has(f.id),
  }));

  const readingVal = targetReading ? Number(targetReading.glucose_value) : null;
  const safetyLevel =
    glucoseContext.safetyNotice?.level ||
    (readingVal !== null && readingVal < 54
      ? 'urgent'
      : readingVal !== null && (readingVal < 70 || readingVal >= 250)
      ? 'warning'
      : null);

  const templates = buildLocalizedTemplates(lang.code, {
    readingVal,
    slotLabel: targetReading?.time_slot_label || targetReading?.time_slot || 'Recent',
    recentCount: Math.max(1, glucoseContext.recentCount || (readingVal ? 1 : 0)),
    recentAvg: glucoseContext.recentAverage ?? readingVal ?? '—',
    foodNames: suggestedFoods.map((f) => f.name),
    safetyLevel,
    dietLabel: (preferences.diet_type || 'vegetarian').replace('_', '-'),
    allergiesList: preferences.allergies || [],
  });

  const parts = [];
  if (safetyLevel === 'urgent') parts.push(templates.safetyUrgent);
  else if (safetyLevel === 'warning') parts.push(templates.safetyWarning);
  parts.push(templates.summary);
  parts.push(templates.foodGuide);

  return {
    provider: 'rule-based',
    language: lang.code,
    languageName: lang.name,
    bcp47: lang.bcp47,
    answer: parts.join('\n\n'),
    disclaimer: templates.disclaimer,
    safetyNotice:
      safetyLevel === 'urgent'
        ? { level: 'urgent', message: templates.safetyUrgent }
        : safetyLevel === 'warning'
        ? { level: 'warning', message: templates.safetyWarning }
        : null,
    recommendedFoods: suggestedFoods,
    readingSnapshot: targetReading
      ? {
          glucose_value: Number(targetReading.glucose_value),
          time_slot_label: targetReading.time_slot_label || targetReading.time_slot,
          recentAverage: glucoseContext.recentAverage,
          recentCount: glucoseContext.recentCount,
        }
      : null,
  };
}
