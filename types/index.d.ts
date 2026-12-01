export declare const VIES_STATUS_URL: string;
export declare const VIES_CHECK_VAT_URL: string;
export declare const DEFAULT_TIMEOUT_MS: number;
export declare const VIES_UNAVAILABLE_ERRORS: ReadonlySet<string>;

export type EuVatCountryCode =
  | 'AT'
  | 'BE'
  | 'BG'
  | 'CY'
  | 'CZ'
  | 'DE'
  | 'DK'
  | 'EE'
  | 'EL'
  | 'ES'
  | 'FI'
  | 'FR'
  | 'HR'
  | 'HU'
  | 'IE'
  | 'IT'
  | 'LT'
  | 'LU'
  | 'LV'
  | 'MT'
  | 'NL'
  | 'PL'
  | 'PT'
  | 'RO'
  | 'SE'
  | 'SI'
  | 'SK'
  | 'XI';

export interface VatFormatSpec {
  readonly name: string;
  readonly pattern: RegExp;
  readonly format: string;
  readonly example: string;
}

export declare const EU_VAT_FORMATS: Readonly<Record<EuVatCountryCode, VatFormatSpec>>;

export interface VatFormatValidationResult {
  valid: boolean;
  countryCode: string;
  vatNumber: string;
  countryName: string | null;
  format: string | null;
  error: string | null;
}

export interface ViesCountryStatus {
  countryCode: string;
  countryName: string;
  availability: string;
  available: boolean;
}

export interface ViesStatusResult {
  ok: boolean;
  vowAvailable: boolean;
  totalCountries: number;
  availableCount: number;
  unavailableCountries: string[];
  countries: ViesCountryStatus[];
  checkedAt: string;
}

export interface ViesRequestOptions {
  /** Timeout in milliseconds (default: 5000). */
  timeoutMs?: number;
  /** Custom fetch implementation (primarily for testing). */
  fetchImpl?: typeof fetch;
  /** Custom VIES endpoint override. */
  endpoint?: string;
}

export interface VatCheckResult {
  valid: boolean;
  countryCode: string;
  vatNumber: string;
  name: string | null;
  address: string | null;
  requestIdentifier: string | null;
  viesUnavailable: boolean;
  error: string | null;
}

/**
 * Normalizes an EU/XI country code to VIES format (trim, uppercase, GR -> EL).
 */
export declare function normalizeCountryCode(countryCode: string): string;

/**
 * Splits a combined VAT identifier (e.g. "DE123456789", "GR 094014201")
 * into normalized `{ countryCode, vatNumber }`.
 */
export declare function parseVatInput(input: string): {
  countryCode: string;
  vatNumber: string;
};

/**
 * Pure offline format validation for all 28 EU + XI VAT prefixes.
 * Automatically normalizes `GR` -> `EL` and strips spaces, dots, and hyphens.
 */
export declare function validateVatFormat(
  countryCode: string,
  vatNumber: string
): VatFormatValidationResult;

/**
 * Queries the official European Commission VIES REST status endpoint for all 28 EU/XI nodes.
 */
export declare function fetchViesStatus(
  options?: ViesRequestOptions
): Promise<ViesStatusResult>;

/**
 * Validates an EU/XI VAT number locally first, then queries the official
 * European Commission VIES REST `check-vat-number` endpoint.
 */
export declare function checkVatNumber(
  countryCode: string,
  vatNumber: string,
  options?: ViesRequestOptions
): Promise<VatCheckResult>;
