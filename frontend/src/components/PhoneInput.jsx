import { useEffect, useMemo, useState } from 'react';
import {
  PHONE_COUNTRIES,
  digitsOnly,
  getPhoneCountry,
  parseStoredPhone,
  phoneHint,
  phoneMaxLength,
  sanitizeNationalNumber,
  toStoredPhone,
  isValidNationalNumber,
} from '../utils/phone';

/**
 * Country-aware phone field.
 * `value` / `onChange` use stored form: dial+national digits (e.g. 91XXXXXXXXXX).
 */
export default function PhoneInput({
  label,
  value = '',
  onChange,
  defaultCountry = 'India',
  required = false,
  className = '',
  inputClassName = 'w-full rounded-md border border-brand-200 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none',
  disabled = false,
}) {
  const fallback = useMemo(() => parseStoredPhone(value, defaultCountry), [defaultCountry]);
  const [countryId, setCountryId] = useState(fallback.countryId);
  const [national, setNational] = useState(fallback.national);

  // Sync when parent value changes from outside (e.g. open edit), not while typing the same value back
  useEffect(() => {
    const currentStored = toStoredPhone(countryId, national);
    if (digitsOnly(value) === digitsOnly(currentStored)) return;
    const parsed = parseStoredPhone(value, defaultCountry);
    setCountryId(parsed.countryId);
    setNational(parsed.national);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-parse when external value changes
  }, [value, defaultCountry]);

  const country = getPhoneCountry(countryId);
  const maxLen = phoneMaxLength(country);
  const valid = isValidNationalNumber(national, countryId);
  const showError = national.length > 0 && !valid;

  function emit(nextCountryId, nextNational) {
    onChange?.(toStoredPhone(nextCountryId, nextNational));
  }

  function handleCountry(nextId) {
    const nextNational = sanitizeNationalNumber(national, nextId);
    setCountryId(nextId);
    setNational(nextNational);
    emit(nextId, nextNational);
  }

  function handleNational(raw) {
    const next = sanitizeNationalNumber(raw, countryId);
    setNational(next);
    emit(countryId, next);
  }

  return (
    <div className={className}>
      {label ? (
        <label className="mb-1 block text-xs font-medium text-slate-600">
          {label}
          {required ? ' *' : ''}
        </label>
      ) : null}
      <div className="flex gap-2">
        <select
          value={countryId}
          disabled={disabled}
          onChange={(e) => handleCountry(e.target.value)}
          className="w-[9.5rem] shrink-0 rounded-md border border-brand-200 bg-white px-2 py-2 text-sm focus:border-brand-500 focus:outline-none"
          aria-label="Country code"
          title={country.name}
        >
          {PHONE_COUNTRIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.dial ? `+${c.dial}` : 'Intl'} {c.name}
            </option>
          ))}
        </select>
        <input
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          required={required}
          disabled={disabled}
          maxLength={maxLen}
          value={national}
          onChange={(e) => handleNational(e.target.value)}
          placeholder={phoneHint(countryId)}
          className={`${inputClassName} ${showError ? 'border-rose-300 focus:border-rose-500' : ''}`}
        />
      </div>
      <p className={`mt-1 text-[11px] ${showError ? 'text-rose-600' : 'text-slate-400'}`}>
        {country.dial ? `+${country.dial} · ` : ''}
        {country.name} · {phoneHint(countryId)}
        {showError ? ' — enter a valid length for this country' : ''}
      </p>
    </div>
  );
}
