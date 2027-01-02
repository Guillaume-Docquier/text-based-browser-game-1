# API slice tests

- The router is the strict testing boundary for API vertical slices. Exercise each slice through the API client, covering the real router, use case, and production repository together.
- Never write repository tests or controller/use-case tests for these slices.
- Never implement test repositories, including repositories that insert or modify game state solely for test setup.
- Integration tests must set up and observe game state through the API. Create and start games with the test client, then use Readiness or advance the test clock to process turns. Use a fixed galaxy seed for deterministic scenarios.

For a suspected API bug, look for a request or sequence of requests that reaches the state and exposes the failure. If validation rejects the input, that rejection is the observable behavior to test when it matters. An input combination that the API prevents is insufficient reason for an internal regression test. Keep test scenarios within the existing API. Do not call a controller or repository to bypass it or add an endpoint solely for test setup.

## Test organization

Keep one integration test file per route. Name it `<router>.router.<route>.integration.test.ts`, using the procedure name declared in `<router>.router.ts`. Do not create separate files for command variants, game mechanics or scenarios that span routes.

Place each test with the route whose behavior it verifies. A test can call other routes or run Turn Processing to set up the scenario or observe the result. If the behavior belongs to another module, test it at that module's boundary.
