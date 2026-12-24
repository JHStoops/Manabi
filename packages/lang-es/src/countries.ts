/** The countries where Spanish is spoken, by ISO 3166-1 code, with their names on screen. */
export const COUNTRIES = {
  AR: 'Argentina',
  BO: 'Bolivia',
  CL: 'Chile',
  CO: 'Colombia',
  CR: 'Costa Rica',
  CU: 'Cuba',
  DO: 'Dominican Republic',
  EC: 'Ecuador',
  SV: 'El Salvador',
  GT: 'Guatemala',
  HN: 'Honduras',
  MX: 'Mexico',
  NI: 'Nicaragua',
  PA: 'Panama',
  PY: 'Paraguay',
  PE: 'Peru',
  PR: 'Puerto Rico',
  ES: 'Spain',
  UY: 'Uruguay',
  VE: 'Venezuela',
} as const;

export type CountryCode = keyof typeof COUNTRIES;

export const COUNTRY_CODES = Object.keys(COUNTRIES) as CountryCode[];

/** Groups of countries that a source names as one. */
export const REGIONS: Record<string, { name: string; countries: readonly CountryCode[] }> = {
  LATAM: { name: 'Latin America', countries: COUNTRY_CODES.filter((code) => code !== 'ES') },
  SOUTH: {
    name: 'South America',
    countries: ['AR', 'BO', 'CL', 'CO', 'EC', 'PY', 'PE', 'UY', 'VE'],
  },
};
