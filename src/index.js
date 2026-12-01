/**
 * eu-vies-status-cli
 * Zero-dependency library to monitor EU VIES availability (28 EU/XI nodes)
 * and validate EU VAT numbers against the European Commission VIES REST API.
 */

export const VIES_STATUS_URL =
  'https://ec.europa.eu/taxation_customs/vies/rest-api/check-status';

export const VIES_CHECK_VAT_URL =
  'https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number';

export const DEFAULT_TIMEOUT_MS = 5000;

/**
 * Error codes returned by the EC VIES REST API that indicate a transient
 * VIES or Member State node outage / concurrency limit rather than an invalid VAT.
 */
export const VIES_UNAVAILABLE_ERRORS = new Set([
  'MS_UNAVAILABLE',
  'MS_MAX_CONCURRENT_REQ',
  'MS_MAX_CONCURRENT_REQ_TIME',
  'GLOBAL_MAX_CONCURRENT_REQ',
  'GLOBAL_MAX_CONCURRENT_REQ_TIME',
  'SERVICE_UNAVAILABLE',
  'SERVER_BUSY',
  'TIMEOUT',
]);

/**
 * Official EU VIES VAT format definitions for all 27 EU Member States + XI (Northern Ireland).
 * Note: Greece uses ISO code `GR` in many systems, which VIES requires as `EL`.
 */
export const EU_VAT_FORMATS = Object.freeze({
  AT: Object.freeze({
    name: 'Austria',
    pattern: /^U\d{8}$/,
    format: 'U + 8 digits',
    example: 'ATU12345678',
  }),
  BE: Object.freeze({
    name: 'Belgium',
    pattern: /^[01]\d{9}$/,
    format: '10 digits (starts with 0 or 1)',
    example: 'BE0123456789',
  }),
  BG: Object.freeze({
    name: 'Bulgaria',
    pattern: /^\d{9,10}$/,
    format: '9 or 10 digits',
    example: 'BG123456789',
  }),
  CY: Object.freeze({
    name: 'Cyprus',
    pattern: /^\d{8}[A-Z]$/,
    format: '8 digits + 1 letter',
    example: 'CY12345678L',
  }),
  CZ: Object.freeze({
    name: 'Czechia',
    pattern: /^\d{8,10}$/,
    format: '8, 9, or 10 digits',
    example: 'CZ12345678',
  }),
  DE: Object.freeze({
    name: 'Germany',
    pattern: /^\d{9}$/,
    format: '9 digits',
    example: 'DE123456789',
  }),
  DK: Object.freeze({
    name: 'Denmark',
    pattern: /^\d{8}$/,
    format: '8 digits',
    example: 'DK12345678',
  }),
  EE: Object.freeze({
    name: 'Estonia',
    pattern: /^\d{9}$/,
    format: '9 digits',
    example: 'EE123456789',
  }),
  EL: Object.freeze({
    name: 'Greece',
    pattern: /^\d{9}$/,
    format: '9 digits (GR normalized to EL)',
    example: 'EL123456789',
  }),
  ES: Object.freeze({
    name: 'Spain',
    pattern: /^([A-Z]\d{7}[A-Z0-9]|\d{8}[A-Z])$/,
    format: '9 chars (letter + 7 digits + char, or 8 digits + letter)',
    example: 'ESA12345674',
  }),
  FI: Object.freeze({
    name: 'Finland',
    pattern: /^\d{8}$/,
    format: '8 digits',
    example: 'FI12345678',
  }),
  FR: Object.freeze({
    name: 'France',
    pattern: /^[0-9A-HJ-NP-Z]{2}\d{9}$/,
    format: '2 alphanumeric chars (excl. I/O) + 9 digits',
    example: 'FR12345678901',
  }),
  HR: Object.freeze({
    name: 'Croatia',
    pattern: /^\d{11}$/,
    format: '11 digits',
    example: 'HR12345678901',
  }),
  HU: Object.freeze({
    name: 'Hungary',
    pattern: /^\d{8}$/,
    format: '8 digits',
    example: 'HU12345678',
  }),
  IE: Object.freeze({
    name: 'Ireland',
    pattern: /^(\d{7}[A-W][A-IW]?|\d[A-Z+*]\d{5}[A-W])$/,
    format: '7 digits + 1-2 letters (or legacy 8-char format)',
    example: 'IE1234567T',
  }),
  IT: Object.freeze({
    name: 'Italy',
    pattern: /^\d{11}$/,
    format: '11 digits',
    example: 'IT12345678901',
  }),
  LT: Object.freeze({
    name: 'Lithuania',
    pattern: /^(\d{9}|\d{12})$/,
    format: '9 or 12 digits',
    example: 'LT123456789',
  }),
  LU: Object.freeze({
    name: 'Luxembourg',
    pattern: /^\d{8}$/,
    format: '8 digits',
    example: 'LU12345678',
  }),
  LV: Object.freeze({
    name: 'Latvia',
    pattern: /^\d{11}$/,
    format: '11 digits',
    example: 'LV12345678901',
  }),
  MT: Object.freeze({
    name: 'Malta',
    pattern: /^\d{8}$/,
    format: '8 digits',
    example: 'MT12345678',
  }),
  NL: Object.freeze({
    name: 'Netherlands',
    pattern: /^\d{9}B\d{2}$/,
    format: '9 digits + B + 2 digits',
    example: 'NL123456789B01',
  }),
  PL: Object.freeze({
    name: 'Poland',
    pattern: /^\d{10}$/,
    format: '10 digits',
    example: 'PL1234567890',
  }),
  PT: Object.freeze({
    name: 'Portugal',
    pattern: /^\d{9}$/,
    format: '9 digits',
    example: 'PT123456789',
  }),
  RO: Object.freeze({
    name: 'Romania',
    pattern: /^\d{2,10}$/,
    format: '2 to 10 digits',
    example: 'RO1234567890',
  }),
  SE: Object.freeze({
    name: 'Sweden',
    pattern: /^\d{12}$/,
    format: '12 digits',
    example: 'SE123456789001',
  }),
  SI: Object.freeze({
    name: 'Slovenia',
    pattern: /^\d{8}$/,
    format: '8 digits',
    example: 'SI12345678',
  }),
  SK: Object.freeze({
    name: 'Slovakia',
    pattern: /^\d{10}$/,
    format: '10 digits',
    example: 'SK1234567890',
  }),
  XI: Object.freeze({
    name: 'Northern Ireland',
    pattern: /^(\d{9}|\d{12}|GD\d{3}|HA\d{3})$/,
    format: '9 digits, 12 digits, GD + 3 digits, or HA + 3 digits',
    example: 'XI123456789',
  }),
});

/**
 * Normalizes an EU/XI country code to VIES format (trim, uppercase, GR -> EL).
 * @param {string} countryCode
 * @returns {string}
 */
export function normalizeCountryCode(countryCode) {
  if (typeof countryCode !== 'string') {
    return '';
  }
  const normalized = countryCode.trim().toUpperCase();
  return normalized === 'GR' ? 'EL' : normalized;
}

/**
 * Strips whitespace, dots, and hyphens from a VAT number and uppercases it.
 * @param {string} vatNumber
 * @returns {string}
 */
function sanitizeVatNumber(vatNumber) {
  if (typeof vatNumber !== 'string') {
    return '';
  }
  return vatNumber.replace(/[\s.-]/g, '').toUpperCase();
}

/**
 * Splits a combined VAT identifier (e.g. "DE123456789", "GR 094014201")
 * into normalized `{ countryCode, vatNumber }`.
 * @param {string} input
 * @returns {{ countryCode: string, vatNumber: string }}
 */
export function parseVatInput(input) {
  const cleaned = sanitizeVatNumber(input);
  if (cleaned.length < 3 || !/^[A-Z]{2}/.test(cleaned)) {
    return { countryCode: '', vatNumber: cleaned };
  }
  const rawPrefix = cleaned.slice(0, 2);
  return {
    countryCode: normalizeCountryCode(rawPrefix),
    vatNumber: cleaned.slice(2),
  };
}

/**
 * Pure offline format validation for all 28 EU + XI VAT prefixes.
 * Automatically normalizes `GR` -> `EL` and strips spaces/hyphens/dots.
 * @param {string} countryCode
 * @param {string} vatNumber
 * @returns {{ valid: boolean, countryCode: string, vatNumber: string, countryName: string | null, format: string | null, error: string | null }}
 */
export function validateVatFormat(countryCode, vatNumber) {
  const rawCode =
    typeof countryCode === 'string' ? countryCode.trim().toUpperCase() : '';
  const normalizedCode = normalizeCountryCode(rawCode);
  const spec = EU_VAT_FORMATS[normalizedCode];

  if (!spec) {
    return {
      valid: false,
      countryCode: normalizedCode,
      vatNumber: sanitizeVatNumber(vatNumber),
      countryName: null,
      format: null,
      error: `Unsupported EU/XI country code: "${countryCode ?? ''}"`,
    };
  }

  let cleaned = sanitizeVatNumber(vatNumber);

  // If the caller passed the country prefix inside vatNumber (e.g. ("DE", "DE123456789")
  // or ("GR", "GR123456789")), strip it when the full string doesn't already match.
  if (
    !spec.pattern.test(cleaned) &&
    cleaned.length > 2 &&
    (cleaned.startsWith(normalizedCode) || (rawCode && cleaned.startsWith(rawCode)))
  ) {
    cleaned = cleaned.slice(2);
  }

  if (!cleaned) {
    return {
      valid: false,
      countryCode: normalizedCode,
      vatNumber: '',
      countryName: spec.name,
      format: spec.format,
      error: `Missing VAT number for ${normalizedCode} (expected ${spec.format})`,
    };
  }

  const valid = spec.pattern.test(cleaned);
  return {
    valid,
    countryCode: normalizedCode,
    vatNumber: cleaned,
    countryName: spec.name,
    format: spec.format,
    error: valid
      ? null
      : `Invalid VAT format for ${normalizedCode} (${spec.name}): expected ${spec.format}`,
  };
}

/**
 * Validates timeoutMs and returns a positive integer timeout in milliseconds.
 * @param {number | undefined} timeoutMs
 * @returns {number}
 */
function resolveTimeoutMs(timeoutMs) {
  if (timeoutMs === undefined || timeoutMs === null) {
    return DEFAULT_TIMEOUT_MS;
  }
  const parsed = Number(timeoutMs);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new RangeError(`timeoutMs must be a positive number, received: ${timeoutMs}`);
  }
  return Math.floor(parsed);
}

/**
 * Cleans placeholder strings ("---" or empty strings) returned by EC VIES.
 * @param {unknown} value
 * @returns {string | null}
 */
function cleanViesField(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed || trimmed === '---') {
    return null;
  }
  return trimmed;
}

/**
 * Extracts a VIES REST error code from a response body if present.
 * @param {any} data
 * @returns {string | null}
 */
function extractViesErrorCode(data) {
  if (!data || typeof data !== 'object') {
    return null;
  }
  if (Array.isArray(data.errorWrappers) && data.errorWrappers.length > 0) {
    const first = data.errorWrappers[0];
    if (first && typeof first.error === 'string' && first.error.trim()) {
      return first.error.trim();
    }
    if (first && typeof first.message === 'string' && first.message.trim()) {
      return first.message.trim();
    }
  }
  if (typeof data.error === 'string' && data.error.trim()) {
    return data.error.trim();
  }
  return null;
}

/**
 * Queries the official European Commission VIES REST status endpoint for all 28 EU/XI nodes.
 * Uses a strict 5-second AbortSignal timeout by default.
 *
 * @param {{ timeoutMs?: number, fetchImpl?: typeof fetch, endpoint?: string }} [options]
 * @returns {Promise<{
 *   ok: boolean,
 *   vowAvailable: boolean,
 *   totalCountries: number,
 *   availableCount: number,
 *   unavailableCountries: string[],
 *   countries: Array<{ countryCode: string, countryName: string, availability: string, available: boolean }>,
 *   checkedAt: string
 * }>}
 */
export async function fetchViesStatus(options = {}) {
  const timeoutMs = resolveTimeoutMs(options.timeoutMs);
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const endpoint = options.endpoint ?? VIES_STATUS_URL;

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'eu-vies-status-cli/1.0.0',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new Error(`VIES status request timed out after ${timeoutMs}ms`, { cause: err });
    }
    throw new Error(`VIES status request failed: ${err?.message ?? String(err)}`, {
      cause: err,
    });
  }

  if (!response.ok) {
    throw new Error(`VIES status endpoint returned HTTP ${response.status}`);
  }

  let payload;
  try {
    payload = await response.json();
  } catch (err) {
    throw new Error('VIES status endpoint returned invalid JSON', { cause: err });
  }

  const rawCountries = Array.isArray(payload?.countries) ? payload.countries : [];
  const vowAvailable = payload?.vow?.available !== false;

  const countries = rawCountries
    .filter((entry) => entry && typeof entry.countryCode === 'string')
    .map((entry) => {
      const code = normalizeCountryCode(entry.countryCode);
      const availability =
        typeof entry.availability === 'string' && entry.availability.trim()
          ? entry.availability.trim()
          : 'Unavailable';
      const available = availability.toLowerCase() === 'available';
      return {
        countryCode: code,
        countryName: EU_VAT_FORMATS[code]?.name ?? code,
        availability,
        available,
      };
    })
    .sort((a, b) => a.countryCode.localeCompare(b.countryCode));

  const totalCountries = countries.length;
  const unavailableCountries = countries
    .filter((c) => !c.available)
    .map((c) => c.countryCode);
  const availableCount = totalCountries - unavailableCountries.length;
  const ok = vowAvailable && totalCountries > 0 && unavailableCountries.length === 0;

  return {
    ok,
    vowAvailable,
    totalCountries,
    availableCount,
    unavailableCountries,
    countries,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Validates an EU/XI VAT number locally first, then queries the official
 * European Commission VIES REST `check-vat-number` endpoint.
 *
 * Distinguishes transient VIES outages/rate-limits (`viesUnavailable: true`)
 * from genuinely invalid VAT numbers (`valid: false, viesUnavailable: false`).
 *
 * @param {string} countryCode
 * @param {string} vatNumber
 * @param {{ timeoutMs?: number, fetchImpl?: typeof fetch, endpoint?: string }} [options]
 * @returns {Promise<{
 *   valid: boolean,
 *   countryCode: string,
 *   vatNumber: string,
 *   name: string | null,
 *   address: string | null,
 *   requestIdentifier: string | null,
 *   viesUnavailable: boolean,
 *   error: string | null
 * }>}
 */
export async function checkVatNumber(countryCode, vatNumber, options = {}) {
  const timeoutMs = resolveTimeoutMs(options.timeoutMs);
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const endpoint = options.endpoint ?? VIES_CHECK_VAT_URL;

  const formatCheck = validateVatFormat(countryCode, vatNumber);
  if (!formatCheck.valid) {
    return {
      valid: false,
      countryCode: formatCheck.countryCode,
      vatNumber: formatCheck.vatNumber,
      name: null,
      address: null,
      requestIdentifier: null,
      viesUnavailable: false,
      error: formatCheck.error,
    };
  }

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'eu-vies-status-cli/1.0.0',
      },
      body: JSON.stringify({
        countryCode: formatCheck.countryCode,
        vatNumber: formatCheck.vatNumber,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    const isTimeout = err && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return {
      valid: false,
      countryCode: formatCheck.countryCode,
      vatNumber: formatCheck.vatNumber,
      name: null,
      address: null,
      requestIdentifier: null,
      viesUnavailable: true,
      error: isTimeout
        ? `TIMEOUT: VIES request timed out after ${timeoutMs}ms`
        : `NETWORK_ERROR: ${err?.message ?? String(err)}`,
    };
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  const viesErrorCode = extractViesErrorCode(payload);

  if (viesErrorCode) {
    const unavailable =
      VIES_UNAVAILABLE_ERRORS.has(viesErrorCode) ||
      response.status >= 500 ||
      response.status === 429;
    return {
      valid: false,
      countryCode: formatCheck.countryCode,
      vatNumber: formatCheck.vatNumber,
      name: null,
      address: null,
      requestIdentifier: null,
      viesUnavailable: unavailable,
      error: viesErrorCode,
    };
  }

  if (!response.ok) {
    const unavailable = response.status >= 500 || response.status === 429;
    return {
      valid: false,
      countryCode: formatCheck.countryCode,
      vatNumber: formatCheck.vatNumber,
      name: null,
      address: null,
      requestIdentifier: null,
      viesUnavailable: unavailable,
      error: `HTTP_${response.status}`,
    };
  }

  if (!payload || typeof payload !== 'object' || typeof payload.valid !== 'boolean') {
    return {
      valid: false,
      countryCode: formatCheck.countryCode,
      vatNumber: formatCheck.vatNumber,
      name: null,
      address: null,
      requestIdentifier: null,
      viesUnavailable: true,
      error: 'INVALID_VIES_RESPONSE',
    };
  }

  return {
    valid: payload.valid,
    countryCode: normalizeCountryCode(payload.countryCode ?? formatCheck.countryCode),
    vatNumber: payload.vatNumber ?? formatCheck.vatNumber,
    name: cleanViesField(payload.name ?? payload.traderName),
    address: cleanViesField(payload.address),
    requestIdentifier: cleanViesField(payload.requestIdentifier),
    viesUnavailable: false,
    error: null,
  };
}
