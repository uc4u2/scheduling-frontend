export function formatMinorUnitsForInput(value) {
  if (value === null || value === undefined || value === "") return "";
  if (!Number.isInteger(Number(value))) return "";
  const minor = Number(value);
  if (minor < 0) return "";
  return `${Math.floor(minor / 100)}.${String(minor % 100).padStart(2, "0")}`;
}

export function parseCurrencyInputToMinor(value) {
  const normalized = String(value ?? "").trim();
  if (!normalized) return { value: null, error: "Enter a discount amount." };
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    return { value: null, error: "Use a positive amount with no more than two decimal places." };
  }
  const [whole, fraction = ""] = normalized.split(".");
  const minor = Number(whole) * 100 + Number(`${fraction}00`.slice(0, 2));
  if (!Number.isSafeInteger(minor) || minor <= 0) return { value: null, error: "Enter an amount greater than zero." };
  return { value: minor, error: "" };
}

export function parseMaximumRedemptions(value) {
  const normalized = String(value ?? "").trim();
  if (!normalized) return { value: null, error: "" };
  if (!/^[1-9]\d*$/.test(normalized)) return { value: null, error: "Enter a positive whole number or leave this blank for unlimited." };
  const result = Number(normalized);
  if (!Number.isSafeInteger(result)) return { value: null, error: "Enter a smaller positive whole number." };
  return { value: result, error: "" };
}
