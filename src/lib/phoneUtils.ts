/**
 * Normalizes Egyptian mobile numbers across Arabic-Indic numerals, spaces, dashes,
 * and +20 / 0020 prefixes into canonical 11-digit format (e.g. "01033667940").
 */
export function normalizeEgyptianPhone(raw: string): string {
  if (!raw) return "";
  const arabicIndicMap: Record<string, string> = {
    "٠": "0",
    "١": "1",
    "٢": "2",
    "٣": "3",
    "٤": "4",
    "٥": "5",
    "٦": "6",
    "٧": "7",
    "٨": "8",
    "٩": "9",
    "۰": "0",
    "۱": "1",
    "۲": "2",
    "۳": "3",
    "۴": "4",
    "۵": "5",
    "۶": "6",
    "۷": "7",
    "۸": "8",
    "۹": "9",
  };

  let digits = "";
  for (const ch of raw.trim()) {
    if (arabicIndicMap[ch] !== undefined) {
      digits += arabicIndicMap[ch];
    } else if (ch >= "0" && ch <= "9") {
      digits += ch;
    }
  }

  if (digits.startsWith("0020") && digits.length === 14) {
    digits = "0" + digits.slice(4);
  } else if (digits.startsWith("20") && digits.length === 12) {
    digits = "0" + digits.slice(2);
  } else if (digits.length === 10 && digits.startsWith("1")) {
    digits = "0" + digits;
  }

  return digits;
}

const BLOCKED_DUMMY_PHONES = new Set([
  "01000000000",
  "01111111111",
  "01222222222",
  "01555555555",
  "01012345678",
  "01112345678",
  "01212345678",
  "01512345678",
  "01098765432",
  "01234567890",
]);

export function isValidEgyptianMobile(raw: string): boolean {
  const clean = normalizeEgyptianPhone(raw);
  if (!/^01[0125]\d{8}$/.test(clean)) return false;
  if (BLOCKED_DUMMY_PHONES.has(clean)) return false;
  // Reject 7+ identical consecutive digits (e.g. 01000000001, 01299999999)
  if (/(\d)\1{6,}/.test(clean)) return false;
  // Reject ascending/descending 8-digit subscriber tails (e.g. 12345678, 87654321)
  const tail = clean.slice(3);
  if ("0123456789".includes(tail) || "9876543210".includes(tail)) return false;
  return true;
}
