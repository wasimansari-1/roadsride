import { INDIAN_STATES } from "./format";

const STATE_ALIASES = new Map([
  ["nct of delhi", "Delhi"],
  ["new delhi", "Delhi"],
  ["orissa", "Odisha"],
  ["pondicherry", "Puducherry"],
  ["uttaranchal", "Uttarakhand"],
  ["jammu & kashmir", "Jammu and Kashmir"],
  ["andaman & nicobar islands", "Andaman and Nicobar Islands"],
  ["andaman & nicobar", "Andaman and Nicobar Islands"],
  ["dadra and nagar haveli", "Dadra and Nagar Haveli and Daman and Diu"],
  ["dadra & nagar haveli", "Dadra and Nagar Haveli and Daman and Diu"],
  ["daman and diu", "Dadra and Nagar Haveli and Daman and Diu"],
  ["daman & diu", "Dadra and Nagar Haveli and Daman and Diu"],
  ["dadra and nagar haveli and daman and diu", "Dadra and Nagar Haveli and Daman and Diu"],
]);

const EXACT_STATES = new Map(INDIAN_STATES.map((s) => [s.toLowerCase(), s]));

export function normalizeIndianState(raw) {
  const clean = String(raw || "").trim().replace(/\s+/g, " ");
  if (!clean) return "";
  const lower = clean.toLowerCase();
  return EXACT_STATES.get(lower) || STATE_ALIASES.get(lower) || "";
}

// Instant offline 3-digit (special circles) and 2-digit prefix fallback for Indian PIN codes.
const PREFIX3 = [
  ["160", "Chandigarh"],
  ["194", "Ladakh"],
  ["246", "Uttarakhand"],
  ["247", "Uttarakhand"],
  ["248", "Uttarakhand"],
  ["249", "Uttarakhand"],
  ["262", "Uttarakhand"],
  ["263", "Uttarakhand"],
  ["403", "Goa"],
  ["605", "Puducherry"],
  ["682", "Lakshadweep"],
  ["737", "Sikkim"],
  ["744", "Andaman and Nicobar Islands"],
  ["790", "Arunachal Pradesh"],
  ["791", "Arunachal Pradesh"],
  ["792", "Arunachal Pradesh"],
  ["793", "Meghalaya"],
  ["794", "Meghalaya"],
  ["795", "Manipur"],
  ["796", "Mizoram"],
  ["797", "Nagaland"],
  ["798", "Nagaland"],
  ["799", "Tripura"],
];

const PREFIX2 = [
  ["11", "Delhi"],
  ["12", "Haryana"], ["13", "Haryana"],
  ["14", "Punjab"], ["15", "Punjab"], ["16", "Punjab"],
  ["17", "Himachal Pradesh"],
  ["18", "Jammu and Kashmir"], ["19", "Jammu and Kashmir"],
  ["20", "Uttar Pradesh"], ["21", "Uttar Pradesh"], ["22", "Uttar Pradesh"], ["23", "Uttar Pradesh"],
  ["24", "Uttar Pradesh"], ["25", "Uttar Pradesh"], ["26", "Uttar Pradesh"], ["27", "Uttar Pradesh"], ["28", "Uttar Pradesh"],
  ["30", "Rajasthan"], ["31", "Rajasthan"], ["32", "Rajasthan"], ["33", "Rajasthan"], ["34", "Rajasthan"],
  ["36", "Gujarat"], ["37", "Gujarat"], ["38", "Gujarat"], ["39", "Gujarat"],
  ["40", "Maharashtra"], ["41", "Maharashtra"], ["42", "Maharashtra"], ["43", "Maharashtra"], ["44", "Maharashtra"],
  ["45", "Madhya Pradesh"], ["46", "Madhya Pradesh"], ["47", "Madhya Pradesh"], ["48", "Madhya Pradesh"],
  ["49", "Chhattisgarh"],
  ["50", "Telangana"],
  ["51", "Andhra Pradesh"], ["52", "Andhra Pradesh"], ["53", "Andhra Pradesh"],
  ["56", "Karnataka"], ["57", "Karnataka"], ["58", "Karnataka"], ["59", "Karnataka"],
  ["60", "Tamil Nadu"], ["61", "Tamil Nadu"], ["62", "Tamil Nadu"], ["63", "Tamil Nadu"], ["64", "Tamil Nadu"],
  ["67", "Kerala"], ["68", "Kerala"], ["69", "Kerala"],
  ["70", "West Bengal"], ["71", "West Bengal"], ["72", "West Bengal"], ["73", "West Bengal"], ["74", "West Bengal"],
  ["75", "Odisha"], ["76", "Odisha"], ["77", "Odisha"],
  ["78", "Assam"],
  ["80", "Bihar"], ["81", "Bihar"], ["84", "Bihar"], ["85", "Bihar"],
  ["82", "Jharkhand"], ["83", "Jharkhand"],
];

export function stateFromPincodePrefix(pin) {
  const s = String(pin || "").replace(/\D/g, "");
  if (!/^[1-9]\d{2,}$/.test(s)) return "";
  const p3 = s.slice(0, 3);
  for (const [k, v] of PREFIX3) if (p3 === k) return v;
  const p2 = s.slice(0, 2);
  for (const [k, v] of PREFIX2) if (p2 === k) return v;
  return "";
}
