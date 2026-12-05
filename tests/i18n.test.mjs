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

function getKeys(value, prefix = "") {
  if (typeof value === "string") {
    return [prefix];
  }

  return Object.entries(value).flatMap(([key, child]) =>
    getKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

test("all locale dictionaries expose the English dictionary keys", async () => {
  const english = await loadDictionary("en");
  const expectedKeys = getKeys(english).sort();

  for (const locale of ["ru", "kk"]) {
    const dictionary = await loadDictionary(locale);
    assert.deepEqual(getKeys(dictionary).sort(), expectedKeys, locale);
  }
});

test("English is the default locale", async () => {
  const english = await loadDictionary("en");

  assert.equal(english.home.title, "Personal website");
});
