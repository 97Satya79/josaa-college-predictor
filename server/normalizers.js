export const CATEGORIES = ["OPEN", "OBC-NCL", "EWS", "SC", "ST"];
export const INSTITUTE_TYPES = ["IIT", "NIT", "IIIT", "GFTI"];
export const GENDERS = ["Neutral", "Female"];
export const STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal"
];

const STATE_ALIASES = [
  ["Andhra Pradesh", ["andhra pradesh", "tirupati", "sri city", "chittoor", "tadepalligudem"]],
  ["Arunachal Pradesh", ["arunachal pradesh", "itanagar"]],
  ["Assam", ["assam", "guwahati", "silchar"]],
  ["Bihar", ["bihar", "patna", "bhagalpur", "gaya"]],
  ["Chandigarh", ["chandigarh"]],
  ["Chhattisgarh", ["chhattisgarh", "raipur", "bhilai", "bilaspur"]],
  ["Delhi", ["delhi", "new delhi"]],
  ["Goa", ["goa"]],
  ["Gujarat", ["gujarat", "gujrat", "gandhinagar", "surat", "vadodara", "ahmedabad"]],
  ["Haryana", ["haryana", "sonepat", "sonipat", "kurukshetra"]],
  ["Himachal Pradesh", ["himachal pradesh", "hamirpur", "mandi", "una"]],
  ["Jammu and Kashmir", ["jammu and kashmir", "jammu", "srinagar"]],
  ["Jharkhand", ["jharkhand", "jamshedpur", "dhanbad", "ranchi", "mesra"]],
  ["Karnataka", ["karnataka", "surathkal", "mangalore", "mangaluru", "dharwad"]],
  ["Kerala", ["kerala", "calicut", "kozhikode", "palakkad", "kottayam"]],
  ["Madhya Pradesh", ["madhya pradesh", "bhopal", "indore", "gwalior", "jabalpur"]],
  ["Maharashtra", ["maharashtra", "mumbai", "bombay", "nagpur", "pune"]],
  ["Manipur", ["manipur"]],
  ["Meghalaya", ["meghalaya", "shillong"]],
  ["Mizoram", ["mizoram"]],
  ["Nagaland", ["nagaland"]],
  ["Odisha", ["odisha", "orissa", "bhubaneswar", "rourkela", "berhampur"]],
  ["Puducherry", ["puducherry", "pondicherry", "karaikal"]],
  ["Punjab", ["punjab", "jalandhar", "ropar", "rupnagar"]],
  ["Rajasthan", ["rajasthan", "jaipur", "jodhpur", "kota"]],
  ["Sikkim", ["sikkim"]],
  ["Tamil Nadu", ["tamil nadu", "madras", "chennai", "tiruchirappalli", "trichy", "srirangam", "kancheepuram", "kanchipuram"]],
  ["Telangana", ["telangana", "hyderabad", "warangal"]],
  ["Tripura", ["tripura", "agartala"]],
  ["Uttar Pradesh", ["uttar pradesh", "allahabad", "prayagraj", "varanasi", "lucknow", "kanpur"]],
  ["Uttarakhand", ["uttarakhand", "roorkee"]],
  ["West Bengal", ["west bengal", "kharagpur", "durgapur", "kalyani", "shibpur", "kolkata"]]
];

export function detectInstituteType(institute = "") {
  const name = institute.toLowerCase().replace(/\s+/g, " ");
  if (name.includes("indian institute of technology")) return "IIT";
  if (name.includes("national institute of technology")) return "NIT";
  if (name.includes("indian institute of information technology")) return "IIIT";
  return "GFTI";
}

export function detectState(institute = "") {
  const name = ` ${institute.toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
  for (const [state, aliases] of STATE_ALIASES) {
    if (aliases.some((alias) => name.includes(` ${alias.toLowerCase().replace(/[^a-z0-9]+/g, " ")} `))) return state;
  }
  return "Unknown";
}

export function normalizeGender(gender = "") {
  return String(gender).toLowerCase().includes("female") ? "Female" : "Neutral";
}

export function normalizeSeatType(value = "") {
  const raw = String(value).trim().replace(/\s+/g, " ");
  const pwd = /\bPWD\b|\(PWD\)/i.test(raw);
  const category = raw
    .replace(/\(.*?\)/g, "")
    .replace(/-?pwd/gi, "")
    .trim()
    .toUpperCase();
  if (!CATEGORIES.includes(category)) return raw;
  return pwd ? `${category}-PwD` : category;
}

export function seatTypeFromInput(category, pwd) {
  if (!CATEGORIES.includes(category)) return null;
  return pwd === "Yes" ? `${category}-PwD` : category;
}

export function quotaForRow(instituteType, homeState, instituteState) {
  if (instituteType !== "NIT") return "AI";
  if (!homeState || !instituteState || instituteState === "Unknown") return null;
  return homeState === instituteState ? "HS" : "OS";
}

export function eligibilityBand(rank, closingRank) {
  if (rank <= closingRank) return "Likely";
  if (rank <= Math.round(closingRank * 1.1)) return "Borderline";
  return "Stretch";
}
