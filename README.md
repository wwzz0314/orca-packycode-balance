# PackyCode Balance

An Orca sidebar panel and status-bar monitor for PackyCode/PackyAPI balance.

## Setup

1. Open the plugin in Orca and enable it.
2. In the Packy console, create an access token and find the numeric user id with
   `JSON.parse(localStorage.user).id` in DevTools.
3. Open the panel, paste the token, enter the user id, and save.
4. Configure the refresh interval and low-balance threshold in Orca Settings →
   PackyCode Balance.

The HTTP proxy defaults to `http://127.0.0.1:7897` for this machine. Change it
in plugin settings if your local proxy uses another port, or clear it to connect
directly. Only credential-free local HTTP proxies are accepted. The connection
to Packy remains HTTPS with certificate verification.

The token is stored with Orca's encrypted secret store. The worker sends it
directly to `https://www.packyapi.ai/api/user/self`; it does not put the token
in a terminal or source files.

The balance conversion follows Packy's quota convention: quota divided by
`500000` is displayed as USD. If Packy changes that convention, update
`QUOTA_TO_USD` in `src/worker.ts`.

## Development

```text
orca plugin validate . --json
orca plugin check . --json
orca plugin test . --json
```
