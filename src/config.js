// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. DEFAULT_CONFIG mirrors the manifest defaults; normalizeConfig
// forces the types so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

export const DEFAULT_CONFIG = {
  printer_host: '',
  printer_port: 8899,
  // Seconds between two reads. Gladys polls at most once a minute: slower
  // intervals are applied by skipping polls (see src/printer.js).
  poll_frequency: 60,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    printer_host: String(raw.printer_host ?? DEFAULT_CONFIG.printer_host).trim(),
    printer_port: Number(raw.printer_port ?? DEFAULT_CONFIG.printer_port),
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
  };
}
