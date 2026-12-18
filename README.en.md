<p align="center">
  <img src="src/static/mark.svg" width="72" alt="KunLeap" />
</p>

<h1 align="center">KunLeap</h1>

<p align="center">A cross-platform starter for uni-app x Vapor</p>
<p align="center">Vue 3 · TypeScript · Vite · Wot UI X · uni-network</p>

<p align="center">
  <a href="README.md">简体中文</a> ·
  <a href="https://squirtles331.github.io/KunLeap/">Documentation</a> ·
  <a href="docs/site/guide.md">Offline guide</a> ·
  <a href="docs/site/templates.md">Templates</a> ·
  <a href="docs/site/network.md">Networking</a> ·
  <a href="LICENSE">MIT</a>
</p>

**KunLeap** includes a working task manager that demonstrates sign-in, session recovery, filtered lists and form submission. Run it locally without a backend, or generate a single-page project with networking, caching, navigation and development tools ready to use.

## Preview

| Dashboard and agenda | Search and filters | Profile in dark mode |
| :---: | :---: | :---: |
| ![Dashboard with a weekly agenda](docs/site/images/dashboard.png) | ![Tasks filtered by status, priority and due date](docs/site/images/tasks.png) | ![Theme and language preferences](docs/site/images/profile.png) |

These screenshots show the H5 demo in Chrome using the local HTTP Mock. To switch to English, open the profile tab (个人中心) and select **Switch to English**.

## Quick start

On glibc-based Linux x64 systems such as Ubuntu, use `npm ci --strict-peer-deps --libc=gnu` in place of `npm ci` to install the matching DCloud UTS compiler.

Use Node.js 24.15 or later in the 24.x line and npm 11. Open the repository in HBuilderV-Alpha or VS Code.

```sh
git clone https://gitee.com/songtonngxue/kun-lear.git
cd kun-lear
npm ci
npm run dev
```

Open [the local demo](http://127.0.0.1:5190/) and select **进入工作台**. With no API URL set, the development command starts both H5 and the Mock. Enter one of the sample accounts shown above the sign-in fields.

| Role | Username | Password | Try it |
| --- | --- | --- | --- |
| Editor | `editor` | `demo-editor` | Create and edit tasks, mark them as done and upload test files |
| Reader | `reader` | `demo-reader` | Browse and filter the same tasks with read-only access |

Create a task as the editor, sign out and find it as the reader. Both roles share the in-memory task list. Restarting the Mock restores the sample data. Use test data only.

## Start a new app

From the repository root, choose a destination that does not already exist.

```sh
npm run create -- ../my-app --template clean --name "My App"
cd ../my-app
npm ci
npm run dev
```

Open the local URL printed by the terminal. The new home page lives in `src/pages/index/index.uvue`.

| Template | What you get |
| --- | --- |
| `clean` | A single page, Wot UI X, networking, caching, navigation and diagnostics with a smaller dependency set |
| `basic` | A welcome page, an About page, a shared component and sample artwork |
| `standard` (default) | A dashboard, sign-in, roles, tasks, profile, Playground and local Mock |
| `enterprise` | Standard plus a session-protected page, file transfers and environment-specific configuration examples |

All four templates include routing checks and generators for pages and API clients. Append `--dry-run` to the creation command to preview the files.

## Explore the demo

- **Navigation** uses [src/pages.json](src/pages.json) for pages, subpackages, tabs and middleware. Press `Ctrl+K` or `⌘K` on a page with the shared header to find a route in H5 development mode.
- **Session recovery** shares one token refresh across concurrent requests. A failed write keeps the form data for manual resubmission.
- **Playground** lets you simulate a timeout, cancel a slow request or expire a token. Search for `TTL` to try the ten-second cache or `http sse` to start a local event stream.
- **Theming** uses Wot UI X. The full demo supports light and dark themes, browser appearance preferences on H5, and Chinese and English labels.

## Generate your first page

Run these commands in the new project. The first command previews the change. The second writes the page and registers the route.

```sh
npm run generate -- list notes --title "My Notes" --dry-run
npm run generate -- list notes --title "My Notes"
npm run routes -- --check
```

Visit `/#/pages/notes/notes` on the H5 development server. Edit `src/pages/notes/notes.uvue` to customize the list.

## Connect a backend

Create `.env.local` in your project root, replace the example URL and restart the development server.

```dotenv
KUNLEAP_APP_NAME=My App
KUNLEAP_API_BASE_URL=https://api.example.com
```

In the full repository, Standard and Enterprise, `npm run dev` prefers the configured service and stays on it after errors. Use `npm run demo` to explicitly select the Mock. To try local records without the Mock, leave the API URL empty and run `npm run dev:h5`.

Adapt the [API methods](src/api), [response validation](src/api/demo-response.ts) and [session logic](src/stores/demo-session.ts) to your service. Keep credentials out of client configuration and enforce permissions on the server.

From the full repository, generate `getNote` and `saveNote` in `src/api/note-service.ts` using the bundled JSON example.

```sh
npm run api:generate -- tests/fixtures/openapi.json note-service
```

The generator handles a [documented subset](docs/site/templates.md) of OpenAPI 3.0, OpenAPI 3.1 and Swagger 2.0.

## Platforms

| Platform | Develop | Build | Verification |
| --- | --- | --- | --- |
| Web | `npm run dev:h5` | `npm run build:h5` | Chrome, VDOM |
| WeChat | `npm run dev:mp-weixin` | `npm run build:mp-weixin` | Build only |
| Android | `npm run dev:app-android` | `npm run build:app-android` | Vapor resource build only |
| iOS | `npm run dev:app-ios` | `npm run build:app-ios` | Vapor resource build only |

Outputs are under `dist/build/<platform>`. See the [platform guide](docs/site/platforms.md) for AppIDs and toolchains. Keep development servers on loopback and review the [security notes](SECURITY.md) before deployment.

## Wot UI X examples

[Browse all 103 components](https://squirtles331.github.io/KunLeap/components/all.html) or check [app usage](docs/site/wot-inventory.md), [integration plans](docs/site/wot-plan.md) and [reproductions](docs/site/wot-issues.md). The demo app uses 20 components directly. The [scenario guide](docs/site/wot.md) covers filtering and sorting products, validating a registration form, correcting a pickup code and recovering from an interrupted order request. Each public tag has a separate example outside the app bundle.

In the full repository, run `npm run qa:setup` and `npm run wot:dev` to explore the [local examples](http://127.0.0.1:5491/). Run `npm run test:wot` to repeat the Chrome checks and `npm run wot:inventory` to update the report. All 103 H5 samples passed under the default configuration. Enabling Web API tree shaking affected five samples. The app and templates keep this option disabled.

## Contributing

Run `npm run doctor` to check the environment. In the full repository, run `npm run qa:setup` once before `npm run check` or `npm run docs:dev`. See the [test guide](tests/README.md) and [contributing guide](CONTRIBUTING.md).

## License

[MIT](LICENSE) © KunLeap contributors · [Third-party notices](THIRD_PARTY_NOTICES.md)
