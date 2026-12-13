<p align="center"><img src="public/favicon.svg" width="72" alt=""></p>
<h1 align="center">Battleship</h1>
<p align="center">A turn-based game for two captains. Invite a friend or play against Admiral CPU.</p>
<p align="center">
  <a href="https://battleship.yahaha.net/"><b>Play Battleship</b></a> ·
  <a href="#start-a-battle">Quick start</a> ·
  <a href="#play-locally">Development</a> ·
  <a href="https://auth.yahaha.net/">Yahaha Accounts</a>
</p>

[![Battleship in dark mode with both ocean grids visible](docs/images/battleship-gameplay.png)](https://battleship.yahaha.net/)

| Board | Fleet | Opponents | Languages |
| :---: | :---: | :---: | :---: |
| 10 × 10 | 5 ships | Computer or live 1v1 | English and Simplified Chinese |

## Start a battle

1. Choose your callsign. It is saved automatically on your device.
2. Choose **Computer** for an instant solo battle, or **Online** to challenge another player.
3. For an online battle, send your friend the invite link or six-character room code.
4. Deploy your fleet from the tactical control panel and open fire.

Guests can play immediately. Choose **Sign in / Register** to use your Yahaha account and keep future battle results across devices. The command deck adapts to desktop, tablet, and phone screens.

### Language and appearance

The first visit follows your browser language and system appearance. Use the language and theme icons in the lobby or in a room to choose English, Simplified Chinese, System, Light or Dark. You can switch mid-game and keep your fleet, callsign and room. Preferences stay in this browser on this site.

<details>
<summary>Preview the light theme</summary>

![Battleship lobby in light mode](docs/images/daylight.png)

</details>

## How to win

Each captain secretly places five ships across a 10 × 10 ocean grid. During battle, take turns choosing a coordinate in enemy waters.

- **Miss** — the shot lands in open water.
- **Hit** — the shot strikes part of a ship.
- **Sunk** — every section of that ship has been hit.

The first captain to sink all five enemy ships wins.

## Your fleet

| Ship | Size |
| --- | ---: |
| Carrier | 5 cells |
| Battleship | 4 cells |
| Cruiser | 3 cells |
| Destroyer | 3 cells |
| Submarine | 2 cells |

Ships can be placed horizontally or vertically, but they cannot overlap or extend beyond the grid. Each class has its own detailed overhead silhouette, so your fleet stays readable at a glance. Use **Random** when you want to deploy a full fleet instantly.

## Battle pace

- You have 90 seconds to deploy. Any unfinished fleet is placed automatically when time runs out.
- Each turn lasts 12 seconds. If time expires, the game fires at an untouched coordinate for you.
- Shots fire immediately by default to keep battles moving quickly. Your chosen sector stays locked while the shot report arrives.
- Prefer extra protection against misclicks? Turn on shot confirmation above the enemy grid, then click the same coordinate again to confirm.
- If your connection drops briefly, the game will try to return you to the same battle.

After the battle, both captains can vote for an immediate rematch. Guest results stay in this browser. Signed-in results are recorded by the game server and follow the account across devices. Your earlier guest record remains available when you sign out.

In a computer battle, Admiral CPU searches the ocean and follows up around a successful hit. A rematch starts as soon as you request one.

## Signals from the bridge

The status line reports the result of each turn.

- **General quarters** — all hands prepare for battle.
- **Fire at will** — choose any untouched sector and open fire.
- **Direct hit** — your shot struck an enemy ship.
- **Shot fell wide** — your shot landed in open water.
- **Target locked** — with shot confirmation enabled, choose the same sector again to fire.
- **Sent to the bottom** — the enemy fleet has been destroyed.

## Captain's tips

- Avoid placing every large ship in the same area.
- After a hit, check adjacent coordinates to discover which way the ship extends.
- On a phone, swipe sideways through the fleet list during deployment.
- Private battles do not appear in the open lobby. Join them with a room code or invite link.

## Install the app

Open the site online and choose **Install app** when available, or use your browser’s install menu. On iPhone and iPad, choose **Share → Add to Home Screen**.

After the first online visit, you can reopen the lobby or a room link while offline. The app shows a retry screen and reconnects when the network returns. Both live matches and Admiral CPU run on the server.

The production build caches only the public app files. Account responses, room data and sign-in redirects stay out of the service worker cache. Close all open app windows and tabs to activate a waiting update. The footer displays the release version from `package.json` alongside the Seven copyright and [Yahaha](https://yahaha.net/) credit.

## Play locally

Use Node.js 22 or newer with pnpm 10. The development server runs the Vite client and Socket.IO server together.

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000), then fight the computer or invite another captain.


## Cloudflare deployment

Open a pull request against `main`. GitHub Actions runs type checks, tests, a Cloudflare build and a deployment dry run with a placeholder D1 ID. You can merge your own pull request without another review. Direct pushes to `main` are blocked.

After a merge, Cloudflare Workers Builds installs the locked dependencies, runs `pnpm typecheck`, `pnpm test` and `pnpm build:cf`, then publishes that build with `pnpm exec cf deploy --prebuilt`. A failed check in this production build stops the deployment. Other branches do not deploy. Keep `BATTLESHIP_D1_ID` in the production build settings. Apply any production D1 migrations separately.

To verify a release, open the new `main` commit on GitHub and look for the `Workers Builds: battleship-game` check. Match the commit SHA to the production build in Cloudflare. If the check is missing, confirm that the [Cloudflare Workers and Pages GitHub App](https://github.com/settings/installations) has access to `dofy/battleship`.

### Local builds and manual deployment

The production frontend uses Workers Static Assets. Each room runs in a SQLite-backed Durable Object. The room stores its board, reconnect deadlines and turn alarms. The lobby, active seats and signed-in combat records use D1. The Yahaha account center handles registration, password recovery and single sign-on.

Use `pnpm build:cf` for the Cloudflare build and `pnpm dev:cf` for the local Worker runtime. Set `BATTLESHIP_D1_ID` to the game database ID. Run `pnpm exec cf d1 migrations apply "$BATTLESHIP_D1_ID" --local` to initialize a local database and `pnpm deploy:cf` to publish to the configured account. Production callbacks use the exact HTTPS URL in the account center's client registry.

Deploy Yahaha Accounts before this Worker. The private `ACCOUNTS` service binding checks signed-in sessions in the lobby and throughout live battles. A ban or password reset invalidates the session and disconnects the signed-in player. After an unban or a completed reset, the player signs in again to access their account and results.

The `battleship.yahaha.net/*` route sends production traffic directly to the `battleship-game` Worker. The proxied DNS record uses Cloudflare's [originless configuration](https://developers.cloudflare.com/dns/manage-dns-records/how-to/create-dns-records/#originless-setups). Keep the Worker route active. To roll back a release, restore a compatible Worker version and keep the existing D1 and Durable Object bindings.

Browsers running the old Socket.IO client receive HTTP 410. Reload the page to use the current WebSocket client.

## More from Yahaha

Explore the other games that share the account center. [Chess Sprout](https://chess.yahaha.net/) teaches international chess. [Xiangqi Sprout](https://xiangqi.yahaha.net/) covers Chinese chess, including traditional game records.
