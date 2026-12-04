// -----------------------------------------------------------------------------
// Entry point of the Flashforge integration for Gladys.
//
// SDK wiring only: the printer logic lives in src/. The handlers are
// registered BEFORE connect(). The SDK reads GLADYS_HOST_API_URL,
// GLADYS_INTEGRATION_TOKEN and GLADYS_INTEGRATION_SELECTOR by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { ACTIONS } from './src/actions.js';
import { normalizeConfig } from './src/config.js';
import { printer } from './src/printer.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// Publish the printer when its address is known. An unreachable printer is not
// an error of the integration: nothing is published and the user is told.
async function publishPrinter() {
  if (!config.printer_host) {
    logger.info('No printer address configured yet');
    return false;
  }
  try {
    await gladys.publishDiscoveredDevices([await printer.buildDevice(gladys, config)]);
    return true;
  } catch (err) {
    logger.warn(`Printer not reachable at ${config.printer_host}: ${err.message}`);
    return false;
  }
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> looking for the printer');
  await publishPrinter();
});

gladys.onPoll(async (device) => {
  if (!printer.isIdentified() || device.external_id !== printer.deviceExternalId(gladys)) {
    return;
  }
  await printer.onPoll(gladys, config);
});

for (const [actionKey, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(actionKey, () => handler(gladys, { config }));
}

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await publishPrinter();
  refreshWidgets(gladys);
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    const reachable = await publishPrinter();
    refreshWidgets(gladys);
    await gladys.setConnectionStatus(
      reachable || !config.printer_host,
      reachable || !config.printer_host
        ? undefined
        : {
            en: 'The printer does not answer, check its IP address.',
            fr: "L'imprimante ne répond pas, vérifiez son adresse IP.",
            de: 'Der Drucker antwortet nicht, prüfen Sie die IP-Adresse.',
            es: 'La impresora no responde, compruebe su dirección IP.',
          },
    );
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, siehe Integrationsprotokolle.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Flashforge integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
