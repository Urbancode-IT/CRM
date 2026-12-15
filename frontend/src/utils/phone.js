/** Country phone rules — national number length (without country dial code). */
export const PHONE_COUNTRIES = [
  { id: 'IN', name: 'India', dial: '91', lengths: [10], aliases: ['india', 'in', 'bharat'] },
  { id: 'AE', name: 'United Arab Emirates', dial: '971', lengths: [9], aliases: ['uae', 'united arab emirates', 'ae', 'dubai'] },
  { id: 'SA', name: 'Saudi Arabia', dial: '966', lengths: [9], aliases: ['saudi', 'saudi arabia', 'sa', 'ksa'] },
  { id: 'QA', name: 'Qatar', dial: '974', lengths: [8], aliases: ['qatar', 'qa'] },
  { id: 'KW', name: 'Kuwait', dial: '965', lengths: [8], aliases: ['kuwait', 'kw'] },
  { id: 'OM', name: 'Oman', dial: '968', lengths: [8], aliases: ['oman', 'om'] },
  { id: 'BH', name: 'Bahrain', dial: '973', lengths: [8], aliases: ['bahrain', 'bh'] },
  { id: 'US', name: 'United States', dial: '1', lengths: [10], aliases: ['usa', 'united states', 'us', 'america'] },
  { id: 'CA', name: 'Canada', dial: '1', lengths: [10], aliases: ['canada', 'ca'] },
  { id: 'GB', name: 'United Kingdom', dial: '44', lengths: [10, 11], aliases: ['uk', 'united kingdom', 'gb', 'britain'] },
  { id: 'SG', name: 'Singapore', dial: '65', lengths: [8], aliases: ['singapore', 'sg'] },
  { id: 'MY', name: 'Malaysia', dial: '60', lengths: [9, 10], aliases: ['malaysia', 'my'] },
  { id: 'AU', name: 'Australia', dial: '61', lengths: [9], aliases: ['australia', 'au'] },
  { id: 'LK', name: 'Sri Lanka', dial: '94', lengths: [9], aliases: ['sri lanka', 'lk', 'srilanka'] },
  { id: 'BD', name: 'Bangladesh', dial: '880', lengths: [10], aliases: ['bangladesh', 'bd'] },
  { id: 'NP', name: 'Nepal', dial: '977', lengths: [10], aliases: ['nepal', 'np'] },
  { id: 'PK', name: 'Pakistan', dial: '92', lengths: [10], aliases: ['pakistan', 'pk'] },
  { id: 'DE', name: 'Germany', dial: '49', lengths: [10, 11], aliases: ['germany', 'de'] },
  { id: 'OTHER', name: 'Other', dial: '', lengths: [7, 8, 9, 10, 11, 12, 13, 14, 15], aliases: ['other'] },
];

const DIAL_SORTED = [...PHONE_COUNTRIES]
  .filter((c) => c.dial)
  .sort((a, b) => b.dial.length - a.dial.length);

export function getPhoneCountry(idOrName) {
  const key = String(idOrName || '')
    .trim()
    .toLowerCase();
  if (!key) return PHONE_COUNTRIES[0];
  return (
    PHONE_COUNTRIES.find((c) => c.id.toLowerCase() === key || c.aliases.includes(key) || c.name.toLowerCase() === key) ||
    PHONE_COUNTRIES[0]
  );
}

export function phoneMaxLength(country) {
  const c = typeof country === 'string' ? getPhoneCountry(country) : country || PHONE_COUNTRIES[0];
  return Math.max(...(c.lengths || [15]));
}

export function phoneMinLength(country) {
  const c = typeof country === 'string' ? getPhoneCountry(country) : country || PHONE_COUNTRIES[0];
  return Math.min(...(c.lengths || [7]));
}

export function digitsOnly(value) {
  return String(value || '').replace(/\D/g, '');
}

export function sanitizeNationalNumber(value, country) {
  const c = typeof country === 'string' ? getPhoneCountry(country) : country || PHONE_COUNTRIES[0];
  return digitsOnly(value).slice(0, phoneMaxLength(c));
}

/** Store as dial + national digits (WhatsApp-friendly), e.g. 91XXXXXXXXXX */
export function toStoredPhone(countryId, national) {
  const c = getPhoneCountry(countryId);
  const nationalDigits = digitsOnly(national);
  if (!nationalDigits) return '';
  if (!c.dial) return nationalDigits;
  if (nationalDigits.startsWith(c.dial) && nationalDigits.length > phoneMaxLength(c)) {
    return nationalDigits;
  }
  return `${c.dial}${nationalDigits}`;
}

export function isValidNationalNumber(national, countryId) {
  const c = getPhoneCountry(countryId);
  const digits = digitsOnly(national);
  if (!digits) return true; // empty allowed (optional fields)
  return c.lengths.includes(digits.length);
}

/**
 * Split a stored phone into { countryId, national }.
 * Tries dial-code match, else uses defaultCountry.
 */
export function parseStoredPhone(stored, defaultCountry = 'India') {
  const digits = digitsOnly(stored);
  const fallback = getPhoneCountry(defaultCountry);

  if (!digits) {
    return { countryId: fallback.id, national: '', dial: fallback.dial };
  }

  for (const c of DIAL_SORTED) {
    if (!digits.startsWith(c.dial)) continue;
    const national = digits.slice(c.dial.length);
    if (c.lengths.includes(national.length)) {
      return { countryId: c.id, national, dial: c.dial };
    }
  }

  // Exact national length for default country (no dial stored yet)
  if (fallback.lengths.includes(digits.length)) {
    return { countryId: fallback.id, national: digits, dial: fallback.dial };
  }

  // Leading 0 national style — strip one zero and retry default
  if (digits.startsWith('0') && fallback.lengths.includes(digits.length - 1)) {
    return { countryId: fallback.id, national: digits.slice(1), dial: fallback.dial };
  }

  return {
    countryId: 'OTHER',
    national: digits.slice(0, 15),
    dial: '',
  };
}

export function phoneHint(countryId) {
  const c = getPhoneCountry(countryId);
  if (c.id === 'OTHER') return '7–15 digits';
  if (c.lengths.length === 1) return `${c.lengths[0]} digits`;
  return `${Math.min(...c.lengths)}–${Math.max(...c.lengths)} digits`;
}
