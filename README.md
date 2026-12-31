# ElectroLab

[Русская версия](README.ru.md) · [Live application (Russian)](https://hasbula333.github.io/ElectroLab/) · [Report an issue](https://github.com/hasbula333/ElectroLab/issues/new/choose)

![CI](https://github.com/hasbula333/ElectroLab/actions/workflows/ci.yml/badge.svg) ![License: MIT](https://img.shields.io/badge/license-MIT-blue) ![Node.js 24](https://img.shields.io/badge/Node.js-24-green)

ElectroLab is a free, browser-based electrical engineering toolkit for preliminary calculations, learning and documented technical comparisons. It combines a cable-sizing calculator, 47 supplementary calculators, a cable reference library and a local project workspace in a Russian-language progressive web app (PWA).

The 0.1.3 Beta development version is intended for students, electricians, technicians and engineers who need reproducible calculations, including in places with limited connectivity. The application exposes assumptions and missing data and keeps calculation history on the user's device.

> **Engineering scope:** results are preliminary. Confirm the applicable standards, manufacturer documentation, installation conditions and protective devices with a qualified professional before using results in a real installation. Short-circuit protection, disconnection, and other site-specific requirements need separate verification. The embedded catalogue covers selected Russian low-voltage installation scenarios.

## Features

- Cable sizing and voltage-drop, loss and current calculations for DC, single-phase AC and balanced three-phase AC, with automatic and professional input modes.
- Source-linked cable data for a limited set of PVC installation methods (C, B2, A2), selected manufacturer profiles, and user-supplied data for other conditions. Generic DC profiles are limited to 12, 24 and 48 V; AC profiles cover selected 220/230 V and 380/400 V circuits.
- 47 additional calculators across cables, electrical protection, equipment, low-voltage circuits and general electrical mathematics, including guided workflows for domestic loads, LED strips, voltage-drop estimates and equipment nameplate data.
- Searchable reference library spanning 12 cable families, with links to the corresponding applicable profiles.
- Project workspace with templates for common buildings, floors, rooms, circuits, devices, phase-load estimates, preliminary quantities and costs, and a DIN rail layout based on entered dimensions.
- Local history, side-by-side comparison, favorites, light/dark/system themes, shareable calculation links, PDF, CSV and print.
- Installable PWA with offline operation after the production asset cache is ready.

## Screenshots

Current 0.1.3 Beta build with illustrative inputs.

![Desktop cable calculator with input and preliminary results](docs/screenshots/cable-calculator.png)

| Calculator library | Mobile layout |
| --- | --- |
| ![Searchable calculator library](docs/screenshots/calculator-library.png) | ![Mobile cable calculator](docs/screenshots/mobile.png) |

## Getting started

Requires Node.js 24 (see [.nvmrc](.nvmrc)) and npm.

```sh
git clone https://github.com/hasbula333/ElectroLab.git
cd ElectroLab
npm ci
npm run dev
```

Open the local address printed by Vite. To test the production PWA:

```sh
npm run build
npm run preview
```

Open the preview on a loopback address or HTTPS. Wait for “Доступно офлайн” (available offline). Use the browser's install option on desktop/Android where supported, or Safari's Share → Add to Home Screen on iOS/iPadOS.

## Usage

1. Open **Подбор сечения** (cable sizing) and choose DC, single-phase or balanced three-phase AC.
2. Enter voltage, current or power, one-way route length and conductor material. For power input, confirm power factor and efficiency as applicable.
3. Select the applicable installation geometry and confirm the displayed conditions for automatic sizing. For an unsupported scenario, switch to professional mode and select a matching cable profile or supply verified manufacturer data.
4. Inspect the heat, voltage deviation, minimum-section and protection checks. A candidate based on available data leaves any unconfirmed checks open. The AC Annex G estimate requires actual AC cable parameters for confirmation.
5. Use the calculator library for individual formulas and protection checks, or save a case for comparison and export a report.

Calculation links contain input values in the URL fragment. Share links and exported documents only with intended recipients. Clearing browser storage removes local history and projects.

## Architecture

| Area | Responsibility |
| --- | --- |
| [src/engineering](src/engineering/) | Browser-independent TypeScript cable calculations, electrical formulas and bounded catalogue data |
| [src/modules](src/modules/) | 47 calculator definitions, shared input validation and example cases |
| [src/reference](src/reference/) | Cable library and profile handoff |
| [src/projects](src/projects/) | Local project model, templates, group loads, DIN rail layout and preliminary estimates |
| [src/storage](src/storage/), [src/reports](src/reports/) | IndexedDB persistence and local PDF/CSV/share output |
| [src/pwa](src/pwa/), [scripts](scripts/) | Versioned offline asset caching and production service worker |

The React/TypeScript UI uses Vite, Tailwind CSS, Recharts and pdf-lib. The static application uses no application server or required account to calculate.

## Quality checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
```

Vitest covers calculation examples, boundary conditions, catalogue applicability, project data, reports and the service worker build. Playwright exercises the production build under the GitHub Pages subpath at desktop, tablet and phone sizes, including offline use and all 47 supplementary routes. Set `ELECTROLAB_CHROMIUM` to the path to a local Chromium-compatible browser if needed.

The [CI workflow](.github/workflows/ci.yml) runs these checks on pull requests and pushes to main. GitHub Pages deployment uses a separate manual [workflow](.github/workflows/pages.yml).

## Engineering documentation

- [Sources and scope](SOURCES.md)
- [Formulas and limitations](FORMULAS.md)
- [Audit of 47 supplementary calculators](MODULE_AUDIT.md)
- [Test results](TEST_REPORT.md)
- [Development progress](PROGRESS.md) and [roadmap](NEXT_STEPS.md)

The data catalogue remains deliberately limited. Independent engineering review and physical Android/iOS acceptance are outstanding.

## Contributing and license

Contributions are welcome, especially independently reproducible test cases, source-backed formula corrections, accessibility fixes and documentation. See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md).

Original ElectroLab code and project documentation are offered under the [MIT License](LICENSE). Bundled third-party assets and dependencies retain their respective licenses, including the [DejaVu font license](public/DejaVu-LICENSE.txt). References to standards and manufacturer documentation remain subject to applicable rights.
