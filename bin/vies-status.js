#!/usr/bin/env node

import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_TIMEOUT_MS,
  EU_VAT_FORMATS,
  checkVatNumber,
  fetchViesStatus,
  normalizeCountryCode,
  parseVatInput,
} from '../src/index.js';

const VERSION = '1.0.0';

export const HELP_TEXT = `eu-vies-status-cli v${VERSION}
Monitor live EU VIES availability (28 EU/XI nodes) and validate EU VAT numbers.

Usage:
  vies-status                        Show live status table for all 28 EU/XI VIES nodes
  vies-status --country <CODE>       Check a single country node (e.g. DE, FR, EL/GR, XI)
  vies-status --validate <VAT>       Validate format & perform live VIES VAT lookup (e.g. DE123456789)

Options:
  -c, --country <CODE>   Check a single EU/XI country code (exits 0=Available, 2=Unavailable)
      --validate <VAT>   Validate a full EU/XI VAT number (prefix + number)
  -j, --json             Output machine-readable JSON
  -t, --timeout <MS>     Request timeout in milliseconds (default: ${DEFAULT_TIMEOUT_MS})
  -v, --version          Print CLI version
  -h, --help             Show this help message

Exit Codes:
  0   Healthy / Available / Valid VAT
  1   CLI error, network failure, invalid format, or unregistered VAT
  2   VIES node Unavailable or transient VIES outage (for CI/cron alerts)

Live browser monitor: https://plugins.andersonfactory.com/vies-status/
`;

/**
 * Parses CLI arguments into structured options.
 * @param {string[]} argv
 */
export function parseArgs(argv) {
  const opts = {
    country: null,
    validate: null,
    json: false,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    help: false,
    version: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === '-h' || arg === '--help') {
      opts.help = true;
    } else if (arg === '-v' || arg === '--version') {
      opts.version = true;
    } else if (arg === '-j' || arg === '--json') {
      opts.json = true;
    } else if (arg === '-c' || arg === '--country') {
      const value = argv[i + 1];
      if (!value || value.startsWith('-')) {
        throw new Error('Missing value for --country (e.g. --country DE)');
      }
      opts.country = value;
      i += 1;
    } else if (arg.startsWith('--country=')) {
      opts.country = arg.slice('--country='.length);
    } else if (arg === '--validate') {
      const value = argv[i + 1];
      if (!value || value.startsWith('-')) {
        throw new Error('Missing value for --validate (e.g. --validate DE123456789)');
      }
      opts.validate = value;
      i += 1;
    } else if (arg.startsWith('--validate=')) {
      opts.validate = arg.slice('--validate='.length);
    } else if (arg === '-t' || arg === '--timeout') {
      const value = argv[i + 1];
      if (!value) {
        throw new Error('Missing value for --timeout');
      }
      const ms = Number(value);
      if (!Number.isFinite(ms) || ms <= 0) {
        throw new Error(`Invalid --timeout value: "${value}"`);
      }
      opts.timeoutMs = Math.floor(ms);
      i += 1;
    } else if (arg.startsWith('--timeout=')) {
      const value = arg.slice('--timeout='.length);
      const ms = Number(value);
      if (!Number.isFinite(ms) || ms <= 0) {
        throw new Error(`Invalid --timeout value: "${value}"`);
      }
      opts.timeoutMs = Math.floor(ms);
    } else {
      throw new Error(`Unknown argument: "${arg}". Run "vies-status --help" for usage.`);
    }
  }

  if (opts.country && opts.validate) {
    throw new Error('Cannot combine --country and --validate in the same command.');
  }

  return opts;
}

/**
 * Renders an aligned plain-text status table for all EU/XI VIES nodes.
 * @param {Awaited<ReturnType<typeof fetchViesStatus>>} status
 * @returns {string}
 */
export function formatStatusTable(status) {
  const codeWidth = 4;
  const nameWidth = 18;
  const stateWidth = 22;

  const hr = `+${'-'.repeat(codeWidth + 2)}+${'-'.repeat(nameWidth + 2)}+${'-'.repeat(stateWidth + 2)}+`;
  const row = (code, name, state) =>
    `| ${code.padEnd(codeWidth)} | ${name.padEnd(nameWidth)} | ${state.padEnd(stateWidth)} |`;

  const lines = [
    `EU VIES Live Status (${status.availableCount}/${status.totalCountries} nodes available)`,
    hr,
    row('Code', 'Country', 'Status'),
    hr,
  ];

  for (const country of status.countries) {
    const marker = country.available ? 'OK' : 'DOWN';
    const label = `[${marker}] ${country.availability}`;
    lines.push(row(country.countryCode, country.countryName, label));
  }

  lines.push(hr);
  lines.push(`VOW Gateway: ${status.vowAvailable ? 'Available' : 'Unavailable'}`);
  if (status.unavailableCountries.length > 0) {
    lines.push(`Unavailable: ${status.unavailableCountries.join(', ')}`);
  }
  lines.push(`Checked at:  ${status.checkedAt}`);

  return lines.join('\n');
}

/**
 * Executes the CLI with injectable I/O and fetch implementation.
 * @param {string[]} argv
 * @param {{
 *   stdout?: (text: string) => void,
 *   stderr?: (text: string) => void,
 *   fetchImpl?: typeof fetch
 * }} [io]
 * @returns {Promise<number>} Process exit code
 */
export async function runCli(argv, io = {}) {
  const stdout = io.stdout ?? ((line) => process.stdout.write(`${line}\n`));
  const stderr = io.stderr ?? ((line) => process.stderr.write(`${line}\n`));
  const fetchImpl = io.fetchImpl;

  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    stderr(`Error: ${err.message}`);
    return 1;
  }

  if (opts.help) {
    stdout(HELP_TEXT.trimEnd());
    return 0;
  }

  if (opts.version) {
    stdout(VERSION);
    return 0;
  }

  // Mode 1: Validate a VAT number
  if (opts.validate !== null) {
    const parsed = parseVatInput(opts.validate);
    const result = await checkVatNumber(parsed.countryCode, parsed.vatNumber, {
      timeoutMs: opts.timeoutMs,
      fetchImpl,
    });

    if (opts.json) {
      stdout(JSON.stringify(result, null, 2));
    } else if (result.viesUnavailable) {
      stdout(
        `VIES UNAVAILABLE for ${result.countryCode}${result.vatNumber}: ${result.error}`
      );
    } else if (result.valid) {
      stdout(`VALID: ${result.countryCode}${result.vatNumber}`);
      if (result.name) {
        stdout(`  Name:       ${result.name}`);
      }
      if (result.address) {
        stdout(`  Address:    ${result.address.replace(/\s+/g, ' ')}`);
      }
      if (result.requestIdentifier) {
        stdout(`  Request ID: ${result.requestIdentifier}`);
      }
    } else {
      stdout(
        `INVALID: ${result.countryCode}${result.vatNumber}${result.error ? ` (${result.error})` : ''}`
      );
    }

    if (result.viesUnavailable) {
      return 2;
    }
    return result.valid ? 0 : 1;
  }

  // Mode 2 & Mode 3: Fetch VIES node status (single country or all 28 nodes)
  let status;
  try {
    status = await fetchViesStatus({
      timeoutMs: opts.timeoutMs,
      fetchImpl,
    });
  } catch (err) {
    if (opts.json) {
      stdout(JSON.stringify({ ok: false, error: err.message }, null, 2));
    } else {
      stderr(`Error: ${err.message}`);
    }
    return 1;
  }

  // Mode 2: Single-country check
  if (opts.country !== null) {
    const code = normalizeCountryCode(opts.country);
    if (!EU_VAT_FORMATS[code]) {
      const message = `Unsupported EU/XI country code: "${opts.country}"`;
      if (opts.json) {
        stdout(JSON.stringify({ ok: false, countryCode: code, error: message }, null, 2));
      } else {
        stderr(`Error: ${message}`);
      }
      return 1;
    }

    const node = status.countries.find((c) => c.countryCode === code);
    const available = Boolean(status.vowAvailable && node?.available);
    const availability = !status.vowAvailable
      ? 'VOW Unavailable'
      : node?.availability ?? 'Unavailable';

    const payload = {
      ok: available,
      countryCode: code,
      countryName: EU_VAT_FORMATS[code].name,
      availability,
      available,
      vowAvailable: status.vowAvailable,
      checkedAt: status.checkedAt,
    };

    if (opts.json) {
      stdout(JSON.stringify(payload, null, 2));
    } else {
      stdout(
        `${payload.countryCode} (${payload.countryName}): ${payload.availability}`
      );
    }

    return available ? 0 : 2;
  }

  // Mode 3: Full 28-node status table
  if (opts.json) {
    stdout(JSON.stringify(status, null, 2));
  } else {
    stdout(formatStatusTable(status));
  }

  return 0;
}

function isExecutedDirectly() {
  if (!process.argv[1]) {
    return false;
  }
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isExecutedDirectly()) {
  const exitCode = await runCli(process.argv.slice(2));
  process.exitCode = exitCode;
}
