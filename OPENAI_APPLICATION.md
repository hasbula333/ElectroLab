# OpenAI Codex for Open Source application

Prepared for the maintainer of [ElectroLab](https://github.com/hasbula333/ElectroLab). Official form reviewed on 31 December 2026. Enter personal details directly into the form.

## Official form fields

| Field | Answer |
| --- | --- |
| First name | [Your actual first name] |
| Last name | [Your actual last name] |
| Email | [Email associated with your ChatGPT account] |
| Public profile URL | https://github.com/hasbula333 |
| Public repository URL | https://github.com/hasbula333/ElectroLab |
| Describe your role | Primary maintainer (confirm this accurately describes your ongoing role) |

The current form uses a primary/core maintainer choice and has no separate free-text project description. The following narrative is ready for an additional-information request or a future form field. Review the official [application](https://openai.com/form/codex-for-oss/) and [program terms](https://learn.chatgpt.com/docs/codex-for-oss-terms) before submission.

## Project description

ElectroLab is an early-stage public electrical engineering toolkit that makes preliminary electrical calculations and their assumptions accessible in Russian. It combines a cable-sizing calculator, 47 supplementary calculators, a source-linked cable reference library, a local project workspace with building templates and preliminary DIN rail layout, and reproducible PDF and CSV reports.

Its browser-based design allows users to perform calculations locally and work offline after initial caching. The 0.1.3 Beta TypeScript calculation core separates formulas from the interface and returns partial results when essential inputs or applicable normative data are missing. The project documents its formulas, source editions and limitations, validates numerical cases automatically, and clearly identifies outstanding protection checks and the need for independent engineering review.

## Maintainer role

I maintain ElectroLab and am responsible for its development, technical documentation, calculation logic, regression tests, GitHub Actions and release preparation. I want to make maintenance more sustainable and improve the quality and reviewability of contributions as the project develops.

## Public benefit

Students and early-career technicians can experiment with worked examples and see how voltage, current, length, temperature, and installation conditions affect results. Electricians and engineers can use the project for preliminary comparisons and documentation while retaining responsibility for verifying designs with applicable standards and manufacturer data. The offline-capable interface is especially useful where access to online tools or reliable connectivity is limited.

The public codebase gives contributors a transparent way to inspect formulas, reproduce results and identify mistakes. This is a focused domain tool with potential educational and practical value. Its current community and adoption are still developing; no usage, download, contributor, or institutional-adoption claims are made.

## Why Codex access would help

Six months of Codex access would allow me to spend more maintenance time on independently reproducible calculation tests, source traceability, code review, accessibility, dependency security and reliable offline releases. I would use Codex to draft and review changes, analyze regressions, strengthen CI, triage reported issues and make contribution workflows easier to follow.

The first priority is correctness. I plan to extend edge-case coverage and document each newly added normative data row with its edition, clause, source and applicability. I would also improve browser and mobile acceptance coverage, clarify partial results and prepare the project for independent engineering review. AI-generated changes and assumptions would remain subject to human review and evidence from appropriate engineering sources.

## Six-month work plan

| Period | Planned work |
| --- | --- |
| Month 1 | Improve issue triage, calculation regression cases and source traceability. |
| Months 2–3 | Strengthen bounded catalogue coverage and protection-check workflows, integrate specialist feedback where available. |
| Months 4–5 | Extend mobile/offline acceptance, accessibility and dependency review; improve bilingual contribution documentation. |
| Month 6 | Review accumulated regressions, document remaining limitations and prepare a tested release for maintainer approval. |

## Evidence and eligibility

- Repository and application: https://github.com/hasbula333/ElectroLab and https://hasbula333.github.io/ElectroLab/
- Maintainer evidence: public commit and pull request history; repository administration and current role should be verified by the applicant.
- Technical evidence: [calculation audit](MODULE_AUDIT.md), [sources](SOURCES.md), [formulas](FORMULAS.md), [test report](TEST_REPORT.md), [CI](.github/workflows/ci.yml) and [roadmap](NEXT_STEPS.md).
- License: the maintainer has authorized MIT licensing of original project code and documentation. Confirm LICENSE is on the public default branch before applying.
- Selection: the official program considers maintenance activity, project usage, ecosystem significance and maintainer role. ElectroLab is an early-stage project with a focused public-interest use case. Broad adoption has not been established.

Official references: [program overview](https://developers.openai.com/community/codex-for-oss), [application](https://openai.com/form/codex-for-oss/), [terms](https://learn.chatgpt.com/docs/codex-for-oss-terms). Selected maintainers may receive six months of ChatGPT Pro with Codex, conditional security access and additional API credits subject to review. Selection and benefits are discretionary.

## Before submitting

Confirm the public profile and default-branch license; review the exact role and personal fields. Read and accept the current terms directly on the official form. No submission has been made from this repository.
