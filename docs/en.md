# Mijndomein Energie

Dynamic electricity and gas prices of your Mijndomein Energie contract, in Gladys. For customers in the Netherlands.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Mijndomein Energie** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

No account is needed: the hourly prices are read from the public EnergyZero price service (cloud), the one Mijndomein Energie dynamic contracts rely on. The prices are indicative market prices: your bill remains the reference.

- **Prices include VAT**: with VAT (BTW), as on your bill, or raw market prices.
- **Cheap price threshold (€/kWh)**: electricity is cheap under this price (default 0.10).
- **Refresh interval (s)**: how often prices are read (default 900, minimum 300).
- **Test the price service** button: checks the connection and shows the current price.

## Usage

In the Discovery tab, add the **Mijndomein Energie** device. It has six sensors (euro, with history): electricity now, next hour, average / lowest / highest of the day (€/kWh) and gas now (€/m³). Tomorrow's prices come out in the afternoon.

## Scenes and dashboards

**Triggers**

- _Electricity price crossed the threshold_: fires when the price goes under (becomes cheap) or over your threshold. Filter on the direction. Variables: `direction`, `price`, `threshold`.
- _Tomorrow's prices are available_: fires once a day when tomorrow's prices are published. Variables: `average`, `lowest`, `highest`.

**Actions**

- _Refresh the energy prices_: reads the prices now. Outputs: `electricity_price`, `average_price`, `gas_price`.
- _Find the cheapest hours_: finds the cheapest run of consecutive hours (duration, start within N hours). Outputs: `found`, `start`, `starts_in_minutes`, `average_price`, `saving_vs_now`.

**Widget**: _Energy prices_ shows the hourly curve of today and tomorrow, the live prices (now, next hour, gas), the cheapest and priciest hour and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-mijndomein-energie/issues).
