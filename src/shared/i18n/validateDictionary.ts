type DictionaryValue =
  | string
  | readonly DictionaryValue[]
  | { readonly [key: string]: DictionaryValue };

function getKeys(value: DictionaryValue, prefix = ""): string[] {
  if (typeof value === "string") {
    return [prefix];
  }

  return Object.entries(value).flatMap(([key, child]) =>
    getKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

export function validateDictionaryShape(
  reference: DictionaryValue,
  candidate: DictionaryValue,
  candidateName: string,
): void {
  const referenceKeys = new Set(getKeys(reference));
  const candidateKeys = new Set(getKeys(candidate));
  const missingKeys = [...referenceKeys].filter(
    (key) => !candidateKeys.has(key),
  );
  const extraKeys = [...candidateKeys].filter((key) => !referenceKeys.has(key));

  if (missingKeys.length > 0 || extraKeys.length > 0) {
    throw new Error(
      `${candidateName} dictionary keys do not match English. Missing: ${missingKeys.join(", ") || "none"}. Extra: ${extraKeys.join(", ") || "none"}.`,
    );
  }
}
