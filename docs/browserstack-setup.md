# Agentibe BrowserStack setup

The VS Code extension is `browserstackcom.test-companion`, verified against Microsoft's Marketplace publisher metadata. Version 1.42.30 was installed locally. Its account authentication and BrowserStack AI enablement still require the operator. No BrowserStack account was created, no plan was purchased and no BrowserStack cloud session has been run during preparation.

## Account and AI agent

1. Create a BrowserStack account from the [official signup page](https://www.browserstack.com/users/sign_up).
2. Enable BrowserStack AI in the account's AI preferences, following the [official installation guide](https://www.browserstack.com/docs/test-companion/get-started/installation-guide/vscode).
3. In VS Code, open the Test Companion icon and select **Sign in with BrowserStack**. Complete authentication privately in the browser. If the icon is missing, use **Developer: Reload Window**.
4. Use Local mode for the buyer/supplier handoff work. Attach [the project prompt](browserstack-test-companion-prompt.md) and [the supplier journey](live-supplier-journey.md). First ask the AI to prepare the connector test matrix and identify missing controlled test environments.

Test Companion Cloud currently supports a single browser profile per task; it does not itself establish a buyer/supplier two-session handoff. See [official Cloud limitations](https://www.browserstack.com/docs/test-companion/cloud/supported-features). Local Playwright fixtures can keep the roles separate; configured real supplier stores/APIs and inboxes are still required for live acceptance.

## Optional cross-browser cloud execution

The prepared cloud launcher uses BrowserStack's [direct Playwright connection](https://www.browserstack.com/docs/automate/playwright/playwright-capabilities) and existing dependencies. The optional Node SDK 1.83.0 was evaluated and removed after its dependency audit reported two moderate findings (SDK/glob); it is not required for this direct connection or the AI extension.

The first cloud smoke is deliberately small: Windows 11 Chrome, one worker, desktop and 320-pixel phone-layout projects. It checks six anonymous entry pages with actual application APIs, GET/HEAD-only browser access and automated accessibility checks. It does not enrol suppliers, send enquiries, use AI, activate websites, test real phones or prove supplier integration.

For SDK-independent Automate execution, sign-in to the extension is not enough: the process also needs BrowserStack Automate credentials and a suitable account entitlement.

- Copy `mobile/browserstack.env.example` to ignored `mobile/.env.browserstack.local` and enter the username/access key there privately, or set `BROWSERSTACK_USERNAME` and `BROWSERSTACK_ACCESS_KEY` in the process environment.
- Do not put credentials in `browserstack.yml`, source, command arguments, chat or screenshots.
- The launcher prints missing variable names only. Without credentials it exits before starting any cloud session. `DEBUG` output is disabled in its child process to avoid credential-bearing WebSocket diagnostic URLs.
- Network logs, console capture, screenshots, videos, traces and self-healing are disabled in the prepared smoke configuration. Provider-generated command/session metadata may still exist. These settings must be reviewed before authenticated testing.

Run from the repository root:

```sh
npm --prefix mobile run test:browserstack:check
npm --prefix mobile run test:browserstack -- --list
npm --prefix mobile run test:browserstack:local
npm --prefix mobile run test:browserstack
```

`--list` lists the two smoke projects without opening a browser or cloud session. `:local` validates the same test code in local Chromium against the public site; it is explicitly not BrowserStack evidence. The normal command starts remote sessions and consumes account test capacity. Reports go to ignored `mobile/browserstack-artifacts/`.

VS Code tasks are also available: **Agentibe: BrowserStack preflight** and **Agentibe: BrowserStack public smoke**.

## GitHub Actions

The `BrowserStack anonymous live smoke` workflow is manual-only and restricted to main. Set repository Actions secrets named `BROWSERSTACK_USERNAME` and `BROWSERSTACK_ACCESS_KEY`, then explicitly run it when ready. It is not triggered on each commit and does not consume cloud sessions until invoked. No GitHub secrets have been set during preparation.

The existing local browser suites and isolated PostgreSQL/contract tests remain separate evidence. Do not send mocked account/provider tests to BrowserStack and describe them as real supplier acceptance.

## Verification recorded during setup

- VS Code installation confirmed: `browserstackcom.test-companion` 1.42.30.
- Three configuration/credential-boundary policy tests passed; 17 mobile unit/policy tests passed.
- Both smoke projects passed using local Chromium against the live public site. This validated the test code but did not use BrowserStack infrastructure.
- Cloud preflight and normal cloud launch both stopped with exit 2 and missing-variable names before any cloud session was started.
- Both YAML files and VS Code JSON configuration parsed successfully; local credentials/artifact paths are ignored by Git.
- Mobile dependency audit returned zero reported vulnerabilities after removing the optional SDK. Remote BrowserStack execution and AI-agent authentication remain blocked until account setup.
