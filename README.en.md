# Taixu

[中文](README.md) | English

Taixu is a statically typed language (source files `.tx`) designed for humans and AI agents working together. The compiler,
reference-counting runtime, assembler, linker, formatter and the LSP / DAP / MCP servers are all written in Taixu and fully
self-hosted. They emit PE / ELF / Mach-O executables directly, so neither development nor builds need a C compiler, an external
assembler or a linker.

> **0.3.0-beta.4 is the fourth public beta.** Generated code is much faster, and two bugs that could silently produce wrong
> results are fixed, so rebuild your programs after upgrading. New: DEFLATE compression and PNG encoding, resumable downloads,
> a declarative UI tree and anti-aliased shapes. See the release notes on the
> [Releases](https://github.com/yockii/taixu-lang/releases) page.
> A beta may still have bugs, crashes or wrong results. We keep backward compatibility wherever we can: existing programs keep
> compiling in new versions, and when a change is unavoidable the compiler reports it with a fix (see the
> [compatibility policy](docs/compatibility.md), in Chinese). Please report problems in [Issues](https://github.com/yockii/taixu-lang/issues).
>
> This README is the only document in English so far. The tutorial, language specification and AI guide are in Chinese, and so
> is the text of compiler diagnostics, `taixu explain` and the command-line help. Diagnostic codes and names such as
> `3002 [sema:type_mismatch]` are stable English identifiers.

## Platforms

| Platform | Package |
|---|---|
| Windows x86_64 | `taixu-0.3.0-beta.4-x86_64-windows.zip` |
| Linux x86_64 | `taixu-0.3.0-beta.4-x86_64-linux.tar.gz` |
| macOS x86_64 (13 or later) | `taixu-0.3.0-beta.4-x86_64-macos.tar.gz` |
| macOS arm64 (Apple silicon, 13 or later) | `taixu-0.3.0-beta.4-aarch64-macos.tar.gz` |

The compiler targets eight platforms: Windows x86_64 / arm64 (arm64 is a preview, not fully verified on real
hardware), Linux x86_64 / arm64 / LoongArch64 / RISC-V 64 and macOS x86_64 / arm64. Pick one with `--target=<triple>`, for example `--target=aarch64-linux`. Windows x86_64, Linux x86_64 and
macOS arm64 run the full host gate; for the other targets, cross builds, structural checks and real execution are verified and
recorded separately.

## Install

Download the package for your platform from [Releases](https://github.com/yockii/taixu-lang/releases) and unpack it. There is
no installer:

```text
taixu-<version>-<platform>/
  taixu (taixu.exe on Windows)
  stdlib/      standard library (found automatically next to the executable)
  gui/         optional GUI library (sources, fonts and docs, found automatically)
  examples/    samples
  docs/        tutorial, language specification and AI guide
  skill/       skill package for AI agents (the distributable form of the language guide)
```

Add the directory to `PATH` and run `taixu --version`. `SHA256SUMS` lets you check the download.

- **macOS**: the executable is ad-hoc signed and not notarized. A package downloaded through a browser is blocked on first
  run; run `xattr -dr com.apple.quarantine .` in the unpacked directory first (downloads made with `curl` are not affected).
- **Windows**: the executable is unsigned, so SmartScreen may warn about an unknown publisher; choose "Run anyway".

## Quick start

```sh
taixu init hello-app             # creates hello-app/ with main.tx and pkg.tx (library skeleton: taixu init library <name>)
cd hello-app
taixu run main.tx                # compile into a temporary directory and run
taixu build main.tx --out build                        # standalone executable
taixu build main.tx --target=linux --out build-linux   # cross compile
taixu test main.tx --leak-check  # run the file's test blocks and check for reference cycles and leaks
taixu fmt --check main.tx        # format check (--write formats in place)
```

A minimal program (put it in `main.tx` to run and test it):

```tx
import { join } from "std/string";

function greet(names: List<string>): string {
    return "Hello, " + join(names, " and ");
}

export function main(args: []string): int {
    const names: List<string> = listNew();
    listPush(names, "Taixu");
    listPush(names, "world");
    print(greet(names));
    return 0;
}

test "greet" {
    const one: List<string> = listNew();
    listPush(one, "Taixu");
    assert(greet(one) == "Hello, Taixu", "greet");
}
```

### The language in brief

- **Values and references.** Structs, arrays and strings are values; `new T { ... }` makes a reference-counted heap object of
  type `Ref<T>`. No garbage collector and no manual `free`: the runtime frees an object when its last reference goes away, and
  `taixu test --leak-check` reports cycles.
- **Errors are values.** A function that can fail returns `T | Error`. Handle the error with `catch`, give a default with
  `catch value`, or pass it up with a postfix `?`. `T?` is an optional value; `??` supplies a default. Out-of-range indexing
  and arithmetic overflow are programming errors and stop the program with a diagnostic code instead of corrupting memory.
- **Modules.** `import { a, b } from "std/json";`. Standard library paths start with `std/`, the bundled GUI library with
  `gui/`, local files with `./`, and third-party packages with a host path such as `github.com/user/lib` (resolved through the
  project's `pkg.tx`; package support is a preview and its format may still change).
- **Concurrency.** `async` functions and `await` run on a single-threaded scheduler. `threadSpawn` starts an OS thread with
  its own object graph: captures are deep-copied in and the result is deep-copied back; only `Shared<T>` and `Atomic<int>`
  are visible to both sides.
- **Tests live next to the code.** `test "name" { ... }` blocks are compiled only by `taixu test`.
- **One way to format.** `taixu fmt` has no style options; the compiler and the language server use the same parser.

Every diagnostic has a code. `taixu explain <code>` prints what it means and how to fix it (in Chinese for now), and
`taixu changes --format=json` lists toolchain changes with machine-readable before/after rewrites.

### Networking

```tx
import { fetch } from "std/fetch";

export function main(args: []string): int {
    const page = fetch("https://example.com/") catch (e) { print(e.message); return 1; };
    print(toStr(page.status) + " " + toStr(bytesLen(page.body)) + " bytes from " + page.url);
    return 0;
}
```

`fetch` speaks HTTP/1.1 over plain TCP or TLS 1.3, follows redirects and decodes chunked and gzip bodies. TLS, X.509
verification, DNS and the cryptography are implemented in Taixu. Certificates are checked against the operating system's
trust store. `fetch` blocks the calling thread; in GUI and other async programs use `fetchAsync`, or call `fetch` from a worker
thread. `fetchRequestWith` sends requests with a body, and `std/fetch_download` saves large files with resume.

## Tools for editors and agents

- `taixu lsp` and `taixu dap` serve editors; see [taixu-vscode](https://github.com/yockii/taixu-vscode).
- `taixu mcp` gives AI agents tools to compile, run, test and debug. The language server and the MCP server only read files
  under their trust roots and never run project code without an explicit grant.
- `taixu capabilities --format=json` describes the toolchain for automation; `taixu doc` generates API documentation.
- `skill/taixu/SKILL.md` is a compact language guide written for AI coding agents (in Chinese).

## Documentation

These documents are in Chinese:

- [Tutorial](docs/tutorial/README.md), with runnable samples for each chapter.
- [Language specification](docs/design/D3-s1-language-spec-v0.65.md) (D3 v0.65) and [syntax tour](docs/design/D3-s1-syntax-tour-v0.1.tx).
- [Standard library](stdlib/README.md) and [GUI library](gui/README.md) overviews; [changelog](CHANGELOG.md).
- [Language guide for AI](docs/ai/llm-guide-s1.md) and [toolchain changes](docs/ai/toolchain-changes.md).
- Tools: [compile profile](docs/tools/compiler-profile.md), [link map](docs/tools/link-map.md).

## Known limitations

- The [GUI library](gui/README.md) is bundled: `taixu init gui mytool` creates a windowed program. Linux needs an X server and
  macOS a graphical login session; headless replay is available for automated checks.
- Taixu cannot yet build a library for C to call (`build --lib` checks that library modules compile to native code; the output
  is not a library).
- Windows executables have no PDB debug symbols yet (Linux and macOS executables carry function symbols); `disasm` shows the
  generated assembly for any target with `--target`.
- Generated-code performance is still being tuned; register allocation for loop scalars can be switched with `--regalloc=on|off`, and
  gains for a given program should be measured in pairs.

## Building from source

You need a released `taixu` (0.3.0-beta.3 or newer) as the seed, just as Rust and Go bootstrap from their previous
compiler:

```sh
taixu run --toolchain scripts/build.tx --compiler /path/to/taixu --out work/bin
```

This regenerates the normal and heap-checking kernels for the supported targets, builds three generations of the compiler
(B, C, D) and requires C and D to be byte-for-byte identical. The full acceptance gate:

```sh
taixu run --toolchain scripts/gate.tx --compiler /path/to/taixu
```

Both need only the seed `taixu` (the gate and its steps are written in Taixu), plus a C compiler for the independent runtime
safety check (set `TAIXU_TEST_CC` to choose one). The gate runs on Windows, Linux and Apple-silicon macOS. The standard library
lives in `stdlib/` and the gate uses it automatically.

## Security

Please report security issues privately as described in [SECURITY.md](https://github.com/yockii/taixu-lang/blob/main/SECURITY.md), not in public issues.

## License

Dual-licensed under [Apache-2.0](LICENSE-APACHE) or [MIT](LICENSE-MIT), at your option.
