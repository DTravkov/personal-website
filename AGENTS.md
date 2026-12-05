## Scope

- Implement the personal website in this repository, using Next.js App Router,
  React, strict TypeScript, CSS Modules, and static export.
- Cover the introduction, education, subjects, future plans, interests and
  achievements, projects, contact, and privacy content.
- Support Kazakh (KK), Russian (RU), and English (EN).
- Treat the acceptance criteria below as the behavioral requirements. Do not
  invent personal facts, completed subjects, achievements, plans, or project
  links.

## Commands

| Command          | Purpose                                     |
| ---------------- | ------------------------------------------- |
| `npm ci`         | Install the locked dependencies             |
| `npm run dev`    | Start the development server                |
| `npm run check`  | Run type, lint, formatting, and test checks |
| `npm test`       | Run automated tests                         |
| `npm run build`  | Create the static production export         |
| `npm run verify` | Run checks and build the production export  |
| `npm run format` | Format project files with Prettier          |

## Conventions

- Organize product code by feature in `src/features`; put genuinely shared UI
  and utilities in `src/shared`.
- Prefer Server Components. Add a Client Component only for browser state,
  event handling, or APIs that require it.
- Keep route composition in `src/app`; keep feature-specific behavior and
  styles with the feature that owns them.
- Use TypeScript with strict checks and CSS Modules for component styles.
- Keep translations in shared locale dictionaries; do not hard-code translated
  copy in reusable components. Translate visible content, metadata, labels,
  and accessible messages together.
- Use descriptive PascalCase component names and camelCase functions,
  variables, and files unless a framework convention requires another name.
- Add focused tests for behavior and edge cases. Run `npm run verify` before
  handing off changes.
- Do not add unused source files, dependencies, public assets, or placeholder
  links. Keep source photos, video references, and research material outside
  production directories.
- Keep AC identifiers stable; update a criterion only when its behavior
  changes.

## Acceptance Criteria

| ID    | Story | Given                                         | When                               | Then                                                                               |
| ----- | ----- | --------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------- |
| AC-01 | US-01 | I open the home page                          | it finishes loading                | I see a short introduction and a KK / RU / EN selector without scrolling           |
| AC-02 | US-01 | I open the home page and no language is saved | the page loads                     | the site shows the default language and marks it as selected                       |
| AC-03 | US-02 | I am on any page                              | I look at the header               | I see links to all main pages and the current page is highlighted                  |
| AC-04 | US-02 | I use only a keyboard                         | I press Tab                        | every link and button shows a visible focus and works with Enter                   |
| AC-05 | US-02 | An image is shown                             | a screen reader reads it           | it announces meaningful alt text in the active language                            |
| AC-06 | US-03 | I open Education                              | the page loads                     | it shows KBTU, the major and the previous high school                              |
| AC-07 | US-03 | I open Future Plans                           | the page loads                     | it shows study and career plans without unverifiable claims                        |
| AC-08 | US-04 | I open Subjects                               | the page loads                     | each completed subject has a title and a one-line description                      |
| AC-09 | US-04 | a subject is not completed                    | I view the list                    | it does not appear as completed                                                    |
| AC-10 | US-05 | I open Interests and Achievements             | the page loads                     | hobbies, achievements and extracurricular activities appear.                       |
| AC-11 | US-05 | I open Projects                               | the page loads                     | each project shows a title, a description and an external link.                    |
| AC-12 | US-06 | I am on any main page                         | I select another language          | the same page reloads in that language with all text, buttons and menus translated |
| AC-13 | US-06 | I selected a language                         | I return later in the same browser | my choice is remembered                                                            |
| AC-14 | US-06 | I view any page                               | I inspect it                       | the html lang attribute, title and meta description match the language.            |
| AC-15 | US-07 | I open Contact                                | the page loads                     | I see a contact method with no phone number or home address                        |

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
