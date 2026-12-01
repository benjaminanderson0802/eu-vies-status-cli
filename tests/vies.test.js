import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  EU_VAT_FORMATS,
  checkVatNumber,
  fetchViesStatus,
  normalizeCountryCode,
  parseVatInput,
  validateVatFormat,
} from '../src/index.js';
import { runCli } from '../bin/vies-status.js';

const execFileAsync = promisify(execFile);
const BIN_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../bin/vies-status.js'
);

/**
 * Helper to create a minimal Fetch Response mock.
 */
function mockJsonResponse(body, { status = 200 } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    },
  };
}

/**
 * Helper to generate a 28-country VIES check-status response payload.
 */
function buildStatusPayload(unavailableCodes = [], vowAvailable = true) {
  const unavailableSet = new Set(unavailableCodes);
  return {
    vow: { available: vowAvailable },
    countries: Object.keys(EU_VAT_FORMATS).map((countryCode) => ({
      countryCode,
      availability: unavailableSet.has(countryCode) ? 'Unavailable' : 'Available',
    })),
  };
}

describe('validateVatFormat & normalization', () => {
  it('validates valid sample VAT numbers for all 28 EU + XI countries', () => {
    const validSamples = {
      AT: 'U12345678',
      BE: '0123456789',
      BG: '123456789',
      CY: '12345678L',
      CZ: '12345678',
      DE: '123456789',
      DK: '12345678',
      EE: '123456789',
      EL: '123456789',
      ES: 'A12345674',
      FI: '12345678',
      FR: 'AB123456789',
      HR: '12345678901',
      HU: '12345678',
      IE: '1234567TW',
      IT: '12345678901',
      LT: '123456789',
      LU: '12345678',
      LV: '12345678901',
      MT: '12345678',
      NL: '123456789B01',
      PL: '1234567890',
      PT: '123456789',
      RO: '1234567890',
      SE: '123456789001',
      SI: '12345678',
      SK: '1234567890',
      XI: '123456789',
    };

    assert.equal(Object.keys(EU_VAT_FORMATS).length, 28);
    assert.equal(Object.keys(validSamples).length, 28);

    for (const [code, num] of Object.entries(validSamples)) {
      const res = validateVatFormat(code, num);
      assert.equal(res.valid, true, `Expected ${code}${num} to be valid`);
      assert.equal(res.countryCode, code);
      assert.equal(res.vatNumber, num);
      assert.equal(res.error, null);
    }
  });

  it('normalizes GR to EL for Greece in normalizeCountryCode, parseVatInput, and validateVatFormat', () => {
    assert.equal(normalizeCountryCode('gr'), 'EL');
    assert.equal(normalizeCountryCode(' GR '), 'EL');
    assert.equal(normalizeCountryCode('el'), 'EL');

    const parsed = parseVatInput('GR 094-014.201');
    assert.deepEqual(parsed, { countryCode: 'EL', vatNumber: '094014201' });

    const validated = validateVatFormat('gr', 'GR094014201');
    assert.equal(validated.valid, true);
    assert.equal(validated.countryCode, 'EL');
    assert.equal(validated.vatNumber, '094014201');
    assert.equal(validated.countryName, 'Greece');
  });

  it('strips spaces, dots, dashes, and redundant country prefix', () => {
    const res = validateVatFormat('de', 'DE 123.456-789');
    assert.equal(res.valid, true);
    assert.equal(res.countryCode, 'DE');
    assert.equal(res.vatNumber, '123456789');
  });

  it('rejects malformed VAT numbers and unsupported country codes', () => {
    const badDe = validateVatFormat('DE', '12345');
    assert.equal(badDe.valid, false);
    assert.match(badDe.error, /Invalid VAT format for DE/);

    const badNl = validateVatFormat('NL', '123456789X01');
    assert.equal(badNl.valid, false);

    const badFr = validateVatFormat('FR', 'IO123456789');
    assert.equal(badFr.valid, false);

    const badCountry = validateVatFormat('US', '123456789');
    assert.equal(badCountry.valid, false);
    assert.match(badCountry.error, /Unsupported EU\/XI country code/);
  });

  it('supports Northern Ireland (XI) special GD/HA prefixes and 12-digit format', () => {
    assert.equal(validateVatFormat('XI', 'GD001').valid, true);
    assert.equal(validateVatFormat('XI', 'HA500').valid, true);
    assert.equal(validateVatFormat('XI', '123456789012').valid, true);
    assert.equal(validateVatFormat('XI', '12345').valid, false);
  });
});

describe('fetchViesStatus', () => {
  it('parses all-available 28-node VIES status response', async () => {
    const fetchImpl = async () => mockJsonResponse(buildStatusPayload());

    const result = await fetchViesStatus({ fetchImpl });
    assert.equal(result.ok, true);
    assert.equal(result.vowAvailable, true);
    assert.equal(result.totalCountries, 28);
    assert.equal(result.availableCount, 28);
    assert.deepEqual(result.unavailableCountries, []);
    assert.equal(result.countries.length, 28);
    assert.equal(result.countries.find((c) => c.countryCode === 'DE')?.available, true);
  });

  it('identifies unavailable countries and marks ok=false', async () => {
    const fetchImpl = async () => mockJsonResponse(buildStatusPayload(['DE', 'FR']));

    const result = await fetchViesStatus({ fetchImpl });
    assert.equal(result.ok, false);
    assert.equal(result.totalCountries, 28);
    assert.equal(result.availableCount, 26);
    assert.deepEqual(result.unavailableCountries, ['DE', 'FR']);
    assert.equal(
      result.countries.find((c) => c.countryCode === 'DE')?.availability,
      'Unavailable'
    );
    assert.equal(result.countries.find((c) => c.countryCode === 'NL')?.available, true);
  });

  it('marks ok=false when VOW gateway reports available=false', async () => {
    const fetchImpl = async () => mockJsonResponse(buildStatusPayload([], false));
    const result = await fetchViesStatus({ fetchImpl });
    assert.equal(result.vowAvailable, false);
    assert.equal(result.ok, false);
  });

  it('throws a clear timeout error when AbortSignal fires', async () => {
    const fetchImpl = (_url, init) =>
      new Promise((_resolve, reject) => {
        const keepAlive = setTimeout(() => {}, 5000);
        init.signal.addEventListener(
          'abort',
          () => {
            clearTimeout(keepAlive);
            const err = new Error('The operation was aborted due to timeout');
            err.name = 'TimeoutError';
            reject(err);
          },
          { once: true }
        );
      });

    await assert.rejects(
      () => fetchViesStatus({ timeoutMs: 25, fetchImpl }),
      /timed out after 25ms/
    );
  });

  it('throws on non-2xx HTTP responses', async () => {
    const fetchImpl = async () => mockJsonResponse({}, { status: 503 });
    await assert.rejects(
      () => fetchViesStatus({ fetchImpl }),
      /returned HTTP 503/
    );
  });
});

describe('checkVatNumber', () => {
  it('short-circuits locally on invalid VAT format without making any HTTP request', async () => {
    let called = false;
    const fetchImpl = async () => {
      called = true;
      return mockJsonResponse({});
    };

    const result = await checkVatNumber('DE', 'BAD', { fetchImpl });
    assert.equal(called, false);
    assert.equal(result.valid, false);
    assert.equal(result.viesUnavailable, false);
    assert.match(result.error, /Invalid VAT format/);
  });

  it('returns normalized result for a valid VIES lookup', async () => {
    let sentBody = null;
    const fetchImpl = async (_url, init) => {
      sentBody = JSON.parse(init.body);
      return mockJsonResponse({
        countryCode: 'DE',
        vatNumber: '123456789',
        valid: true,
        name: 'ACME GMBH',
        address: 'BERLIN',
        requestIdentifier: 'WAPIAAAA12345678',
      });
    };

    const result = await checkVatNumber('DE', '123 456 789', { fetchImpl });
    assert.deepEqual(sentBody, { countryCode: 'DE', vatNumber: '123456789' });
    assert.equal(result.valid, true);
    assert.equal(result.countryCode, 'DE');
    assert.equal(result.vatNumber, '123456789');
    assert.equal(result.name, 'ACME GMBH');
    assert.equal(result.requestIdentifier, 'WAPIAAAA12345678');
    assert.equal(result.viesUnavailable, false);
    assert.equal(result.error, null);
  });

  it('cleans "---" placeholders on unregistered VAT numbers', async () => {
    const fetchImpl = async () =>
      mockJsonResponse({
        countryCode: 'DE',
        vatNumber: '123456789',
        valid: false,
        name: '---',
        address: '---',
        requestIdentifier: '',
      });

    const result = await checkVatNumber('DE', '123456789', { fetchImpl });
    assert.equal(result.valid, false);
    assert.equal(result.name, null);
    assert.equal(result.address, null);
    assert.equal(result.requestIdentifier, null);
    assert.equal(result.viesUnavailable, false);
    assert.equal(result.error, null);
  });

  it('maps MS_MAX_CONCURRENT_REQ to viesUnavailable: true', async () => {
    const fetchImpl = async () =>
      mockJsonResponse({
        actionSucceed: false,
        errorWrappers: [{ error: 'MS_MAX_CONCURRENT_REQ' }],
      });

    const result = await checkVatNumber('DE', '123456789', { fetchImpl });
    assert.equal(result.valid, false);
    assert.equal(result.viesUnavailable, true);
    assert.equal(result.error, 'MS_MAX_CONCURRENT_REQ');
  });

  it('maps MS_UNAVAILABLE and HTTP 503 to viesUnavailable: true', async () => {
    const msDown = await checkVatNumber('FR', '12345678901', {
      fetchImpl: async () =>
        mockJsonResponse({
          actionSucceed: false,
          errorWrappers: [{ error: 'MS_UNAVAILABLE' }],
        }),
    });
    assert.equal(msDown.viesUnavailable, true);
    assert.equal(msDown.error, 'MS_UNAVAILABLE');

    const http503 = await checkVatNumber('NL', '123456789B01', {
      fetchImpl: async () => mockJsonResponse({}, { status: 503 }),
    });
    assert.equal(http503.viesUnavailable, true);
    assert.equal(http503.error, 'HTTP_503');
  });

  it('maps request timeout to viesUnavailable: true', async () => {
    const fetchImpl = (_url, init) =>
      new Promise((_resolve, reject) => {
        const keepAlive = setTimeout(() => {}, 5000);
        init.signal.addEventListener(
          'abort',
          () => {
            clearTimeout(keepAlive);
            const err = new Error('Timed out');
            err.name = 'TimeoutError';
            reject(err);
          },
          { once: true }
        );
      });

    const result = await checkVatNumber('DE', '123456789', {
      timeoutMs: 25,
      fetchImpl,
    });
    assert.equal(result.valid, false);
    assert.equal(result.viesUnavailable, true);
    assert.match(result.error, /^TIMEOUT:/);
  });
});

describe('CLI execution (bin/vies-status.js)', () => {
  it('runs subprocess --help and prints usage and exit codes', async () => {
    const { stdout } = await execFileAsync(process.execPath, [BIN_PATH, '--help']);
    assert.match(stdout, /eu-vies-status-cli v1\.0\.0/);
    assert.match(stdout, /--country/);
    assert.match(stdout, /--validate/);
    assert.match(stdout, /--json/);
  });

  it('runs subprocess --validate INVALID --json offline and outputs valid JSON', async () => {
    let stderr = '';
    let stdout = '';
    let exitCode = 0;

    try {
      const res = await execFileAsync(process.execPath, [
        BIN_PATH,
        '--validate',
        'DE123',
        '--json',
      ]);
      stdout = res.stdout;
    } catch (err) {
      exitCode = err.code;
      stdout = err.stdout;
      stderr = err.stderr;
    }

    assert.equal(exitCode, 1);
    assert.equal(stderr, '');
    const parsed = JSON.parse(stdout);
    assert.equal(parsed.valid, false);
    assert.equal(parsed.countryCode, 'DE');
    assert.equal(parsed.viesUnavailable, false);
  });

  it('outputs machine-readable JSON for full status with --json', async () => {
    const out = [];
    const code = await runCli(['--json'], {
      stdout: (line) => out.push(line),
      stderr: () => {},
      fetchImpl: async () => mockJsonResponse(buildStatusPayload(['IT'])),
    });

    assert.equal(code, 0);
    const parsed = JSON.parse(out.join('\n'));
    assert.equal(parsed.totalCountries, 28);
    assert.equal(parsed.availableCount, 27);
    assert.deepEqual(parsed.unavailableCountries, ['IT']);
  });

  it('exits 0 when --country is Available and 2 when Unavailable (with GR -> EL normalization)', async () => {
    const fetchImpl = async () => mockJsonResponse(buildStatusPayload(['DE']));

    const deOut = [];
    const deCode = await runCli(['--country', 'DE', '--json'], {
      stdout: (line) => deOut.push(line),
      stderr: () => {},
      fetchImpl,
    });
    assert.equal(deCode, 2);
    const deJson = JSON.parse(deOut.join('\n'));
    assert.equal(deJson.countryCode, 'DE');
    assert.equal(deJson.available, false);

    const grOut = [];
    const grCode = await runCli(['--country', 'GR', '--json'], {
      stdout: (line) => grOut.push(line),
      stderr: () => {},
      fetchImpl,
    });
    assert.equal(grCode, 0);
    const grJson = JSON.parse(grOut.join('\n'));
    assert.equal(grJson.countryCode, 'EL');
    assert.equal(grJson.available, true);
  });

  it('exits 2 on --validate when VIES returns MS_MAX_CONCURRENT_REQ', async () => {
    const out = [];
    const code = await runCli(['--validate', 'DE123456789', '--json'], {
      stdout: (line) => out.push(line),
      stderr: () => {},
      fetchImpl: async () =>
        mockJsonResponse({
          actionSucceed: false,
          errorWrappers: [{ error: 'MS_MAX_CONCURRENT_REQ' }],
        }),
    });

    assert.equal(code, 2);
    const parsed = JSON.parse(out.join('\n'));
    assert.equal(parsed.viesUnavailable, true);
    assert.equal(parsed.error, 'MS_MAX_CONCURRENT_REQ');
  });
});
