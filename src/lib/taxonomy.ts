/**
 * The fixed lists. Genres, tags, industries, countries and languages are only
 * ever drawn from here — never free text, in core data or community
 * submissions.
 */

export const GENRES = [
  'action',
  'adventure',
  'animation',
  'biography',
  'comedy',
  'crime',
  'documentary',
  'drama',
  'family',
  'fantasy',
  'historical',
  'horror',
  'musical',
  'mystery',
  'romance',
  'sci-fi',
  'thriller',
  'war',
] as const;

/**
 * Tags are specific: mood, theme and plot shape. They are what the matcher
 * actually leans on, so they are deliberately narrower than genres.
 */
export const TAGS = [
  // Mood
  'bleak',
  'darkly-funny',
  'dreamlike',
  'feel-good',
  'gritty',
  'hopeful',
  'melancholy',
  'quiet',
  'satirical',
  'tender',
  'tense',
  'violent',
  'whimsical',
  // Pace and shape
  'slow-burn',
  'twist-ending',
  'ambiguous-ending',
  'non-linear',
  'single-location',
  'ensemble-cast',
  'road-trip',
  // Theme
  'class-divide',
  'coming-of-age',
  'corruption',
  'faith-and-doubt',
  'family-secrets',
  'female-friendship',
  'fish-out-of-water',
  'forbidden-love',
  'found-family',
  'generational-conflict',
  'grief',
  'identity',
  'immigrant-experience',
  'isolation',
  'justice-system',
  'loneliness',
  'loyalty-tested',
  'marriage-under-strain',
  'mental-health',
  'motherhood',
  'obsession',
  'parent-child',
  'poverty',
  'power-and-greed',
  'redemption',
  'revenge',
  'sacrifice',
  'second-chances',
  'self-discovery',
  'sibling-bond',
  'small-town-life',
  'survival',
  'tradition-vs-modernity',
  'war-and-its-cost',
  'workplace',
  // Plot
  'based-on-true-story',
  'con-artists',
  'courtroom',
  'detective-investigation',
  'dystopia',
  'epic-scale',
  'escape-plan',
  'first-love',
  'gang-life',
  'ghost-story',
  'heist',
  'kidnapping',
  'love-triangle',
  'missing-person',
  'murder-mystery',
  'political-intrigue',
  'prison',
  'rags-to-riches',
  'rivalry',
  'secret-identity',
  'serial-killer',
  'sports-underdog',
  'supernatural-threat',
  'time-loop',
  'undercover',
  'village-vs-city',
  'wedding-chaos',
  'witchcraft-and-juju',
  // Setting and premise: where it happens and what the situation is. Added
  // because mood and theme alone could not tell a space-and-physics film from
  // a sentimental drama that happens to share "grief" and "hopeful".
  'artificial-intelligence',
  'at-sea',
  'big-city',
  'hospital',
  'infiltration',
  'outbreak',
  'royal-court',
  'school-life',
  'science-and-discovery',
  'show-business',
  'supernatural-world',
  'time-bending',
  'village-life',
  'war-zone',
] as const;

export const INDUSTRIES = [
  'nollywood',
  'hollywood',
  'bollywood',
  'kollywood',
  'tollywood',
  'korean',
  'british',
  'other',
] as const;

/** ISO 3166-1 alpha-2. */
export const COUNTRIES = [
  'AR',
  'AU',
  'BR',
  'CA',
  'CN',
  'DE',
  'DK',
  'ES',
  'FR',
  'GB',
  'GH',
  'HK',
  'IE',
  'IN',
  'IR',
  'IT',
  'JP',
  'KE',
  'KR',
  'MX',
  'NG',
  'NZ',
  'PL',
  'RU',
  'SE',
  'SN',
  'TH',
  'TR',
  'TW',
  'US',
  'ZA',
] as const;

/** ISO 639-1 where a code exists, otherwise ISO 639-3 (`pcm` = Nigerian Pidgin). */
export const LANGUAGES = [
  'ar',
  'bn',
  'da',
  'de',
  'en',
  'es',
  'fa',
  'fr',
  'ha',
  'hi',
  'ig',
  'it',
  'ja',
  'kn',
  'ko',
  'ml',
  'mr',
  'pcm',
  'pl',
  'pt',
  'ru',
  'sv',
  'sw',
  'ta',
  'te',
  'th',
  'tr',
  'ur',
  'wo',
  'yo',
  'zh',
  'zu',
] as const;

export type Genre = (typeof GENRES)[number];
export type Tag = (typeof TAGS)[number];
export type Industry = (typeof INDUSTRIES)[number];
export type CountryCode = (typeof COUNTRIES)[number];
export type LanguageCode = (typeof LANGUAGES)[number];

export const GENRE_SET: ReadonlySet<string> = new Set(GENRES);
export const TAG_SET: ReadonlySet<string> = new Set(TAGS);
export const INDUSTRY_SET: ReadonlySet<string> = new Set(INDUSTRIES);
export const COUNTRY_SET: ReadonlySet<string> = new Set(COUNTRIES);
export const LANGUAGE_SET: ReadonlySet<string> = new Set(LANGUAGES);

export const isGenre = (v: string): v is Genre => GENRE_SET.has(v);
export const isTag = (v: string): v is Tag => TAG_SET.has(v);
export const isIndustry = (v: string): v is Industry => INDUSTRY_SET.has(v);
export const isCountryCode = (v: string): v is CountryCode => COUNTRY_SET.has(v);
export const isLanguageCode = (v: string): v is LanguageCode =>
  LANGUAGE_SET.has(v);

/**
 * Display labels. Typed as a complete Record, so adding a genre or industry to
 * the lists above will not compile until it has a label here.
 */
export const GENRE_LABELS: Record<Genre, string> = {
  action: 'Action',
  adventure: 'Adventure',
  animation: 'Animation',
  biography: 'Biography',
  comedy: 'Comedy',
  crime: 'Crime',
  documentary: 'Documentary',
  drama: 'Drama',
  family: 'Family',
  fantasy: 'Fantasy',
  historical: 'Historical',
  horror: 'Horror',
  musical: 'Musical',
  mystery: 'Mystery',
  romance: 'Romance',
  'sci-fi': 'Sci-Fi',
  thriller: 'Thriller',
  war: 'War',
};

export const INDUSTRY_LABELS: Record<Industry, string> = {
  nollywood: 'Nollywood',
  hollywood: 'Hollywood',
  bollywood: 'Bollywood',
  kollywood: 'Kollywood',
  tollywood: 'Tollywood',
  korean: 'Korean',
  british: 'British',
  other: 'Other',
};

/**
 * Tags grouped for the picker, so the user is never shown all 83 at once.
 *
 * Four groups: how it feels, what it is about, what happens, and where and
 * under what premise. Structural tags like `non-linear` and `ensemble-cast`
 * sit under `plot`, because they describe how the plot is told; `slow-burn`
 * sits under `mood`, because what it describes is the feel of the pacing.
 * `courtroom`, `prison`, `road-trip`, `single-location`, `dystopia` and
 * `time-loop` moved into `setting` — they always described a place or a
 * premise rather than an event.
 *
 * Every tag belongs to exactly one group. `npm run validate` fails if a tag is
 * missing from here or listed twice, so a new tag cannot quietly vanish from
 * the picker.
 */
export const TAG_GROUPS = {
  mood: [
    'bleak',
    'darkly-funny',
    'dreamlike',
    'feel-good',
    'gritty',
    'hopeful',
    'melancholy',
    'quiet',
    'satirical',
    'slow-burn',
    'tender',
    'tense',
    'violent',
    'whimsical',
  ],
  theme: [
    'class-divide',
    'coming-of-age',
    'corruption',
    'faith-and-doubt',
    'family-secrets',
    'female-friendship',
    'fish-out-of-water',
    'forbidden-love',
    'found-family',
    'generational-conflict',
    'grief',
    'identity',
    'immigrant-experience',
    'isolation',
    'justice-system',
    'loneliness',
    'loyalty-tested',
    'marriage-under-strain',
    'mental-health',
    'motherhood',
    'obsession',
    'parent-child',
    'poverty',
    'power-and-greed',
    'redemption',
    'revenge',
    'sacrifice',
    'second-chances',
    'self-discovery',
    'sibling-bond',
    'small-town-life',
    'survival',
    'tradition-vs-modernity',
    'war-and-its-cost',
    'workplace',
  ],
  plot: [
    'ambiguous-ending',
    'based-on-true-story',
    'con-artists',
    'detective-investigation',
    'ensemble-cast',
    'epic-scale',
    'escape-plan',
    'first-love',
    'gang-life',
    'ghost-story',
    'heist',
    'kidnapping',
    'love-triangle',
    'missing-person',
    'murder-mystery',
    'non-linear',
    'political-intrigue',
    'rags-to-riches',
    'rivalry',
    'secret-identity',
    'serial-killer',
    'sports-underdog',
    'supernatural-threat',
    'twist-ending',
    'undercover',
    'village-vs-city',
    'wedding-chaos',
    'witchcraft-and-juju',
  ],
  setting: [
    'artificial-intelligence',
    'at-sea',
    'big-city',
    'courtroom',
    'dystopia',
    'hospital',
    'infiltration',
    'outbreak',
    'prison',
    'road-trip',
    'royal-court',
    'school-life',
    'science-and-discovery',
    'show-business',
    'single-location',
    'supernatural-world',
    'time-bending',
    'time-loop',
    'village-life',
    'war-zone',
  ],
} as const satisfies Record<string, readonly Tag[]>;

export type TagGroup = keyof typeof TAG_GROUPS;

export const TAG_GROUP_ORDER: readonly TagGroup[] = [
  'mood',
  'theme',
  'plot',
  'setting',
];

export const TAG_GROUP_LABELS: Record<TagGroup, string> = {
  mood: 'Mood',
  theme: 'Theme',
  plot: 'Plot',
  setting: 'Setting and premise',
};
