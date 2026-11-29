import fs from "node:fs";
import path from "node:path";

const MSG_DIR = path.resolve(process.cwd(), "messages");

// All Pass 5 added keys grouped by namespace
const NEW_KEYS_EN = {
  common: {
    guest: "Guest",
    guestSessionTitle: "Guest Session",
    guestSessionSub: "Live Open-Meteo telemetry without sign-up",
    createAccountSave: "Create free account & save",
    signIn: "Sign in",
    nextRefreshIn: "Next refresh in {countdown}",
  },
  nav: {
    contact: "Contact",
    engineering: "Engineering",
    apiDocs: "API Docs",
  },
  landing: {
    ctaGuestWorkspace: "Open Live Workspace (Guest)",
  },
  dashboard: {
    setupOlderAdults: "Older adults (60+)",
    boundaryMixingTitle: "Boundary Layer & Dispersion",
    inversionHigh: "Strong thermal cap trapping surface air",
    inversionModerate: "Moderate atmospheric vertical mixing",
    inversionLow: "Deep afternoon atmospheric dispersion",
    deltaYesterdayTitle: "24h Change vs Yesterday",
    deltaYesterdaySub: "Yesterday same window: {prev} ug/m3",
    nextBestWindowTitle: "Next Best Outdoor Window",
    todayWord: "Today",
    tomorrowWord: "Tomorrow",
    fireHotspotsTitle: "Satellite Fire Hotspots",
    connectFirmsTitle: "Connect NASA FIRMS hotspots",
  },
  radial: {
    window1h: "1h current",
    window24hBasis: "24h avg basis: {val} ug/m3",
    blhLabel: "Mixing ceiling {meters} m",
  },
  airQuality: {
    dataLineageTitle: "Data Lineage",
    dataLineageShort: "Lineage",
    lineageValue: "Value",
    lineageKind: "Classification",
    lineageProvider: "Provider",
    lineageStation: "Station / Grid",
    lineageObserved: "Observed",
    lineageFetched: "Fetched",
    lineageWindow: "Averaging Window",
    lineageMethod: "Method",
    stationsLabel: "stations",
    stationsEmptyTitle: "Modeled Grid Active (0 Connected Ground Stations)",
    stationsEmptyBody: "Connect DATA_GOV_IN_API_KEY (CPCB), OPENAQ_API_KEY, PURPLEAIR_API_KEY, or FIRMS_MAP_KEY to overlay physical hardware pins.",
    connectProviderLink: "Connect provider",
  },
  scenes: {
    liveBoundaryBadge: "Live Boundary Layer Telemetry",
    illustrativeModelBadge: "Illustrative Model (Manual Hour)",
    liveBoundaryActive: "Driven by real Open-Meteo planetary boundary layer height ({meters} m) for the selected coordinate.",
    liveNowPreset: "Live Now",
  },
  statusPage: {
    lastChecked: "Last probe check",
    probeErrorNote: "Could not reach backend health probe endpoint. Verify server status.",
    operational: "Operational",
    keyMissing: "API Key Missing",
    fallbackActive: "Deterministic Engine",
    configuredLabel: "Configured",
    latencyLabel: "Probe Latency",
    passiveProbe: "Awaiting key",
    lastFetch: "Last Success",
  },
  alerts: {
    thresholdsHeading: "Notification Thresholds & Delivery",
    aqiThresholdLabel: "AQI Alert Threshold (50 to 500)",
    pm25ThresholdLabel: "PM2.5 Alert Threshold (µg/m³)",
    cooldownLabel: "Alert Cooldown (minutes, 30 to 1440)",
    spikeToggle: "24h PM2.5 Spike Forecast",
    summaryToggle: "Daily Summary Digest",
    routineToggle: "Routine Reminders",
    filterToggle: "Filter Maintenance Reminders",
    emailToggle: "Email Digest Notifications",
    browserPush: "Browser Push Notifications",
    enablePush: "Enable Push",
  },
  commute: {
    originLabel: "Origin",
    destinationLabel: "Destination",
    distanceLabel: "Distance (km)",
    baselineLabel: "Baseline vehicle",
    modeEv: "Electric Vehicle (EV)",
  },
  community: {
    logAnotherAction: "Log Another Action (+1)",
    joinAndLog: "Join & Log Action",
    reportAria: "Report challenge item",
    chartHeading: "Logged Community Actions vs Targets",
  },
  impact: {
    trendHeading: "Daily CO₂e & Exposure Trend",
    emptyTrendTitle: "No logged trips or exposure actions yet",
    emptyTrendDesc: "Compare a commute route or complete a daily routine recommendation to build your verified impact ledger.",
    recordsHeading: "Verified Action Ledger",
    emptyRecordsTitle: "Ledger Ready",
    emptyRecordsDesc: "Your saved low-emission trips and completed indoor actions appear here with transparent calculation methods.",
  },
  assistant: {
    safePrompt3: "When is the cleanest 2-hour window today for outdoor walking?",
    safePrompt4: "How fast should I run a bedroom True HEPA purifier at the current PM2.5?",
    noThreadsTitle: "No Saved Conversations Yet",
    noThreadsDesc: "Ask a question about today's forecast, HEPA room sizing, or commute risk to start your first grounded thread.",
    contextRailHeading: "Live Atmospheric Context",
    sensHighShort: "High respiratory sensitivity",
    sensElevatedShort: "Elevated sensitivity",
    sensStandardShort: "Standard baseline",
    hepaPresent: "True HEPA available",
    noHepa: "No dedicated HEPA yet",
    capabilitiesTitle: "What ClearAir Assistant Can & Cannot Do",
    canDoItem: "Can explain live AQI, 24h windows, HEPA ACH math, and transport emission ratios using cited sources.",
    cannotDoItem: "Cannot prescribe medications, change inhaler doses, or claim stock footage/models are ground measurements.",
  },
  exposure: {
    windowStrip24h: "24-Hour Exposure Risk Strip (Green <= 30, Amber <= 60, Orange <= 120, Red > 120 µg/m³)",
  },
  learn: {
    modulesProgress: "Module Progress ({done}/{total})",
    statusComplete: "Complete",
    statusNotStarted: "Not started",
    markComplete: "Mark complete",
    sourcesHeading: "Cited Scientific Reference Library",
  },
  indoor: {
    roomLabel: "Room",
    optFree: "Free ($0 Actions Only)",
    optAffordable: "Standard Budget",
    optMedium: "Moderate Investment",
    optPremium: "Full Purification Setup",
    ventWindows: "Natural Windows",
    ventExhaust: "Exhaust Fan",
    ventHvac: "Mechanical HVAC",
    ventAc: "Split AC Unit",
    fuelLpg: "LPG Gas",
    fuelPng: "Piped Gas (PNG)",
    fuelInduction: "Electric Induction",
    fuelBiomass: "Solid Biomass",
    fuelNone: "None",
  },
  settings: {
    budgetFree: "Free ($0)",
    budgetAffordable: "Standard Budget",
    budgetMedium: "Moderate Cost",
    budgetPremium: "Investment Tier",
    schedStandard: "Standard Weekday",
    schedEarly: "Early Morning Commute",
    schedWfh: "Work From Home",
    schedShift: "Shift Work",
    schedFlex: "Flexible Weekend",
    schoolNone: "None set",
    schoolMorning: "Morning Drop-off (07:30-09:00)",
    schoolFull: "Full School Day",
    schoolAfternoon: "Afternoon Pickup",
  },
  tour: {
    triggerBtn: "60s Guide",
    dialogTitle: "ClearAir AI 60-Second Architecture Tour",
    stepCounter: "Step {current} of {total}",
    step1Title: "Live Provenance & Data Lineage",
    step1Body: "Open any pollutant or AQI card to inspect observed timestamps, provider attribution, 24h vs 1h averaging windows, and setup instructions for ground stations.",
    step2Title: "Deterministic CPCB & US EPA Engine",
    step2Body: "Official 24-hour completeness validation, US EPA 2024 PM2.5 breakpoints, HEPA ACH sizing, and DEFRA 2024 carbon math compute deterministically before any narrative.",
    step3Title: "Grounded Clean-Air Assistant",
    step3Body: "Responses stream strictly grounded in your city's latest readings and WHO/CPCB/EPA citations while rejecting unverified clinical or medication claims.",
    step4Title: "Private Guest or Persistent Account",
    step4Body: "Explore everything live in Guest Mode right away, or create a free account anytime to sync alerts, indoor room logs, and routines.",
    skip: "Skip",
    back: "Back",
    next: "Next",
    finish: "Done",
  },
};

// Fix the safe non-adversarial English prompt in landing.demo3Prompt + preserve other regional catalogs cleanly
const HINDI_OVERRIDES = {
  "common.guest": "अतिथि",
  "common.guestSessionTitle": "अतिथि सत्र",
  "common.guestSessionSub": "साइन-अप के बिना लाइव Open-Meteo डेटा",
  "common.createAccountSave": "मुफ़्त खाता बनाएं और सहेजें",
  "common.signIn": "साइन इन करें",
  "common.nextRefreshIn": "अगला अपडेट {countdown} में",
  "nav.contact": "संपर्क",
  "nav.engineering": "इंजीनियरिंग",
  "nav.apiDocs": "API दस्तावेज़",
  "landing.ctaGuestWorkspace": "लाइव वर्कस्पेस खोलें (अतिथि)",
  "dashboard.todayWord": "आज",
  "dashboard.tomorrowWord": "कल",
  "airQuality.dataLineageShort": "डेटा स्रोत",
  "airQuality.dataLineageTitle": "डेटा वंशावली",
  "learn.statusComplete": "पूर्ण",
  "learn.statusNotStarted": "शुरू नहीं",
  "community.joinAndLog": "जुड़ें और कार्य दर्ज करें",
};

const URDU_OVERRIDES = {
  "common.guest": "مہمان",
  "common.guestSessionTitle": "مہمان سیشن",
  "common.guestSessionSub": "سائن اپ کے بغیر لائیو Open-Meteo ڈیٹا",
  "common.createAccountSave": "مفت اکاؤنٹ بنائیں اور محفوظ کریں",
  "common.signIn": "سائن ان کریں",
  "common.nextRefreshIn": "اگلا ریفریش {countdown} میں",
  "nav.contact": "رابطہ",
  "nav.engineering": "انجینئرنگ",
  "nav.apiDocs": "API دستاویزات",
  "landing.ctaGuestWorkspace": "لائیو ورک اسپیس کھولیں (مہمان)",
  "dashboard.todayWord": "آج",
  "dashboard.tomorrowWord": "کل",
  "airQuality.dataLineageShort": "ماخذ",
  "airQuality.dataLineageTitle": "ڈیٹا کی اصل",
  "learn.statusComplete": "مکمل",
  "learn.statusNotStarted": "شروع نہیں ہوا",
  "community.joinAndLog": "شامل ہوں اور عمل درج کریں",
};

const NON_EN_LOCALES = ["hi", "gu", "mr", "bn", "ta", "te", "kn", "ml", "pa", "ur"];

function setNested(target, ns, k, val) {
  if (!target[ns]) target[ns] = {};
  target[ns][k] = val;
}

function pseudoExpand(str) {
  // Preserve {var} placeholders strictly while adding subtle pseudo-accent markers
  return str.replace(/(\{[a-zA-Z0-9_]+\})|([a-zA-Z]+)/g, (m, ph, word) => {
    if (ph) return ph;
    return word + "~";
  });
}

const enPath = path.join(MSG_DIR, "en.json");
const enData = JSON.parse(fs.readFileSync(enPath, "utf8"));
// Remove adversarial test prompt from en.json landing suggestions
if (enData.landing) {
  enData.landing.demo3Prompt = "How should I size a True HEPA purifier for a 220 sq ft bedroom?";
}
for (const [ns, entries] of Object.entries(NEW_KEYS_EN)) {
  for (const [k, v] of Object.entries(entries)) {
    setNested(enData, ns, k, v.replace("ug/m3", "µg/m³"));
  }
}
fs.writeFileSync(enPath, `${JSON.stringify(enData, null, 2)}\n`);

for (const code of NON_EN_LOCALES) {
  const filePath = path.join(MSG_DIR, `${code}.json`);
  const data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (data.landing && code === "hi") {
    data.landing.demo3Prompt = "220 वर्ग फुट के बेडरूम के लिए True HEPA एयर प्यूरीफायर का आकार कैसे तय करें?";
  } else if (data.landing && code === "ur") {
    data.landing.demo3Prompt = "220 مربع فٹ بیڈروم کے لیے True HEPA پیوریفائر کا سائز کیسے طے کریں؟";
  } else if (data.landing) {
    data.landing.demo3Prompt = enData.landing.demo3Prompt;
  }

  const overrides = code === "hi" ? HINDI_OVERRIDES : code === "ur" ? URDU_OVERRIDES : {};
  for (const [ns, entries] of Object.entries(NEW_KEYS_EN)) {
    for (const [k, v] of Object.entries(entries)) {
      const fullKey = `${ns}.${k}`;
      const existingVal = data[ns]?.[k];
      const cleanEn = v.replace("ug/m3", "µg/m³");
      const val = overrides[fullKey] || existingVal || cleanEn;
      setNested(data, ns, k, val);
    }
  }
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
}

// Update xx pseudo-locale strictly from en.json
const xxPath = path.join(MSG_DIR, "xx.json");
const xxData = {};
for (const [ns, entries] of Object.entries(enData)) {
  xxData[ns] = {};
  for (const [k, v] of Object.entries(entries)) {
    xxData[ns][k] = `[${pseudoExpand(String(v))}]`;
  }
}
fs.writeFileSync(xxPath, `${JSON.stringify(xxData, null, 2)}\n`);

console.log("Extended all 12 message catalogs cleanly.");
