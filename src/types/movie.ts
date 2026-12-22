import type {
  CountryCode,
  Genre,
  Industry,
  LanguageCode,
  Tag,
} from '@/lib/taxonomy';

/**
 * One movie. Core movies are loaded from `data/movies.json`; community
 * submissions will arrive later from Firestore in exactly this shape.
 */
export interface Movie {
  /** Kebab-case slug, usually `title-year`. Unique across all sources. */
  id: string;
  title: string;
  /** Year of first release. */
  year: number;
  director: string;
  /** ISO 3166-1 alpha-2 codes. At least one. */
  countries: CountryCode[];
  industry: Industry;
  /** Main languages only, ISO 639-1 or (where none exists) ISO 639-3. */
  languages: LanguageCode[];
  /** 1-3 genres. */
  genres: Genre[];
  /** 4-9 tags. */
  tags: Tag[];
  source: 'core' | 'community';
  /** Core movies are always `approved`. Community ones start `pending`. */
  status: 'pending' | 'approved';
}
