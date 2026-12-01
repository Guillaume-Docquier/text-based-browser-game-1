# Repository scripts

Put executable TypeScript entry points directly under `scripts/`. Each command handles its own arguments, output, and exit status.

Put importable modules under `scripts/src/`. Commands can share file readers and parsers there while keeping their validation rules separate. For example, `requirements:validate` checks ID uniqueness across the repository. `requirements:coverage` compares one package's requirements with its Vitest report.

Place each module's tests beside it in `scripts/src/` and use the same base name. For example, `requirement-files.test.ts` tests `requirement-files.ts`. The root Vitest `scripts` project discovers these tests.
