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

export function isValidEgyptianMobile(raw: string): boolean {
  const clean = normalizeEgyptianPhone(raw);
  return /^01[0125]\d{8}$/.test(clean);
}
