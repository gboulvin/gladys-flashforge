import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createPrinter, FEATURE, TRIGGERS } from '../src/printer.js';
import { normalizeConfig } from '../src/config.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { WIDGETS } from '../src/widgets.js';

const config = normalizeConfig({ printer_host: '10.0.0.5' });
const info = { type: 'Adventurer 3', name: 'Garage', serial: 'SN1', firmware: '1' };
const reading = (state, progress = 0) => ({
  state,
  file: 'cube.gx',
  progress,
  nozzle: { current: 200, target: 200 },
  bed: { current: 60, target: 60 },
});

function fakeClient(reads) {
  const queue = [...reads];
  return {
    readInfo: async () => info,
    readPrinter: async () => {
      const next = queue.shift();
      if (next instanceof Error) throw next;
      return next;
    },
  };
}

test('buildDevice publishes a valid device keyed on the serial number', async () => {
  const gladys = createFakeGladys();
  const printer = createPrinter(fakeClient([]));
  const device = await printer.buildDevice(gladys, config);
  assert.equal(device.external_id, gladys.externalIds('printer', 'SN1').device);
  assert.equal(device.name, 'Garage');
  await gladys.publishDiscoveredDevices([device]);
  for (const feature of device.features) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.name}.${key}`);
    }
  }
});

test('refresh publishes states and estimates the remaining time', async () => {
  const gladys = createFakeGladys();
  const printer = createPrinter(fakeClient([reading('printing', 10), reading('printing', 20)]));
  await printer.buildDevice(gladys, config);
  const t0 = 1_000_000;
  await printer.refresh(gladys, config, t0);
  const later = await printer.refresh(gladys, config, t0 + 10 * 60_000);
  assert.equal(later.remaining, 80); // 10 points in 10 min, 80 points left
  const states = gladys.fake.states;
  const ids = gladys.externalIds('printer', 'SN1');
  const last = (key) =>
    states.filter((s) => s.device_feature_external_id === ids.feature(key)).at(-1);
  assert.equal(last(FEATURE.REMAINING).state, 80);
  assert.equal(last(FEATURE.NOZZLE).state, 200);
  assert.equal(last(FEATURE.PROGRESS).state, 20);
});

test('triggers fire on the transitions only', async () => {
  const gladys = createFakeGladys();
  const printer = createPrinter(
    fakeClient([
      reading('ready'),
      reading('printing', 1),
      reading('paused', 2),
      reading('printing', 3),
      reading('completed', 100),
      reading('completed', 100),
      new Error('down'),
      new Error('still down'),
    ]),
  );
  await printer.buildDevice(gladys, config);
  for (let i = 0; i < 8; i += 1) {
    await printer.refresh(gladys, config, i * 60_000);
  }
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.key),
    [TRIGGERS.PRINT_STARTED, TRIGGERS.PRINT_FINISHED, TRIGGERS.PRINTER_OFFLINE],
  );
  const device = gladys.externalIds('printer', 'SN1').device;
  assert.equal(gladys.fake.sceneEvents[0].data.device, device);
  assert.equal(gladys.fake.sceneEvents[0].data.file, 'cube.gx');
  assert.equal(gladys.fake.states.at(-1).text, 'offline');
});

test('onPoll honours the refresh interval', async () => {
  const gladys = createFakeGladys();
  const printer = createPrinter(fakeClient([reading('ready'), reading('ready')]));
  await printer.buildDevice(gladys, config);
  const slow = { ...config, poll_frequency: 300 };
  assert.equal(await printer.onPoll(gladys, slow, 0), true);
  assert.equal(await printer.onPoll(gladys, slow, 60_000), false);
  assert.equal(await printer.onPoll(gladys, slow, 300_000), true);
});

test('snapshot never fires a scene event', async () => {
  const gladys = createFakeGladys();
  const printer = createPrinter(fakeClient([reading('completed', 100)]));
  await printer.buildDevice(gladys, config);
  await printer.snapshot(gladys, config);
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('refresh_printer reports an unreachable printer through its outputs', async () => {
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.refresh_printer(gladys, {
    config: normalizeConfig({ printer_host: '127.0.0.1', printer_port: 1 }),
  });
  assert.equal(outputs.reachable, false);
});

test('the widget asks for an address while no printer is known', async () => {
  const gladys = createFakeGladys();
  const content = await WIDGETS.printer_status.get(gladys, { settings: {}, config });
  assert.deepEqual(validateWidgetContent(content), []);
});
