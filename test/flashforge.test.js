import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import {
  parseInfo,
  parseProgress,
  parseStatus,
  parseTemperatures,
  readPrinter,
} from '../src/flashforge.js';

test('parseInfo reads the identity', () => {
  const info = parseInfo(
    'CMD M115 Received.\r\nMachine Type: Flashforge Adventurer 3\r\nMachine Name: Garage\r\nFirmware: v1.3.0\r\nSN: SNMOMC9900728\r\nok\r\n',
  );
  assert.deepEqual(info, {
    type: 'Flashforge Adventurer 3',
    name: 'Garage',
    firmware: 'v1.3.0',
    serial: 'SNMOMC9900728',
  });
});

test('parseTemperatures reads nozzle and bed', () => {
  assert.deepEqual(
    parseTemperatures('CMD M105 Received.\r\nT0:210.5 /215.0 B:59.9 /60.0\r\nok\r\n'),
    {
      nozzle: { current: 210.5, target: 215 },
      bed: { current: 59.9, target: 60 },
    },
  );
  assert.deepEqual(parseTemperatures('nothing'), { nozzle: null, bed: null });
});

test('parseProgress turns bytes into a percentage', () => {
  assert.equal(parseProgress('SD printing byte 25/200\r\nok'), 13);
  assert.equal(parseProgress('SD printing byte 0/0\r\nok'), 0);
});

test('parseStatus maps the machine status', () => {
  const reply = (status, move = 'WAIT_ON_TOOL') =>
    `Status: S:1\r\nMachineStatus: ${status}\r\nMoveMode: ${move}\r\nCurrentFile: cube.gx\r\nok\r\n`;
  assert.deepEqual(parseStatus(reply('BUILDING_FROM_SD', 'MOVING')), {
    state: 'printing',
    file: 'cube.gx',
  });
  assert.equal(parseStatus(reply('READY', 'READY')).state, 'ready');
  assert.equal(parseStatus(reply('BUILDING_COMPLETED')).state, 'completed');
  assert.equal(parseStatus(reply('PAUSED')).state, 'paused');
  assert.equal(parseStatus(reply('WEIRD')).state, 'unknown');
});

test('readPrinter talks the protocol to a local server', async () => {
  const answers = {
    M601: 'CMD M601 Received.\r\nControl Success.\r\nok\r\n',
    M119: 'CMD M119 Received.\r\nMachineStatus: BUILDING_FROM_SD\r\nMoveMode: MOVING\r\nCurrentFile: a.gx\r\nok\r\n',
    M27: 'CMD M27 Received.\r\nSD printing byte 50/100\r\nok\r\n',
    M105: 'CMD M105 Received.\r\nT0:200.0 /200.0 B:60.0 /60.0\r\nok\r\n',
  };
  const received = [];
  const server = net.createServer((socket) => {
    socket.on('data', (data) => {
      const cmd = data.toString().trim().slice(1).split(' ')[0];
      received.push(cmd);
      socket.write(answers[cmd]);
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const read = await readPrinter({ host: '127.0.0.1', port: server.address().port });
    assert.deepEqual(received, ['M601', 'M119', 'M27', 'M105']);
    assert.equal(read.state, 'printing');
    assert.equal(read.progress, 50);
    assert.equal(read.nozzle.current, 200);
    assert.equal(read.file, 'a.gx');
  } finally {
    server.close();
  }
});

test('readPrinter rejects when nothing listens', async () => {
  await assert.rejects(readPrinter({ host: '127.0.0.1', port: 1 }));
});
