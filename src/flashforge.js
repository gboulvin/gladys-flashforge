// -----------------------------------------------------------------------------
// Flashforge local client.
//
// FlashPrint-era printers (Adventurer, Finder, Guider, Creator...) answer a
// plain-text G-code protocol on TCP port 8899, on the home network: no cloud,
// no account. A session starts with `~M601 S1` (take control), then each
// command gets a reply ending with an `ok` line. Only read commands are used:
//   M115 identity, M105 temperatures, M27 print progress, M119 machine status.
// The parsers are pure functions so the tests never need a socket.
// -----------------------------------------------------------------------------

import net from 'node:net';

export const DEFAULT_PORT = 8899;
const TIMEOUT_MS = 5000;

/**
 * Run a few commands in one session and resolve their raw replies, in order.
 * @param {{ host: string, port?: number }} target
 * @param {string[]} commands e.g. ['M105', 'M27']
 */
export function runCommands({ host, port = DEFAULT_PORT }, commands, timeoutMs = TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const queue = ['M601 S1', ...commands];
    const replies = [];
    let buffer = '';
    const socket = net.createConnection({ host, port });
    const fail = (err) => {
      socket.destroy();
      reject(err);
    };
    socket.setTimeout(timeoutMs, () => fail(new Error(`Printer ${host} timed out`)));
    socket.setEncoding('utf8');
    socket.on('error', fail);
    socket.on('close', () => reject(new Error(`Printer ${host} closed the connection`)));
    const sendNext = () => socket.write(`~${queue[replies.length]}\r\n`);
    socket.on('connect', sendNext);
    socket.on('data', (chunk) => {
      buffer += chunk;
      if (!/(^|\n)ok\r?\n?$/.test(buffer)) {
        return;
      }
      replies.push(buffer);
      buffer = '';
      if (replies.length < queue.length) {
        sendNext();
        return;
      }
      socket.removeAllListeners('close');
      socket.end();
      resolve(replies.slice(1));
    });
  });
}

/** `Key: value` lines of a reply, as an object. */
function keyValues(reply) {
  const out = {};
  for (const line of reply.split(/\r?\n/)) {
    const match = line.match(/^\s*([^:]+?)\s*:\s*(.*?)\s*$/);
    if (match) {
      out[match[1]] = match[2];
    }
  }
  return out;
}

export function parseInfo(reply) {
  const kv = keyValues(reply);
  return {
    type: kv['Machine Type'] ?? null,
    name: kv['Machine Name'] ?? null,
    firmware: kv.Firmware ?? null,
    serial: kv.SN ?? kv['Serial Number'] ?? null,
  };
}

// "T0:210.5 /215.0 B:59.9 /60.0" (some firmwares: "T0:210/215 B:60/60").
export function parseTemperatures(reply) {
  const read = (tag) => {
    const match = reply.match(new RegExp(`${tag}:\\s*(-?[\\d.]+)\\s*/\\s*(-?[\\d.]+)`));
    return match ? { current: Number(match[1]), target: Number(match[2]) } : null;
  };
  return { nozzle: read('T0'), bed: read('B') };
}

// "SD printing byte 23/100" : bytes done / total, so a percentage.
export function parseProgress(reply) {
  const match = reply.match(/byte\s+(\d+)\s*\/\s*(\d+)/i);
  if (!match || Number(match[2]) === 0) {
    return 0;
  }
  return Math.min(100, Math.round((Number(match[1]) / Number(match[2])) * 100));
}

// Machine status as the printer words it, mapped to a small stable vocabulary.
export const PRINTER_STATES = {
  READY: 'ready',
  PRINTING: 'printing',
  PAUSED: 'paused',
  HEATING: 'heating',
  COMPLETED: 'completed',
  OFFLINE: 'offline',
  UNKNOWN: 'unknown',
};

export function parseStatus(reply) {
  const kv = keyValues(reply);
  const machine = (kv.MachineStatus ?? '').toUpperCase();
  const move = (kv.MoveMode ?? '').toUpperCase();
  let state = PRINTER_STATES.UNKNOWN;
  if (machine === 'READY') state = PRINTER_STATES.READY;
  else if (machine === 'BUILDING_FROM_SD') state = PRINTER_STATES.PRINTING;
  else if (machine === 'BUILDING_COMPLETED') state = PRINTER_STATES.COMPLETED;
  else if (machine === 'PAUSED' || move === 'PAUSED') state = PRINTER_STATES.PAUSED;
  else if (move === 'HEATING' || machine === 'HEATING') state = PRINTER_STATES.HEATING;
  return { state, file: kv.CurrentFile || null };
}

/** One full read of the printer: status, progress and temperatures. */
export async function readPrinter(target) {
  const [status, progress, temps] = await runCommands(target, ['M119', 'M27', 'M105']);
  return { ...parseStatus(status), progress: parseProgress(progress), ...parseTemperatures(temps) };
}

/** Identity of the printer (serial, model, firmware). */
export async function readInfo(target) {
  const [info] = await runCommands(target, ['M115']);
  return parseInfo(info);
}
