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
  'space',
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
  // Edo (Bini). No ISO 639-1 code exists, so 639-3 it is — the same reason
  // Nigerian Pidgin is `pcm`.
  'bin',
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
    'space',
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

/**
 * Tags written out for a reader. The slug is the stable identity; this is what
 * a person sees, in a results page sentence as much as in the picker, so each
 * one has to read naturally after "Because you liked Interstellar:".
 */
export const TAG_LABELS: Record<Tag, string> = {
  // Mood
  bleak: 'bleak',
  'darkly-funny': 'darkly funny',
  dreamlike: 'dreamlike',
  'feel-good': 'feel-good',
  gritty: 'gritty',
  hopeful: 'hopeful',
  melancholy: 'melancholy',
  quiet: 'quiet',
  satirical: 'satirical',
  tender: 'tender',
  tense: 'tense',
  violent: 'violent',
  whimsical: 'whimsical',
  'slow-burn': 'slow burn',
  // Plot
  'twist-ending': 'a twist ending',
  'ambiguous-ending': 'an ambiguous ending',
  'non-linear': 'a non-linear story',
  'ensemble-cast': 'an ensemble cast',
  'based-on-true-story': 'based on a true story',
  'con-artists': 'con artists',
  'detective-investigation': 'a detective investigation',
  'epic-scale': 'epic scale',
  'escape-plan': 'an escape plan',
  'first-love': 'first love',
  'gang-life': 'gang life',
  'ghost-story': 'a ghost story',
  heist: 'a heist',
  kidnapping: 'a kidnapping',
  'love-triangle': 'a love triangle',
  'missing-person': 'a missing person',
  'murder-mystery': 'a murder mystery',
  'political-intrigue': 'political intrigue',
  'rags-to-riches': 'rags to riches',
  rivalry: 'rivalry',
  'secret-identity': 'a secret identity',
  'serial-killer': 'a serial killer',
  'sports-underdog': 'a sporting underdog',
  'supernatural-threat': 'a supernatural threat',
  undercover: 'going undercover',
  'village-vs-city': 'village against city',
  'wedding-chaos': 'wedding chaos',
  'witchcraft-and-juju': 'witchcraft and juju',
  // Theme
  'class-divide': 'the class divide',
  'coming-of-age': 'coming of age',
  corruption: 'corruption',
  'faith-and-doubt': 'faith and doubt',
  'family-secrets': 'family secrets',
  'female-friendship': 'female friendship',
  'fish-out-of-water': 'a fish out of water',
  'forbidden-love': 'forbidden love',
  'found-family': 'a found family',
  'generational-conflict': 'generational conflict',
  grief: 'grief',
  identity: 'identity',
  'immigrant-experience': 'the immigrant experience',
  isolation: 'isolation',
  'justice-system': 'the justice system',
  loneliness: 'loneliness',
  'loyalty-tested': 'loyalty tested',
  'marriage-under-strain': 'a marriage under strain',
  'mental-health': 'mental health',
  motherhood: 'motherhood',
  obsession: 'obsession',
  'parent-child': 'parent and child',
  poverty: 'poverty',
  'power-and-greed': 'power and greed',
  redemption: 'redemption',
  revenge: 'revenge',
  sacrifice: 'sacrifice',
  'second-chances': 'second chances',
  'self-discovery': 'self-discovery',
  'sibling-bond': 'a sibling bond',
  'small-town-life': 'small-town life',
  survival: 'survival',
  'tradition-vs-modernity': 'tradition against modernity',
  'war-and-its-cost': 'the cost of war',
  workplace: 'working life',
  // Setting and premise
  'artificial-intelligence': 'artificial intelligence',
  'at-sea': 'the sea',
  'big-city': 'a big city',
  courtroom: 'a courtroom',
  dystopia: 'a dystopia',
  hospital: 'a hospital',
  infiltration: 'infiltrating a household',
  outbreak: 'an outbreak',
  prison: 'prison',
  'road-trip': 'a road trip',
  'royal-court': 'a royal court',
  'school-life': 'school life',
  'science-and-discovery': 'science and discovery',
  'show-business': 'show business',
  'single-location': 'a single location',
  space: 'space',
  'supernatural-world': 'a supernatural world',
  'time-bending': 'time-bending',
  'time-loop': 'a time loop',
  'village-life': 'village life',
  'war-zone': 'a war zone',
};

/**
 * An industry's label, for a movie that may not have one. A community
 * submitter is allowed to say "Not sure", and an absence is shown as an
 * absence rather than guessed at or filled with a placeholder.
 */
export const industryLabel = (industry?: Industry): string =>
  industry ? INDUSTRY_LABELS[industry] : 'Unknown';

/** Countries, for the results filter. */
export const COUNTRY_LABELS: Record<CountryCode, string> = {
  AR: 'Argentina',
  AU: 'Australia',
  BR: 'Brazil',
  CA: 'Canada',
  CN: 'China',
  DE: 'Germany',
  DK: 'Denmark',
  ES: 'Spain',
  FR: 'France',
  GB: 'United Kingdom',
  GH: 'Ghana',
  HK: 'Hong Kong',
  IE: 'Ireland',
  IN: 'India',
  IR: 'Iran',
  IT: 'Italy',
  JP: 'Japan',
  KE: 'Kenya',
  KR: 'South Korea',
  MX: 'Mexico',
  NG: 'Nigeria',
  NZ: 'New Zealand',
  PL: 'Poland',
  RU: 'Russia',
  SE: 'Sweden',
  SN: 'Senegal',
  TH: 'Thailand',
  TR: 'Türkiye',
  TW: 'Taiwan',
  US: 'United States',
  ZA: 'South Africa',
};

/** Languages, for the results filter. Endonyms are not used: the interface is
 * in English and the filter has to be scannable by someone who does not read
 * the script. */
export const LANGUAGE_LABELS: Record<LanguageCode, string> = {
  ar: 'Arabic',
  bin: 'Edo',
  bn: 'Bengali',
  da: 'Danish',
  de: 'German',
  en: 'English',
  es: 'Spanish',
  fa: 'Persian',
  fr: 'French',
  ha: 'Hausa',
  hi: 'Hindi',
  ig: 'Igbo',
  it: 'Italian',
  ja: 'Japanese',
  kn: 'Kannada',
  ko: 'Korean',
  ml: 'Malayalam',
  mr: 'Marathi',
  pcm: 'Nigerian Pidgin',
  pl: 'Polish',
  pt: 'Portuguese',
  ru: 'Russian',
  sv: 'Swedish',
  sw: 'Swahili',
  ta: 'Tamil',
  te: 'Telugu',
  th: 'Thai',
  tr: 'Turkish',
  ur: 'Urdu',
  wo: 'Wolof',
  yo: 'Yoruba',
  zh: 'Chinese',
  zu: 'Zulu',
};
