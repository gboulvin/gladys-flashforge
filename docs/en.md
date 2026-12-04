# Flashforge

Follow your Flashforge 3D printer from Gladys: status, print progress, nozzle and bed temperatures and the estimated remaining time. Everything stays on your home network: no cloud, no account.

## Setup

1. Give the printer a fixed IP address (router settings) and note it.
2. Open the integration settings in Gladys and enter the **printer IP address** (port 8899 by default).
3. Press **Test the connection**, then add the printer from the discovery screen.

The printer is read at the interval you choose (one minute minimum). Compatible with the printers speaking the FlashPrint network protocol (Adventurer, Finder, Guider...).

## Devices

One device per printer with: status (ready, printing, paused, heating, completed, offline), progress (%), nozzle temperature, bed temperature and remaining time (minutes, estimated from the pace of the print).

## Scenes and dashboards

- Triggers: **Print started**, **Print finished** (variable: file name) and **Printer unreachable**.
- Action: **Read the printer now**, with status, progress and temperatures as outputs.
- Widget: **3D printer**, with live tiles and a refresh button.
