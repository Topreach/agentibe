# Terminal installer 0.3.0 and operating-system verification

21 November 2026. Implemented in the local Agentibe application.

## Delivered

- Node installer defaults to direct supplier email/password sign-in with hidden
  interactive input, HTTPS transport and no credential-bearing redirects.
- Existing supplier password verifier and attempt limits reused. Five-minute
  setup sessions are held in CLI memory, stored hashed server-side and tied to
  existing login sessions. Browser cookies cannot serve as CLI setup tokens.
- Owned website selection, compatible method checks, separate commission/API
  approvals and one-time binding. Other websites remain unchanged. A successful
  bind consumes the setup session; deployment and catalogue test remain required.
- Existing encrypted credential vault and private .env.agentibe storage reused.
  Passwords/setup tokens are not persisted in project files or command arguments.
- OS checks for Windows/Linux/macOS; npm discovery covers adjacent Windows,
  Unix global and symlinked PATH layouts without running shell-built commands.
- Existing installer diagnostics, conflict handling, update and uninstall remain.
  Temporary-code installation remains an explicit --pairing-code fallback.
- Download bundle includes private @agentibe/init 0.3.0 and unchanged catalogue
  runtime 0.2.0. No public npm publication or live billing was performed.

## Verified

343 full-application tests passed with zero failures/skips on Windows, Node
24.14.1. Real HTTP sign-in, wrong password, browser-origin rejection, website
isolation, consent, consumed-session rejection, expiry, actual dependency
installation, local catalogue doctor and disconnect were exercised. A real
Windows terminal session confirmed password input was not echoed. Input tests
also cover backspace, cancellation, pipe rejection and terminal-mode restoration.
OS labels and npm lookup branches were tested locally; they are not proof of
execution on a Linux or macOS kernel.

## Remaining verification and scope

The added .github/workflows/connector-portability.yml defines Node 22/24 jobs
on Windows, Ubuntu and macOS. It has NOT been run on hosted runners here.
Kali, SSH hosting, Docker images and production gateways are not certified.
Node 22 runtime execution remains pending. Node/Next/Express framework and
catalogue-source restrictions from release 0.2 still apply: standalone npm,
Next App Router, owner-maintained JSON snapshots; no arbitrary live database
discovery or universal framework support.

This terminal-login implementation is for the Node installer. WordPress still
uses its plugin pairing path, PHP installer remains unfinished, and Python,
Java/.NET and additional native platform apps are not made complete by this work.
Password changes revoke pending setup sessions through existing session deletion.
Existing website credentials require explicit Disconnect; automatic revocation
of every existing connector on password change is NOT implemented.

## Installation

Download and extract the trusted bundle. Run from its extracted folder:

    node node-init/cli.mjs install

Enter the website project folder and trusted Agentibe HTTPS address, then sign
in, select the website and approve each permission. Redeploy/restart and test.
There is no published npx @agentibe/cli command yet. Installation on a laptop
must be followed by deployment; it does not modify an unrelated hosted server.
