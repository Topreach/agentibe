# Pre-Ubuntu security and transfer review

Follow-up: the user removed the test key. The source-secret scan now passes for 1,196 tracked working-tree files with zero findings; source inventory and whitespace checks also pass. The credential commit blocker is cleared. No commit, push or deployment was performed. Ubuntu and operational acceptance requirements below remain outstanding.

Review date: 29 December 2026. Scope: current local candidate, dependency lockfiles, security boundaries, controlled HTTP fixtures, isolated PostgreSQL and transfer artifacts. The Ubuntu production host was not accessed or modified. This is not a penetration-test certificate or a guarantee of no unknown vulnerabilities.

## Decision

| Action | Result |
|---|---|
| Transfer the generated review ZIP | Credential-free candidate is available after manifest/archive and clean-install checks |
| Commit or push this working tree | Source-secret gate passes after the user removed the test key; normal change review remains necessary |
| Approve production traffic | **Not approved:** actual host configuration and operational acceptance remain necessary |

The existing key was used only for the authorised live tests. It was not moved to a new local environment file, committed, pushed or copied into the transfer candidate. Production credentials should remain in protected server configuration, outside the release directory.

## Confirmed findings and fixes

1. **Tracked credential — resolved by the user after review.** The initial metadata-only scan found an API-key pattern in `.env.example` without revealing its value. The user subsequently removed it; the follow-up scan has zero findings. Historical commits and remote repositories were not audited. A new `security:source` command and CI step fail on tracked credential patterns, private files or unsafe public download archives. The assistant did not create or copy a new key.
2. **Vulnerable Expo preview dependency — fixed.** `node-forge` 1.4.4 was reported as a high-severity aggregate dependency finding. It now resolves to 1.6.0. The [reviewed advisory](https://github.com/advisories/GHSA-4f24-j528-49r3) lists 1.5.0 as a patched version. The compatible Expo patch update to 58.1.5 also resolves the SDK check's version mismatch. Install scripts were disabled during updates. The preview is separate from the Ubuntu server and main Capacitor apps.
3. **Unsafe whole-workspace transfer risk — mitigated.** The new release builder uses explicit server/source roots, rejects symlinks, excludes local environment files, provider-private files, key rings, databases, work data, native binaries and dependency directories, and uses the committed clean environment template. It scans credential patterns and recursively inspects public ZIP downloads with path, payload, size, encryption and symlink restrictions. The ZIP includes per-file SHA-256 hashes, transfer notes and an adjacent archive checksum. These are integrity checks, not a signed provenance guarantee or proof against every obfuscated secret.
4. **Live buyer correction reliability — fixed.** A real-model check omitted a separately structured billing basis even though the quoted current budget explicitly said “per unit”. The validator now retains an unambiguous basis from that current budget evidence. It does not borrow an old or unstated basis. Regression tests cover recovery, missing evidence and immediately preceding negation, including a model quoting only “buy” from “Do not buy”. The failing live run was preserved; the final run passed all twelve cases.

## Dependency results

| Tree | Current npm audit result |
|---|---|
| Server/root, including development dependencies | 0 reported vulnerabilities |
| Main mobile/Capacitor | 0 reported vulnerabilities |
| Expo preview, after patching | 0 reported vulnerabilities |

These are snapshots of the registry advisory database, not proof that all code is vulnerability-free. Recheck when preparing the final deployment. Expo tests and both role SDK checks pass after the patch.

## Security boundaries checked

- Production administrator enrolment/MFA, role restrictions, recovery and session revocation.
- Tenant/website ownership, offer-token ownership, generation fencing and stale revisions.
- Supplier public-HTTPS restrictions, private-address rejection, DNS pinning, redirect blocking, request/response limits and cancellation.
- Same-origin JSON mutations and separate buyer, supplier, administrator, extension and connector authorisation paths.
- Encrypted stored credentials, restricted secret responses, SMTP TLS/DNS checks and explicit mail permissions.
- Shared admission/capacity limits, timeouts, health separation and source/shortlist bounds.
- Signed provider-event validation, referral/handoff rechecks and independently confirmed order evidence.
- Image type/dimension restrictions, owner-scoped media, explicit gallery navigation and no arbitrary image fetch URLs from buyers.
- Private filesystem routes, database files, source files and local transfer artifacts return 403/404. Buyer HTML retains CSP, no-sniff, no-referrer and no-store protections.

## Validation evidence

- **828 application tests passed**, four PHP-dependent tests skipped on this Windows environment; the focused buyer request suite contains 100 passing checks.
- **257 PostgreSQL integration tests passed**, zero failures/skips, 47 isolated schemas cleaned. The isolated high-port cluster was stopped after completion; the main database cluster was not stopped.
- **111 browser/accessibility checks passed** across desktop, 390px and 320px.
- **43 focused security-boundary checks passed**, plus five final public-route/archive checks after the final exclusion rules.
- **18 contract checks passed**, two PHP-dependent skips.
- **12/12 final real-model cases passed** using the existing selected key and `gpt-5.4-mini`. The first run's failed billing-basis case is retained as evidence, not counted as a pass.
- **Four Expo preview unit tests passed** and both role dependency checks report up to date.
- **14 main mobile policy/unit checks passed**; signed builds and physical-device testing were not repeated for this server security review.
- Transfer extraction matched every per-file manifest digest. The working key was absent from its packaged template; `.env.local` and local work data were absent.
- An extracted candidate in an isolated system temporary directory installed **production dependencies only** with install scripts disabled and successfully imported the complete server entry module. This was a local Windows smoke test, not an Ubuntu service launch.

Logs and reports are under ignored `work/security-*`. The complete source inventory, final package manifest and checksums provide the reviewed source/artifact baseline. The archive is a review candidate, not production release approval.

## Ubuntu checks still required

Use the generated ZIP rather than copying the whole workspace or committing the test key. Verify its checksum before extracting to a new release directory. Preserve existing `/etc/agentibe/shared.env` and key-ring material. Set an available model explicitly; the selected account passed with `OPENAI_MODEL=gpt-5.4-mini`, while `gpt-5-mini` returned `model_not_found` during earlier acceptance.

On the actual host, verify patched supported Node/PostgreSQL versions, `nginx -t`, valid public TLS, loopback-only application/database ports, firewall rules, SSH policy, non-root service users and restrictive credential-file ownership/modes. Check effective systemd release paths without printing environment contents. The shipped shared service units use the protected environment file, no-new-privileges, private temporary storage and filesystem protection; their actual installation was not inspected here.

Confirm readiness and worker heartbeat, real supplier searches under concurrent load, scheduled/off-server backups and an isolated restore, Spaceship delivery and email-verification links, public sign-in/recovery flows, and actual Android/iPhone/store acceptance. No production email, supplier message, order or payment was sent during this review. Do not enable a production approval flag based solely on this local test report.
