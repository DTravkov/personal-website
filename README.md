# Personal website

The production site is a static two-page Next.js application. Its main content
is organized into sections on the home page. It uses the App Router, strict
TypeScript, React Server Components by default, and CSS Modules.

## Requirements

- Node.js 22 or newer
- npm 10 or newer

## Setup and commands

```bash
npm install
npm run dev
```

The development server is available at <http://localhost:3000>.

| Command            | Purpose                                            |
| ------------------ | -------------------------------------------------- |
| `npm run dev`      | Start the local development server                 |
| `npm run check`    | Run type, lint, formatting, and test checks        |
| `npm test`         | Run focused tests with Node's built-in test runner |
| `npm run build`    | Create the static production export in `out/`      |
| `npm run test:e2e` | Run browser tests against the built `out/` folder  |
| `npm run verify`   | Run all checks, build, and run the browser tests   |
| `npm run format`   | Format project files with Prettier                 |

## Browser tests

`tests/e2e/` holds Playwright specs: navigation, language switching, responsive
layouts, links, form-like controls, accessibility (axe), error handling and
deployed-site checks. Run `npm run build` first, then `npm run test:e2e`.
Specs tagged `@cross` also run in Firefox and WebKit. Set `BASE_URL` to run
the suite against a deployed address instead of the local build, for example
`BASE_URL=https://example.org npm run test:e2e`.

## Architecture

- `src/app/` contains the root layout, route composition, and global styles.
- `src/features/` contains feature-owned UI and behavior.
- `src/shared/` contains code shared by multiple features.
- `public/` contains only runtime assets referenced by the application.
- `tests/` will contain focused automated tests as features are implemented.

CSS Modules keep styles scoped to their owning component. No content can be meaningfully compressed, as the page contains no actual images or other similar static content, only ASCII art.

## Acceptance criteria

| ID    | Story | Given                                            | When                               | Then                                                                                |
| ----- | ----- | ------------------------------------------------ | ---------------------------------- | ----------------------------------------------------------------------------------- |
| AC-01 | US-01 | I open the home section                          | it finishes loading                | I see a short introduction and a KK / RU / EN selector without scrolling.           |
| AC-02 | US-01 | I open the home section and no language is saved | the page loads                     | the site shows the default language and marks it as selected.                       |
| AC-03 | US-02 | I am on any section                              | I look at the header               | I see links to all main sections and the current page is highlighted.               |
| AC-04 | US-02 | I use only a keyboard                            | I press Tab                        | every link and button shows a visible focus and works with Enter.                   |
| AC-05 | US-02 | An image is shown                                | a screen reader reads it           | it announces meaningful alt text in the active language.                            |
| AC-06 | US-03 | I open Education section                         | the page loads                     | it shows KBTU, the major and the previous high school.                              |
| AC-07 | US-03 | I open Future Plans section                      | the page loads                     | it shows study and career plans without unverifiable claims.                        |
| AC-08 | US-04 | I open Subjects section                          | the page loads                     | each completed subject has a title and a one-line description.                      |
| AC-09 | US-05 | I open Interests and Achievements section        | the page loads                     | hobbies, achievements and extracurricular activities appear.                        |
| AC-10 | US-05 | I open Projects section                          | the page loads                     | each project shows a title, a description and an external link.                     |
| AC-11 | US-06 | I am on any section                              | I select another language          | the same page reloads in that language with all text, buttons and menus translated. |
| AC-12 | US-06 | I selected a language                            | I return later in the same browser | my choice is remembered.                                                            |
| AC-13 | US-07 | I open Contact section                           | the page loads                     | I see a contact method with no phone number or home address.                        |

## Localization workflow

All visible copy, metadata, accessible labels, and privacy content will be
stored in the English, Russian, and Kazakh dictionaries. When changing
localized content, keep dictionary keys aligned and run `npm run check`.
Kazakh uses Cyrillic; its document language tag is `kk`.

## Static deployment

`npm run build` exports the site to `out/`; deploy the contents of that
directory to a static host configured for HTTPS. The host must serve exported
files and assets from the deployment root. Configure the custom domain and
HTTPS at the host when those details are selected. Do not rely on Next.js
server features, API routes, or middleware.

Before release, verify direct page loads, refresh behavior, asset paths, HTTPS,
and locale switching on the final host.

## Continuous integration

GitHub Actions runs `npm ci` and `npm run verify` on pushes and pull requests.
The same `npm run verify` command can be used locally before opening a change.
