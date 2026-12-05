import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const localeDirectory = new URL("../src/shared/i18n/locales/", import.meta.url);

async function loadDictionary(locale) {
  const source = await readFile(
    new URL(`${locale}.json`, localeDirectory),
    "utf8",
  );
  return JSON.parse(source);
}

function getEntries(value, prefix = "") {
  if (typeof value === "string") {
    return [[prefix, value]];
  }

  return Object.entries(value).flatMap(([key, child]) =>
    getEntries(child, prefix ? `${prefix}.${key}` : key),
  );
}

test("all locale dictionaries expose the English dictionary keys", async () => {
  const english = await loadDictionary("en");
  const expectedKeys = getEntries(english)
    .map(([key]) => key)
    .sort();

  for (const locale of ["ru", "kk"]) {
    const dictionary = await loadDictionary(locale);
    assert.deepEqual(
      getEntries(dictionary)
        .map(([key]) => key)
        .sort(),
      expectedKeys,
      locale,
    );
  }
});

test("all locale dictionary strings are non-empty", async () => {
  for (const locale of ["en", "ru", "kk"]) {
    const dictionary = await loadDictionary(locale);
    for (const [key, value] of getEntries(dictionary)) {
      assert.ok(
        typeof value === "string" && value.trim().length > 0,
        `${locale}:${key} should not be empty`,
      );
    }
  }
});

test("English is the default locale", async () => {
  const english = await loadDictionary("en");

  assert.equal(english.home.title, "Personal website");
});

const expectedCourses = [
  "Programming Principles I",
  "Programming Principles II",
  "Object-Oriented Programming",
  "Algorithms and Data Structures",
  "Databases",
  "Web Development",
  "Computer Architecture",
];

test("every locale lists the same completed courses with descriptions", async () => {
  for (const locale of ["en", "ru", "kk"]) {
    const { courses } = await loadDictionary(locale);

    assert.deepEqual(
      courses.items.map((item) => item.title),
      expectedCourses,
      locale,
    );
    for (const item of courses.items) {
      assert.ok(item.description.trim().length > 0, `${locale}:${item.title}`);
    }
  }
});

test("every locale describes degree, programme and year of the university", async () => {
  for (const locale of ["en", "ru", "kk"]) {
    const { education } = await loadDictionary(locale);

    assert.equal(education.university.facts.length, 3, locale);
    assert.ok(education.school.name.length > 0, locale);
  }
});

test("every locale shows the same life scenes in the same order", async () => {
  const expectedScenes = [
    "calisthenics",
    "nature",
    "friends",
    "pet",
    "books",
    "gamepad",
  ];

  for (const locale of ["en", "ru", "kk"]) {
    const { life } = await loadDictionary(locale);

    assert.equal(life.groups.length, 2, locale);
    assert.deepEqual(
      life.groups.flatMap((group) => group.tiles.map((tile) => tile.scene)),
      expectedScenes,
      locale,
    );
  }
});

test("every locale has plans copy and the same three goals", async () => {
  for (const locale of ["en", "ru", "kk"]) {
    const { plans } = await loadDictionary(locale);

    assert.ok(plans.heading && plans.statement && plans.detail, locale);
    assert.ok(plans.goalLabel && plans.bandLabel && plans.live, locale);
    assert.deepEqual(plans.targets, ["Kaspi", "Freedom", "Kolesa"], locale);
  }
});

test("every locale lists the same projects and skill folders", async () => {
  for (const locale of ["en", "ru", "kk"]) {
    const { projects, skills } = await loadDictionary(locale);

    assert.deepEqual(
      projects.items.map((project) => project.scene),
      ["lms", "repl", "board"],
      locale,
    );
    assert.equal(skills.categories.length, 5, locale);
    assert.equal(
      skills.categories.reduce((sum, { items }) => sum + items.length, 0),
      19,
      locale,
    );
    assert.ok(skills.counts.includes("{folders}"), locale);
    assert.ok(skills.counts.includes("{items}"), locale);
  }
});

test("every locale ships the privacy policy with the same structure", async () => {
  for (const locale of ["en", "ru", "kk"]) {
    const { privacy, contacts, footer } = await loadDictionary(locale);

    assert.equal(privacy.sections.length, 9, locale);
    assert.equal(privacy.storage.columns.length, 4, locale);
    assert.equal(privacy.storage.rows.length, 1, locale);
    assert.ok(contacts.copy && contacts.copied && contacts.write, locale);
    assert.ok(footer.copyright && footer.privacy && footer.home, locale);
  }
});
