// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): a declarative content the core renders.
//
//   - get(gladys, { language, config }): the content, registered with
//     `gladys.onWidgetGet(key, ...)`;
//   - action(gladys, { actionKey, params, config }): a tapped `button`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import {
  describePrices,
  dynamicContract,
  getFreshPrices,
  refreshPrices,
} from './devices/dynamicContract.js';
import { currentSlot, slotsOfDay } from './prices.js';
import { HOUR_MS, formatTime } from './time.js';
import { text } from './i18n.js';

const logger = createLogger({ name: 'widgets' });

export const ENERGY_PRICES_WIDGET = 'energy_prices';
const ACTIONS = { REFRESH: 'refresh' };

// The widget is read at most every 5 minutes: prices move once an hour.
const TTL_SECONDS = 300;

export const WIDGETS = {
  [ENERGY_PRICES_WIDGET]: {
    async get(gladys, { language = 'en', config }) {
      logger.debug(`onWidgetGet <- ${ENERGY_PRICES_WIDGET}`);
      const now = new Date();
      const feature = (key) => dynamicContract.featureExternalId(gladys, key);
      const components = [];

      let prices = null;
      try {
        prices = await getFreshPrices(gladys, config, HOUR_MS, now);
      } catch (err) {
        logger.warn(`Prices unavailable for the widget: ${err.message}`);
      }

      if (prices) {
        const points = [
          ...slotsOfDay(prices.electricity, now, 0),
          ...slotsOfDay(prices.electricity, now, 1),
        ];
        components.push({
          type: 'chart',
          chart_type: 'stepline',
          title: text(
            'Electricity price',
            "Prix de l'électricité",
            'Strompreis',
            'Precio de la electricidad',
          ),
          unit: '€/kWh',
          now_marker: true,
          series: [
            {
              name: text('Electricity', 'Électricité', 'Strom', 'Electricidad'),
              points: points.map((slot) => ({ t: slot.start.toISOString(), v: slot.price })),
            },
          ],
        });
      }

      // Device-bound tiles are live: they follow the published states.
      components.push(
        {
          type: 'value',
          label: text('Now', 'Maintenant', 'Jetzt', 'Ahora'),
          icon: 'zap',
          device_feature: feature('electricity-now'),
        },
        {
          type: 'value',
          label: text('Next hour', 'Heure suivante', 'Nächste Stunde', 'Próxima hora'),
          icon: 'clock',
          device_feature: feature('electricity-next'),
        },
        {
          type: 'value',
          label: text('Gas', 'Gaz', 'Gas', 'Gas'),
          icon: 'flame',
          device_feature: feature('gas-now'),
        },
      );

      if (prices) {
        const known = describePrices(prices, now);
        const items = [];
        if (known.today) {
          const when = (slot) => formatTime(slot.start, language);
          items.push(
            {
              label: text(
                'Cheapest hour today',
                'Heure la moins chère',
                'Günstigste Stunde heute',
                'Hora más barata hoy',
              ),
              icon: 'trending-down',
              value: `${when(known.today.min)} · ${known.today.min.price.toFixed(3)} €`,
              color: WIDGET_COLORS.SUCCESS,
            },
            {
              label: text(
                'Priciest hour today',
                'Heure la plus chère',
                'Teuerste Stunde heute',
                'Hora más cara hoy',
              ),
              icon: 'trending-up',
              value: `${when(known.today.max)} · ${known.today.max.price.toFixed(3)} €`,
              color: WIDGET_COLORS.DANGER,
            },
          );
        }
        const slot = currentSlot(prices.electricity, now);
        if (slot && known.today) {
          const cheap = slot.price <= known.today.average;
          items.push({
            label: text(
              'Now vs. average',
              'Maintenant / moyenne',
              'Jetzt / Durchschnitt',
              'Ahora / media',
            ),
            icon: 'activity',
            value: cheap
              ? text('Below average', 'Sous la moyenne', 'Unter dem Durchschnitt', 'Bajo la media')
              : text(
                  'Above average',
                  'Au-dessus de la moyenne',
                  'Über dem Durchschnitt',
                  'Sobre la media',
                ),
            color: cheap ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.WARNING,
          });
        }
        if (items.length > 0) components.push({ type: 'status', items });
      } else {
        components.push({
          type: 'status',
          items: [
            {
              label: text('Price service', 'Service de prix', 'Preisdienst', 'Servicio de precios'),
              icon: 'wifi-off',
              value: text('Unreachable', 'Injoignable', 'Nicht erreichbar', 'Inaccesible'),
              color: WIDGET_COLORS.DANGER,
            },
          ],
        });
      }

      components.push({
        type: 'button',
        label: text('Refresh', 'Actualiser', 'Aktualisieren', 'Actualizar'),
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH },
      });

      return { ttl_seconds: TTL_SECONDS, components };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${ENERGY_PRICES_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await refreshPrices(gladys, config);
        return text(
          'Prices updated',
          'Prix mis à jour',
          'Preise aktualisiert',
          'Precios actualizados',
        );
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/**
 * Ask the core to re-pull every widget now instead of waiting for the TTL
 * (rate-limited core-side, dropped while disconnected).
 */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
