# Contributing to ElectroLab

Thank you for helping make electrical calculations more reproducible and accessible. Contributions in English or Russian are welcome.

## Getting started

Use Node.js 24, fork the repository, create a focused branch, run `npm ci` and start the application with `npm run dev`. Read [AGENTS.md](AGENTS.md), [PLANS.md](PLANS.md), [PROGRESS.md](PROGRESS.md), [SOURCES.md](SOURCES.md), [FORMULAS.md](FORMULAS.md) and [NEXT_STEPS.md](NEXT_STEPS.md) before modifying a calculation or its interface.

## Calculation changes

- Keep calculation functions independent of browser APIs. State units, assumptions, input ranges and the electrical model.
- For every new normative value, identify the issuing organization, document number, edition/amendments, clause or table, source link and exact applicability. Use only material you are permitted to redistribute.
- Include an independently calculated example, a relevant edge case, and the expected result with units. Synthetic examples must be labeled as such.
- Preserve partial results and explicit pending checks when inputs or applicable data are unavailable.
- Use preliminary-result wording. Site-specific installation and protection requirements must be independently reviewed.

Do not include customer data, credentials, proprietary standards copies, or real installation records in issues, fixtures or screenshots.

## Before opening a pull request

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run e2e
```

Describe the problem, changed behavior, test evidence and any engineering limitations. For UI changes attach screenshots at relevant viewport sizes. Update the affected engineering documentation and progress/test report.

Pull requests are reviewed before merge. Submitting a contribution means you have permission to contribute it under the project's [MIT license](LICENSE), with attribution and applicable third-party terms preserved.
