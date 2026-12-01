# Repository scripts

Put executable TypeScript entry points directly under `scripts/`. Each command handles its own arguments, output, and exit status.

Put importable modules under `scripts/src/`. For example, the formatter and validator share the requirements table reader. The validator also reads test declarations from each entry point’s associated test file.

Place each module's tests beside it in `scripts/src/` and use the same base name. For example, `requirement-files.test.ts` tests `requirement-files.ts`. The root Vitest `scripts` project discovers these tests.
