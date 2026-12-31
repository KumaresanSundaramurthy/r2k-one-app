/**
 * Shared form validation rules — mirrors CI3 `js/common/default.js` exactly.
 * Every optional validator returns `{ isValid: true, message: '' }` when empty.
 */

export type ValidationResult = { isValid: boolean; message: string };

const OK: ValidationResult = { isValid: true, message: '' };

const COUNTRY_MOBILE_RULES: Record<string, { regex: RegExp; message: string }> = {
  '91': {
    regex: /^[6-9]\d{9}$/,
    message: 'Invalid Indian mobile number. Must be 10 digits starting with 6–9.',
  },
  '1': {
    regex: /^\d{10}$/,
    message: 'Invalid US/Canada mobile number. Must be 10 digits.',
  },
  '44': {
    regex: /^\d{10,11}$/,
    message: 'Invalid UK mobile number. Must be 10–11 digits.',
  },
  '61': {
    regex: /^\d{9}$/,
    message: 'Invalid Australian mobile number. Must be 9 digits.',
  },
  '971': {
    regex: /^\d{9}$/,
    message: 'Invalid UAE mobile number. Must be 9 digits.',
  },
};

export function validateMobileNumber(mobileValue: string, countryCode = '+91'): ValidationResult {
  const raw = mobileValue.trim();
  if (!raw) return OK;
  const cleanDigits = raw.replace(/\D/g, '').replace(/^0+/, '');
  const code = String(countryCode).replace(/\D/g, '') || '91';
  const rule = COUNTRY_MOBILE_RULES[code] ?? {
    regex: /^\d{5,15}$/,
    message: 'Invalid mobile number for selected country. Must be 5–15 digits.',
  };
  return rule.regex.test(cleanDigits) ? OK : { isValid: false, message: rule.message };
}

export function validateEmail(emailValue: string): ValidationResult {
  const raw = emailValue.trim();
  if (!raw) return OK;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  return emailRegex.test(raw)
    ? OK
    : { isValid: false, message: 'Enter a valid email address (e.g. name@company.com).' };
}

export function validateDateOfBirth(ymdValue: string): ValidationResult {
  const raw = ymdValue.trim();
  if (!raw) return OK;
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return { isValid: false, message: 'Date of Birth must be in YYYY-MM-DD format.' };
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(y, mo - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) {
    return { isValid: false, message: 'Please select a valid Date of Birth.' };
  }
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (dt > today) return { isValid: false, message: 'Date of Birth cannot be in the future.' };
  if (y < 1900) return { isValid: false, message: 'Please enter a valid birth year (1900 or later).' };
  return OK;
}

export function validatePAN(panValue: string): ValidationResult {
  const raw = panValue.trim().toUpperCase();
  if (!raw) return OK;
  const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
  return panRegex.test(raw)
    ? OK
    : { isValid: false, message: 'Invalid PAN number. Format must be ABCDE1234F.' };
}

export function validateGSTIN(gstinValue: string): ValidationResult {
  const raw = gstinValue.trim().toUpperCase();
  if (!raw) return OK;
  if (raw.length !== 15) {
    return { isValid: false, message: 'GSTIN must be exactly 15 characters long.' };
  }
  const gstinRegex = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
  if (!gstinRegex.test(raw)) {
    return { isValid: false, message: 'Invalid GSTIN format. Example: 33AAAAA0000A1Z5.' };
  }
  const stateCode = parseInt(raw.slice(0, 2), 10);
  if (stateCode < 1 || stateCode > 37) {
    return { isValid: false, message: 'Invalid GSTIN state code (must be 01–37).' };
  }
  const panCheck = validatePAN(raw.slice(2, 12));
  if (!panCheck.isValid) {
    return { isValid: false, message: `Invalid PAN inside GSTIN. ${panCheck.message}` };
  }
  return OK;
}
