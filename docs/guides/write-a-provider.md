# Write a provider

A provider connects one kind of device to Anolis. It is an ordinary program: the
runtime starts it, and exchanges protobuf messages with it over its standard
input and output. It can be written in any language, and it can live in any
GitHub repository. Adding one needs no change to the runtime, the protocol or
the workbench.

[Providers](/repos/anolis/providers) explains what the runtime does with one.

## Choose where to start

Use the language your device's driver library is written in. If there is no
driver yet, use the language you know best.

| Language | Start from | Guide |
| --- | --- | --- |
| C++ | [anolis-provider-template-cpp](https://github.com/anolishq/anolis-provider-template-cpp) | [C++ SDK guide](/repos/anolis-provider-sdk/writing-a-provider) |
| Python | [anolis-provider-template-python](https://github.com/anolishq/anolis-provider-template-python) | [Python SDK guide](https://github.com/anolishq/anolis-provider-sdk-python/blob/main/docs/writing-a-provider.md) |
| Rust | [anolis-provider-template-rust](https://github.com/anolishq/anolis-provider-template-rust) | [Rust SDK guide](https://github.com/anolishq/anolis-provider-sdk-rust/blob/main/docs/writing-a-provider.md) |
| Another language | the protocol itself | [Without an SDK](#without-an-sdk) |

Each template is a working provider for a simulated heater, with its tests and
its release workflow. Create a repository from it, rename it with
`scripts/rename.sh`, and replace the heater with your device. The template's
README has the steps.

An SDK handles the messages and checks each call's arguments against what you
declared. You write the device: what it measures, what it can do, and how to
talk to it.

## What to decide for your device

These matter in every language.

- **Signals.** Give every signal the runtime should poll a `poll_hint_hz` above
  0. A signal without one never appears in the runtime's state.
- **Function arguments.** Declare the type, the limits and whether each argument
  is required. The runtime and the SDKs refuse a call outside them, so it never
  reaches your code.
- **Outputs.** Mark a function that moves or heats something as `ACTUATE`, and
  make 0 its safe value where you can. A machine can then be set up so that a
  stop drives it to 0. See [Safety and stops](/repos/anolis/safety).
- **Losing the runtime.** Put outputs in a safe state when the provider exits. A
  provider that is killed cannot do that, so if the board has a watchdog of its
  own, use it.
- **A mock mode.** Let the config select a simulated device, so that the tests
  run without hardware.

## Without an SDK

Four documents define a provider completely:

1. [Framed stdio](/repos/anolis-protocol/profiles/framed-stdio-v1): how messages
   are sent. Each is a protobuf message after a 4-byte little-endian length, at
   most 1 MiB.
2. [ADPP messages](/reference/adpp-protocol): the messages. Generate code for
   your language from the `.proto` files in the source tarball of the
   [latest protocol release](https://github.com/anolishq/anolis-protocol/releases/latest).
3. [ADPP semantics](/repos/anolis-protocol/semantics): what each message means
   and which status code to answer with.
4. [The executable profile](/repos/anolis-protocol/profiles/anolis-executable-profile-v1):
   the command-line flags, and how the process must behave.

Two rules catch most first attempts. Write nothing but messages to standard
output, and send logs to standard error. Exit with code 0 when standard input
closes, which is how the runtime stops a provider.

## Test it

The conformance harness runs your program and checks it against those documents.
It is the same test for every language, and every provider in anolishq passes
it. It runs on Linux.

```sh
anolis-adpp-conformance \
  --provider-bin ./anolis-provider-bme280-lab \
  --provider-config config/conformance.yaml \
  --provider-profile config/conformance.toml
```

`--provider-config` is a config that selects the mock device.
`--provider-profile` is a short file that names your provider and the level it
claims. The
[harness guide](https://github.com/anolishq/anolis-protocol/blob/main/conformance/ADPP-CONFORMANCE.md)
covers installing it and writing that file. The templates run it with
`just test`.

## Release it and use it

Publish a GitHub release that meets
[what a provider release must provide](/repos/anolis/deploy/install-sh#what-a-provider-release-must-provide).
In short, that is a tarball for each architecture with the program in `bin/`,
and a `SHA256SUMS` file. The templates' release workflow does this when you push
a version tag.

Then name your repository in the machine's profile:

<!-- validate: none -->

```yaml
components:
  providers:
    bme280-lab:
      repo: your-account/anolis-provider-bme280-lab
      version: "0.1.0"
```

`install.sh` downloads the release, checks it against `SHA256SUMS` and installs
it like any other provider.

To edit the provider's config in the workbench, import its config schema. Run
this as the user the workbench runs as:

```sh
anolis-provider-bme280-lab --config-schema > bme280-lab-0.1.0.json
anolis-workbench provider import bme280-lab-0.1.0.json \
  --repo your-account/anolis-provider-bme280-lab
```

Import again after each release, because the workbench keeps one schema per
version. In the desktop app, import the file under "Provider schemas" in Compose.

The workbench refuses a schema file that has no `provider_version`, or that uses
`$ref`. The Python SDK, the Rust SDK from v0.1.2 and the C++ template take care of
both. Otherwise, do it yourself: add your provider's version as a top-level
`provider_version` in what `--config-schema` prints, and write nested types inline.
