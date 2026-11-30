# Repository scripts

Put executable TypeScript entry points directly under `scripts/`. Each command handles its own arguments, output, and exit status.

Put importable modules under `scripts/src/`. Commands can share file readers and parsers there while keeping their validation rules separate. For example, `requirements:check` checks ID uniqueness across the repository. `requirements:coverage` compares one package's requirements with its Vitest report.

Test files (`*.test.ts`) can live directly under `scripts/`. The root Vitest `scripts` project discovers them.
