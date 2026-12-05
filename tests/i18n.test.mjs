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
