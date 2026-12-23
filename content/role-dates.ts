// Works out which roles are current from the `dates` text already on each
// record, so "Right now" on Profile needs no separate flag to maintain.
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export type RoleSpan = { first: string; last: string | null };
type Dated = { dates: string; rightNow?: boolean };

const pad = (value: number) => String(value).padStart(2, "0");

/** "Dec 2026 — Jan 2027", "Jul — Dec 2026" or "From Dec 2026", as whole months. */
export function roleSpan(dates: string): RoleSpan | null {
  const found = [...dates.matchAll(/\b([A-Za-z]{3})[a-z]*\.?(?:\s+(\d{4}))?/g)]
    .map(([, name, year]) => ({ month: MONTHS.indexOf(name.toLowerCase()) + 1, year: Number(year) || null }))
    .filter(({ month }) => month > 0);
  const start = found[0];
  const end = found.at(-1);
  const startYear = start?.year ?? end?.year;
  if (!start || !end || !startYear) return null;
  const first = `${startYear}-${pad(start.month)}-01`;
  if (/^\s*(from|starts?|since)\b|\b(present|now|ongoing)\b/i.test(dates)) return { first, last: null };
  if (!end.year) return null;
  const days = new Date(Date.UTC(end.year, end.month, 0)).getUTCDate();
  return { first, last: `${end.year}-${pad(end.month)}-${pad(days)}` };
}

/** Roles whose dates include `day` (YYYY-MM-DD). `rightNow: false` opts one out. */
export function currentRoles<Role extends Dated>(roles: readonly Role[], day: string): Role[] {
  return roles.filter((role) => {
    const span = role.rightNow === false ? null : roleSpan(role.dates);
    return span !== null && span.first <= day && (span.last === null || day <= span.last);
  });
}

/** Today in Singapore, where the roles are dated, whatever the visitor's zone. */
export function singaporeDay(now = new Date()) {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Singapore" });
}
