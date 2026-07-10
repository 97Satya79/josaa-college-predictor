/**
 * Fee calculation utility for JoSAA/JEE Main Predictor.
 * Calculates tuition fees per semester based on institute type, category, PwD status, and family income.
 */

// Specific GFTI tuition fees per semester (derived from annual/semester-wise table)
const GFTI_FEES = [
  { keywords: ["assam", "university", "silchar"], fee: 55025 },
  { keywords: ["birla", "institute", "technology", "mesra"], fee: 115000 },
  { keywords: ["gurukula", "kangri", "vishwavidyalaya", "haridwar"], fee: 53825 },
  { keywords: ["carpet", "technology", "bhadohi"], fee: 31388 },
  { keywords: ["infrastructure", "technology", "research", "management", "ahmedabad"], fee: 50000 },
  { keywords: ["ghasidas", "vishwavidyalaya"], fee: 11440 },
  { keywords: ["electronics", "information", "technology", "aurangabad"], fee: 38050 },
  { keywords: ["foundry", "forge", "technology", "ranchi"], fee: 33850 },
  { keywords: ["niamt"], fee: 33850 }, // NIAMT is the new name for NIFFT Ranchi
  { keywords: ["longowal", "institute"], fee: 41000 },
  { keywords: ["planning", "architecture", "bhopal"], fee: 26450 }
];

export function calculateSemesterFee(institute, instituteType, category, pwd, familyIncome) {
  const instLower = institute.toLowerCase();
  let baseTuition = 35000; // Default GFTI per-semester tuition fee

  // 1. Determine base tuition fee based on type or specific GFTI overrides
  if (instituteType === "IIT") {
    baseTuition = 100000;
  } else if (instituteType === "NIT") {
    baseTuition = 62500;
  } else if (instituteType === "IIIT") {
    baseTuition = 90000;
  } else if (instituteType === "GFTI") {
    // Check if we have a specific mapping for this GFTI
    const match = GFTI_FEES.find((item) =>
      item.keywords.every((kw) => instLower.includes(kw))
    );
    if (match) {
      baseTuition = match.fee;
    } else {
      baseTuition = 35000; // Default GFTI tuition fee per semester
    }
  }

  // 2. Apply waiver logic (standard waivers apply only to IITs and NITs)
  let waiverPercent = 0;
  let waiverReason = "";

  if (instituteType === "IIT" || instituteType === "NIT") {
    const isScSt = category === "SC" || category === "ST";
    const isPwd = pwd === "Yes" || pwd === true || String(pwd).toLowerCase().includes("pwd");

    if (isScSt) {
      waiverPercent = 100;
      waiverReason = "SC/ST tuition waiver";
    } else if (isPwd) {
      waiverPercent = 100;
      waiverReason = "PwD tuition waiver";
    } else if (familyIncome === "below_1l") {
      waiverPercent = 100;
      waiverReason = "Income below ₹1L waiver";
    } else if (familyIncome === "1l_5l") {
      waiverPercent = (2 / 3) * 100; // 2/3rd waiver
      waiverReason = "Income ₹1L-₹5L waiver (2/3rd)";
    }
  }

  const waivedAmount = Math.round(baseTuition * (waiverPercent / 100));
  const netTuition = baseTuition - waivedAmount;

  return {
    originalTuitionFee: baseTuition,
    tuitionFee: netTuition,
    waiverApplied: waiverPercent > 0,
    waiverPercent,
    waiverReason
  };
}
