import { sayingsMode } from '@manabi/core';
import type { PracticeModeOption, Saying } from '@manabi/core';
import { COUNTRIES, COUNTRY_CODES, REGIONS } from './countries';
import type { CountryCode } from './countries';
import { LISTED } from './sayingList';
import type { ListedSaying } from './sayingList';

// FR-267, FR-268 (#607): common Spanish sayings, a practice mode (FR-246) in which the learner
// picks the countries.

/** The option ids that are no country. */
const WIDE = 'wide';
const UNSURE = 'unsure';

/** Where a saying is used, as its card says it. */
function whereText({ where }: ListedSaying): string {
  if (where === WIDE) return 'Used widely';
  if (where === UNSURE) return 'Not sure where';
  const names = where.split(' ').map((c) => REGIONS[c]?.name ?? COUNTRIES[c as CountryCode]);
  return names.join(', ');
}

/** The picker options a saying belongs to: its countries, "used widely" or "not sure where". */
const groupsOf = ({ where }: ListedSaying): readonly string[] =>
  where.split(' ').flatMap((code): readonly string[] => REGIONS[code]?.countries ?? [code]);

/** The sayings with the same meaning that other countries use. */
function elsewhere(saying: ListedSaying): string | null {
  const others = LISTED.filter(
    (other) => saying.same && other.same === saying.same && other.where !== saying.where,
  );
  if (others.length === 0) return null;
  const said = others.map((o) => `${o.text} (${o.where === WIDE ? 'used widely' : whereText(o)})`);
  return `Others say: ${said.join('; ')}.`;
}

export const SAYINGS: readonly Saying[] = LISTED.map((saying) => ({
  ...saying,
  note: [saying.note, elsewhere(saying)].filter(Boolean).join(' ') || null,
  groups: groupsOf(saying),
  groupText: whereText(saying),
}));

const option = (id: string, label: string): PracticeModeOption => ({
  id,
  label,
  // Nothing teaches a country: it is a choice. The course teaches what is used widely.
  teachingItemKey: null,
  ticked: id === WIDE,
  itemTypes: [],
});

/** Only the countries that have a saying of their own. */
const used = new Set(SAYINGS.flatMap((saying) => saying.groups ?? []));

export const spanishSayings = sayingsMode({
  title: 'Common sayings (refranes)',
  description: `${SAYINGS.length} proverbs and idioms that people really use, such as En boca cerrada no entran moscas (flies don't enter a closed mouth). Many belong to one country: pick the ones you want.`,
  recommendedFrom: { levelCode: 'A2', unit: 1 },
  sayings: SAYINGS,
  levels: ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
  options: [
    option(WIDE, 'Used widely'),
    ...COUNTRY_CODES.filter((code) => used.has(code)).map((code) => option(code, COUNTRIES[code])),
    option(UNSURE, 'Not sure where'),
  ],
  sharedGroup: WIDE,
  groupLabel: 'Where',
  spoken: ({ text }) => text,
  // Spanish is written as it sounds.
  reading: () => null,
});
