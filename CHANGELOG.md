# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-04

### Added

- First version of the Flashforge integration, created from the Gladys JavaScript template.
- Local reading of a Flashforge printer (TCP 8899): status, progress, nozzle and bed temperatures, estimated remaining time.
- Scene triggers `print_started`, `print_finished` and `printer_offline`; scene action `refresh_printer`; dashboard widget `printer_status`; "Test the connection" button.
- Descriptions and texts in English, French, German and Spanish.

### Changed

- The SDK `@gladysassistant/integration-sdk` is at its latest version (0.16.1).

### Removed

- The template demo devices, the Open-Meteo example and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-flashforge/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-flashforge/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-flashforge/releases/tag/v1.1.0
