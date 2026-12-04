// Manifest `actions`: buttons of the Configuration screen.

import { readInfo, readPrinter } from './flashforge.js';

export const ACTIONS = {
  // Reach the printer with the saved settings and say what it answers.
  async test_connection(gladys, { config }) {
    if (!config.printer_host) {
      throw new Error('Set the printer IP address first.');
    }
    const target = { host: config.printer_host, port: config.printer_port };
    const info = await readInfo(target);
    const read = await readPrinter(target);
    const model = info.type ?? info.name ?? config.printer_host;
    return {
      en: `Printer reached: ${model}, status ${read.state}.`,
      fr: `Imprimante jointe : ${model}, état ${read.state}.`,
      de: `Drucker erreicht: ${model}, Status ${read.state}.`,
      es: `Impresora alcanzada: ${model}, estado ${read.state}.`,
    };
  },
};
