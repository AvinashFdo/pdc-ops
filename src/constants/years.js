export const YEARS = [2026, 2027, 2028, 2029, 2030];

const isSupportedYear = y => Number.isInteger(y) && YEARS.includes(y);

// Order: this session's pick, the admin default, the current year, then 2026.
export function getInitialYear(defaultYear) {
  let saved = NaN;
  try {
    saved = Number(sessionStorage.getItem("pdc-selected-year"));
  } catch {
    // storage unavailable - fall through to the other sources
  }
  if (isSupportedYear(saved)) return saved;
  if (isSupportedYear(defaultYear)) return defaultYear;
  const current = new Date().getFullYear();
  return isSupportedYear(current) ? current : 2026;
}
