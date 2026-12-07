/** A run of text: plain, highlighted placeholder (`h`), bold (`b`) or italic (`i`). */
export type Seg = string | { h: string } | { b: string } | { i: string };

export type Block =
  | ["p", Seg[]]
  | ["q", Seg[]]
  | ["ul", Seg[][]]
  /** Table: header cells, then rows of cells. */
  | ["tbl", Seg[][], Seg[][][]];

export type LegalBody = { label: string; intro: Block[]; arts: { h: string; blocks: Block[] }[] };

export type LegalDoc = {
  /** Canonical URL slug: /legal/<slug>. */
  slug: string;
  /** Slug used by the design in French (kept as an alias). */
  frSlug: string;
  /** Slug used by the design in English (kept as an alias). */
  enSlug: string;
  fr: LegalBody;
  en: LegalBody;
};
