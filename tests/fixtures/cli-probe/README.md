# CLI launcher black-box fixture — MOCK

`mock-uni.ts` only records arguments, working directory, Node executable and environment, then exits with a requested code. It is not DCloud's compiler and must never be reported as official H5, UTS or cross-platform compilation evidence.

`tests/unit/cli.test.ts` copies the real `scripts/uni.ts` into a unique temporary repository under `.scratch/`, creates a minimal mock package exposing the official CLI path, and invokes the copied wrapper as a separate process. Both the repository and caller directories contain spaces. No root package, dependency or application source is changed.

From the repository root, use the same Node 24 runtime as the project:

```powershell
node --test tests/unit/cli.test.ts
```

Every test removes only its own `mkdtemp` directory after confirming it remains inside this fixture's `.scratch/` root. Shell-looking arguments are harmless strings containing an `echo` marker; they must arrive unchanged and must not create the marker file.

Windows process termination does not expose POSIX signal forwarding in the same way as Unix. The wrapper's real cancellation behavior needs a separate supported-platform/process test; these mocks do not assert that a killed Windows process received SIGINT/SIGTERM.
