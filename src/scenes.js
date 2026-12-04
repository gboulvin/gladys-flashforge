// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`). The triggers are fired by the
// printer driver (src/printer.js) when it sees a transition.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { printer } from './printer.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read the printer now. A scene action is never a condition: an unreachable
  // printer is reported through the outputs (reachable: false), not thrown.
  async refresh_printer(gladys, { config }) {
    logger.info('Scene action refresh_printer');
    try {
      const read = await printer.snapshot(gladys, config);
      return {
        reachable: true,
        state: read.state,
        progress: read.progress,
        nozzle_temperature: read.nozzle?.current ?? 0,
        bed_temperature: read.bed?.current ?? 0,
      };
    } catch (err) {
      logger.warn(`refresh_printer failed: ${err.message}`);
      return { reachable: false, state: 'offline', progress: 0 };
    }
  },
};
