// -----------------------------------------------------------------------------
// Device type: FLASHFORGE 3D PRINTER (one printer, reached on the local network).
//
// Read-only sensors refreshed by polling: state, progress, nozzle and bed
// temperatures, estimated remaining time. The transitions between two reads
// fire the scene triggers (print started / finished, printer offline).
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { PRINTER_STATES, readInfo, readPrinter } from './flashforge.js';

const DEVICE_TYPE = 'printer';
const logger = createLogger({ name: DEVICE_TYPE });

// Keys of the manifest `scene_triggers`.
export const TRIGGERS = {
  PRINT_STARTED: 'print_started',
  PRINT_FINISHED: 'print_finished',
  PRINTER_OFFLINE: 'printer_offline',
};

// Feature keys, kept in one place so discovery and polling always agree.
export const FEATURE = {
  STATE: 'state',
  PROGRESS: 'progress',
  NOZZLE: 'nozzle_temperature',
  BED: 'bed_temperature',
  REMAINING: 'remaining_time',
};

const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

const numberFeature = (name, externalId, category, type, unit, min, max) => ({
  name,
  external_id: externalId,
  category,
  type,
  unit,
  min,
  max,
  read_only: true,
  has_feedback: false,
  keep_history: true,
});

/**
 * Create a printer driver. `client` is injectable so the tests never open a
 * socket; the instance keeps what has to survive between two polls.
 */
export function createPrinter(client = { readPrinter, readInfo }) {
  let identity = null; // { host, serial, name, type, firmware }
  let previous = null; // last successful read
  let lastRead; // timestamp of the last poll attempt
  let job = null; // { startedAt, startProgress } of the print in progress
  let online = null; // null until the first read

  const target = (config) => ({ host: config.printer_host, port: config.printer_port });

  // The serial number is the stable id of the printer; the host is only the
  // fallback of a firmware that does not report one.
  async function ensureIdentity(config) {
    if (identity?.host === config.printer_host) {
      return identity;
    }
    const info = await client.readInfo(target(config));
    identity = { ...info, host: config.printer_host };
    return identity;
  }

  const ids = (gladys) => {
    if (!identity) {
      throw new Error('Printer not identified yet');
    }
    return gladys.externalIds(DEVICE_TYPE, identity.serial ?? identity.host);
  };

  // Minutes left, extrapolated from the pace since this print was first seen.
  function estimateRemaining(read, now) {
    if (read.state !== PRINTER_STATES.PRINTING) {
      return 0;
    }
    if (!job) {
      job = { startedAt: now, startProgress: read.progress };
    }
    const done = read.progress - job.startProgress;
    if (done <= 0) {
      return null;
    }
    const elapsedMin = (now - job.startedAt) / 60000;
    return Math.round((elapsedMin * (100 - read.progress)) / done);
  }

  async function fireTransitions(gladys, ids_, read) {
    const device = ids_.device;
    const file = read.file ?? null;
    const was = previous?.state;
    if (read.state === PRINTER_STATES.PRINTING && was !== undefined && was !== read.state) {
      if (was !== PRINTER_STATES.PAUSED) {
        await gladys.publishSceneEvent(TRIGGERS.PRINT_STARTED, { device, file });
      }
    }
    if (read.state === PRINTER_STATES.COMPLETED && was !== undefined && was !== read.state) {
      await gladys.publishSceneEvent(TRIGGERS.PRINT_FINISHED, { device, file });
    }
  }

  return {
    key: DEVICE_TYPE,

    async buildDevice(gladys, config) {
      const info = await ensureIdentity(config);
      const featureIds = ids(gladys);
      return {
        name: info.name || info.type || 'Flashforge printer',
        external_id: featureIds.device,
        should_poll: true,
        poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
        features: [
          {
            name: 'Status',
            external_id: featureIds.feature(FEATURE.STATE),
            category: DEVICE_FEATURE_CATEGORIES.TEXT,
            type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
            min: 0,
            max: 0,
            read_only: true,
            has_feedback: false,
          },
          numberFeature(
            'Progress',
            featureIds.feature(FEATURE.PROGRESS),
            DEVICE_FEATURE_CATEGORIES.LEVEL_SENSOR,
            DEVICE_FEATURE_TYPES.LEVEL_SENSOR.LIQUID_LEVEL_PERCENT,
            DEVICE_FEATURE_UNITS.PERCENT,
            0,
            100,
          ),
          numberFeature(
            'Nozzle temperature',
            featureIds.feature(FEATURE.NOZZLE),
            DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
            DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
            DEVICE_FEATURE_UNITS.CELSIUS,
            0,
            400,
          ),
          numberFeature(
            'Bed temperature',
            featureIds.feature(FEATURE.BED),
            DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
            DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
            DEVICE_FEATURE_UNITS.CELSIUS,
            0,
            150,
          ),
          numberFeature(
            'Remaining time',
            featureIds.feature(FEATURE.REMAINING),
            DEVICE_FEATURE_CATEGORIES.DURATION,
            DEVICE_FEATURE_TYPES.DURATION.INTEGER,
            DEVICE_FEATURE_UNITS.MINUTES,
            0,
            100000,
          ),
        ],
      };
    },

    deviceExternalId: (gladys) => ids(gladys).device,

    /** External id of a feature (needs the printer to have been identified). */
    featureExternalId: (gladys, key) => ids(gladys).feature(key),

    isIdentified: () => identity !== null,

    /** Read the printer now, publish the states and fire the triggers. */
    async refresh(gladys, config, now = Date.now()) {
      lastRead = now;
      await ensureIdentity(config);
      const featureIds = ids(gladys);
      let read;
      try {
        read = await client.readPrinter(target(config));
      } catch (err) {
        logger.warn(`Printer unreachable: ${err.message}`);
        if (online !== false) {
          online = false;
          await gladys.publishSceneEvent(TRIGGERS.PRINTER_OFFLINE, { device: featureIds.device });
        }
        previous = null;
        job = null;
        await gladys.publishStates([
          {
            device_feature_external_id: featureIds.feature(FEATURE.STATE),
            text: PRINTER_STATES.OFFLINE,
          },
        ]);
        return null;
      }
      online = true;
      if (read.state !== PRINTER_STATES.PRINTING && read.state !== PRINTER_STATES.PAUSED) {
        job = null;
      }
      const remaining = estimateRemaining(read, now);
      const states = [
        {
          device_feature_external_id: featureIds.feature(FEATURE.STATE),
          text: read.state,
        },
        { device_feature_external_id: featureIds.feature(FEATURE.PROGRESS), state: read.progress },
      ];
      if (read.nozzle) {
        states.push({
          device_feature_external_id: featureIds.feature(FEATURE.NOZZLE),
          state: read.nozzle.current,
        });
      }
      if (read.bed) {
        states.push({
          device_feature_external_id: featureIds.feature(FEATURE.BED),
          state: read.bed.current,
        });
      }
      if (remaining !== null) {
        states.push({
          device_feature_external_id: featureIds.feature(FEATURE.REMAINING),
          state: remaining,
        });
      }
      await gladys.publishStates(states);
      await fireTransitions(gladys, featureIds, read);
      previous = { ...read, remaining };
      return previous;
    },

    /**
     * Read the printer on demand (scene action, widget button): publish the
     * states but leave the transition tracking to the poll, so no scene event
     * is fired as a consequence of a received action (it could loop). Throws
     * when the printer is unreachable.
     */
    async snapshot(gladys, config) {
      await ensureIdentity(config);
      const featureIds = ids(gladys);
      const read = await client.readPrinter(target(config));
      const remaining = read.state === PRINTER_STATES.PRINTING ? (previous?.remaining ?? null) : 0;
      const states = [
        {
          device_feature_external_id: featureIds.feature(FEATURE.STATE),
          text: read.state,
        },
        { device_feature_external_id: featureIds.feature(FEATURE.PROGRESS), state: read.progress },
      ];
      if (read.nozzle) {
        states.push({
          device_feature_external_id: featureIds.feature(FEATURE.NOZZLE),
          state: read.nozzle.current,
        });
      }
      if (read.bed) {
        states.push({
          device_feature_external_id: featureIds.feature(FEATURE.BED),
          state: read.bed.current,
        });
      }
      await gladys.publishStates(states);
      return { ...read, remaining };
    },

    /** onPoll entry: honours the user's refresh interval. Resolves false when skipped. */
    async onPoll(gladys, config, now = Date.now()) {
      if (
        lastRead !== undefined &&
        now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
      ) {
        return false;
      }
      await this.refresh(gladys, config, now);
      return true;
    },

    /** Last successful read (null when unknown or offline). */
    last: () => previous,
    isOnline: () => online,
    host: () => identity?.host ?? null,
  };
}

export const printer = createPrinter();
