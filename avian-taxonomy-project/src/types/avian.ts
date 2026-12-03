export interface AvianLineage {
  class: string;
  order: string;
  family: string;
  genus: string;
}

export interface AvianAssembly {
  accession: string;
  name: string;
  level: string;
  releaseDate: string;
  submitter: string;
}

export interface AvianGenomics {
  genomeSizeBp: number | null;
  ungappedLengthBp: number | null;
  gcPercent: number | null;
  scaffoldN50: number | null;
  contigN50: number | null;
  chromosomeCount: number | null;
}

export interface AvianEvolution {
  clade: string;
  orderSummary: string;
  convergentHighlights: string[];
  conservedGenes: Record<string, string>;
}

export interface BirdSpecies {
  taxid: number;
  scientificName: string;
  commonName: string;
  lineage: AvianLineage;
  assembly: AvianAssembly;
  genomics: AvianGenomics;
  evolution: AvianEvolution;
}

export interface OrderAnnotation {
  clade: string;
  summary: string;
  convergentHighlights: string[];
  keyGenes: Record<string, string>;
}

export interface AvianDataset {
  metadata: {
    source: string;
    taxon: { name: string; taxid: number };
    generatedAt: string;
    counts: { species: number; orders: number; families: number };
  };
  orderAnnotations: Record<string, OrderAnnotation>;
  species: BirdSpecies[];
}

export interface IComparativeGenomicsService {
  compareSpecies(speciesA: BirdSpecies, speciesB: BirdSpecies): Promise<string>;
}