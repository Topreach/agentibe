# Agentibe Node installer 0.3.0

Extract this trusted bundle. From its folder run:

    node node-init/cli.mjs install

Requires Node.js 22+ and npm. Supports Windows, Linux (including Ubuntu and Kali)
and macOS installation paths. Windows was executed locally; Linux/macOS runner
verification remains pending. Operating-system support does not establish support
for every website framework, database, container or hosting provider.

Enter your project folder, Agentibe HTTPS address, supplier company email and
hidden password. Select a registered disconnected website. Read and accept its
commission agreement and read-only purpose separately. Select an approved JSON
catalogue or enter a real item/service. Your password and five-minute setup token
are never written to disk. The website credential is saved server-only in
.env.agentibe with Git-ignore protection. Keep that file private on deployment.
Agentibe retains its credential in the existing encrypted vault.

Next App Router is supported; Node/Express can use the loopback connector behind
the website HTTPS gateway. Only standalone npm-managed projects are supported.
Static export, Edge, custom routes, other package managers and monorepos need
separate work. Current source is a bounded owner-managed JSON snapshot; it is
not live automatic database integration. Redeploy/restart after installation.
Run doctor and then the dashboard's deployed known-item test. Pairing does not
activate a supplier or enable billing.

Fallback: node node-init/cli.mjs install --pairing-code
Other commands: node node-init/cli.mjs doctor | update | uninstall
Add the project folder after the command, or enter it when prompted.
No public npx package is published. Do not pass passwords or permanent keys as
command arguments. Headless interactive SSH terminals are supported in design;
passwords from pipes are refused. Docker requires installation in the deployable
image/project, runtime secrets and the appropriate gateway; transient container
edits are not a supported deployment strategy.

Password changes invalidate pending CLI sessions. Existing website credentials
are independent: revoke them explicitly through Disconnect; automatic rotation
of all existing connector credentials on password change is not implemented.
The portability workflow defines Node 22/24 jobs on Windows, Ubuntu and macOS;
those hosted jobs have not been executed in this environment.
Supplier accounts with two-factor authentication enabled are prompted for a
fresh authenticator/email code or an unused recovery code after their password.
The security code is read with hidden terminal input and is not saved. Use
installer 0.3.1 or newer for this flow; older installers receive an upgrade message.
