# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.2] - 2026-12-26

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

### Fixed

- Memory growth: date formatters are now built once and reused instead of at every call.

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-16

### Added

- First version of the Mijndomein Energie integration, created from the Gladys JavaScript template.
- Dynamic contract device: electricity price now, next hour, average, lowest and highest of the day (€/kWh) and gas price now (€/m³), read from the hourly EnergyZero prices (cloud, Netherlands only).
- Scene triggers `price_threshold_crossed` and `tomorrow_prices_available`.
- Scene actions `refresh_prices` and `find_cheapest_window`.
- Dashboard widget `energy_prices`: hourly curve, live prices, cheapest and priciest hour, refresh button.
- Configuration: prices with or without VAT, cheap price threshold, refresh interval; "Test the price service" button.
- Manifest and documentation in English, French, German and Spanish.

### Changed

- The SDK `@gladysassistant/integration-sdk` is already at its latest version (0.16.1).

### Removed

- The demo devices, the Open-Meteo weather example, and the demo triggers, actions and widget of the template.

[Unreleased]: https://github.com/gboulvin/gladys-mijndomein-energie/compare/v1.1.2...HEAD
[1.1.2]: https://github.com/gboulvin/gladys-mijndomein-energie/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/gboulvin/gladys-mijndomein-energie/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-mijndomein-energie/releases/tag/v1.1.0
