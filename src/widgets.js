// -----------------------------------------------------------------------------
// Dashboard widget: the printer at a glance. Live tiles are bound to the device
// features (they follow the published states), a status row shows what only the
// integration knows, a button reads the printer right away.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { PRINTER_STATES } from './flashforge.js';
import { FEATURE, printer } from './printer.js';

const logger = createLogger({ name: 'widgets' });

export const PRINTER_STATUS_WIDGET = 'printer_status';
const ACTIONS = { REFRESH: 'refresh' };

const STATE_STATUS = {
  [PRINTER_STATES.READY]: {
    value: { en: 'Ready', fr: 'Prête', de: 'Bereit', es: 'Lista' },
    color: WIDGET_COLORS.SUCCESS,
  },
  [PRINTER_STATES.PRINTING]: {
    value: { en: 'Printing', fr: 'Impression', de: 'Druckt', es: 'Imprimiendo' },
    color: WIDGET_COLORS.INFO,
  },
  [PRINTER_STATES.PAUSED]: {
    value: { en: 'Paused', fr: 'En pause', de: 'Pausiert', es: 'En pausa' },
    color: WIDGET_COLORS.WARNING,
  },
  [PRINTER_STATES.HEATING]: {
    value: { en: 'Heating', fr: 'Chauffe', de: 'Heizt auf', es: 'Calentando' },
    color: WIDGET_COLORS.WARNING,
  },
  [PRINTER_STATES.COMPLETED]: {
    value: {
      en: 'Print finished',
      fr: 'Impression terminée',
      de: 'Druck fertig',
      es: 'Impresión terminada',
    },
    color: WIDGET_COLORS.SUCCESS,
  },
  [PRINTER_STATES.OFFLINE]: {
    value: { en: 'Unreachable', fr: 'Injoignable', de: 'Nicht erreichbar', es: 'Inaccesible' },
    color: WIDGET_COLORS.DANGER,
  },
  [PRINTER_STATES.UNKNOWN]: {
    value: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },
    color: WIDGET_COLORS.NEUTRAL,
  },
};

export const WIDGETS = {
  [PRINTER_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${PRINTER_STATUS_WIDGET}`);
      if (!printer.isIdentified()) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: {
                en: 'No printer yet: set its IP address in the integration settings.',
                fr: "Pas d'imprimante : renseignez son adresse IP dans la configuration.",
                de: 'Noch kein Drucker: IP-Adresse in den Einstellungen eintragen.',
                es: 'Aún no hay impresora: indique su IP en la configuración.',
              },
            },
          ],
        };
      }
      const tile = (key, label, icon) => ({
        type: 'value',
        label,
        icon,
        device_feature: printer.featureExternalId(gladys, key),
      });
      const last = printer.last();
      const status = STATE_STATUS[last?.state ?? PRINTER_STATES.OFFLINE];
      return {
        ttl_seconds: 60,
        components: [
          {
            type: 'status',
            items: [
              {
                label: { en: 'Printer', fr: 'Imprimante', de: 'Drucker', es: 'Impresora' },
                icon: 'printer',
                value: status.value,
                color: status.color,
              },
              {
                label: { en: 'Address', fr: 'Adresse', de: 'Adresse', es: 'Dirección' },
                icon: 'wifi',
                value: `${config.printer_host}:${config.printer_port}`,
                color: WIDGET_COLORS.NEUTRAL,
              },
            ],
          },
          tile(
            FEATURE.PROGRESS,
            { en: 'Progress', fr: 'Progression', de: 'Fortschritt', es: 'Progreso' },
            'activity',
          ),
          tile(
            FEATURE.REMAINING,
            { en: 'Remaining time', fr: 'Temps restant', de: 'Restzeit', es: 'Tiempo restante' },
            'clock',
          ),
          tile(
            FEATURE.NOZZLE,
            { en: 'Nozzle', fr: 'Buse', de: 'Düse', es: 'Boquilla' },
            'thermometer',
          ),
          tile(
            FEATURE.BED,
            { en: 'Bed', fr: 'Plateau', de: 'Druckbett', es: 'Cama' },
            'thermometer',
          ),
          {
            type: 'button',
            label: {
              en: 'Refresh now',
              fr: 'Rafraîchir',
              de: 'Jetzt aktualisieren',
              es: 'Actualizar ahora',
            },
            icon: 'refresh-cw',
            style: 'secondary',
            action: { key: ACTIONS.REFRESH },
          },
        ],
      };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${PRINTER_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await printer.snapshot(gladys, config);
        return {
          en: 'Printer read.',
          fr: 'Imprimante lue.',
          de: 'Drucker gelesen.',
          es: 'Impresora leída.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull the widgets now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
