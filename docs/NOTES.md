# Notes

Contradictions between the plan and the requirements, sources, and decisions taken during implementation.

## Colour tokens (P1.1)

Contrast checked with the WCAG formula. Light-theme `--status-learning` `#b7791f` was only 3.4:1 on white, so it is `#93600f` (≥ 4.6:1 on all surfaces). Light `--status-mastered` changed from `#2e7d4f` to `#286e45` to stay ≥ 4.5:1 on `--surface-2`. All other plan colours pass as given. Added helper tokens `--border-strong`, `--accent-soft`, `--danger-contrast`, `--overlay`.
