export interface TaxonomyOption {
  id: string;
  label: string;
  aliases: string[];
}
export type TaxonomyGroup = "categories" | "mediums" | "styles" | "formats";
export interface ArtworkTaxonomyFields {
  category: string;
  categoryKey: string;
  mediums: string[];
  medium: string;
  style: string;
  format: string;
  taxonomyVersion: number;
  legacyCategory?: string;
}
export const taxonomy: {
  version: number;
  categories: TaxonomyOption[];
  mediums: TaxonomyOption[];
  styles: TaxonomyOption[];
  formats: TaxonomyOption[];
};
export function slug(value: unknown): string;
export function match(
  group: TaxonomyGroup,
  value: unknown,
): TaxonomyOption | undefined;
export function labelFor(group: TaxonomyGroup, value: unknown): string;
export function inferArtworkTaxonomy(data: Record<string, any>): {
  fields: ArtworkTaxonomyFields;
  notes: string[];
};
export function validateArtworkTaxonomy(
  data: Record<string, any>,
): ArtworkTaxonomyFields;
