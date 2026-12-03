import React, { useState } from "react";
import { CONSERVED_GENES } from "../hooks/useComparisonSelection";
import type { BirdSpecies, IComparativeGenomicsService } from "../types/avian";

interface ComparisonSummary {
  sharedRanks: {
    order: boolean;
    family: boolean;
    genus: boolean;
  };
  sharedGenes: string[];
  convergentNote: string | null;
}

interface SpeciesComparisonDrawerProps {
  selectedSpecies: BirdSpecies[];
  isDrawerOpen: boolean;
  setIsDrawerOpen: (open: boolean) => void;
  removeSpecies: (taxid: number) => void;
  clearComparison: () => void;
  comparisonSummary: ComparisonSummary | null;
  genomicsService?: IComparativeGenomicsService;
}

function formatMb(bp: number | null | undefined): string {
  if (typeof bp !== "number" || Number.isNaN(bp)) return "—";
  return `${(bp / 1_000_000).toFixed(1)} Mb`;
}

function formatNumber(val: number | null | undefined): string {
  if (typeof val !== "number" || Number.isNaN(val)) return "—";
  return val.toLocaleString();
}

export const SpeciesComparisonDrawer: React.FC<SpeciesComparisonDrawerProps> = ({
  selectedSpecies,
  isDrawerOpen,
  setIsDrawerOpen,
  removeSpecies,
  clearComparison,
  comparisonSummary,
  genomicsService,
}) => {
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [isLoadingNote, setIsLoadingNote] = useState(false);

  if (selectedSpecies.length === 0) {
    return null;
  }

  const [birdA, birdB] = selectedSpecies;

  const handleRunComparativeAnalysis = async () => {
    if (!genomicsService || !birdA || !birdB) return;
    setIsLoadingNote(true);
    setAiNote(null);
    try {
      const summary = await genomicsService.compareSpecies(birdA, birdB);
      setAiNote(summary);
    } catch {
      setAiNote("Unable to run comparative genomics synthesis right now.");
    } finally {
      setIsLoadingNote(false);
    }
  };

  // Compact bottom bar when 1 species is selected (or 2 are selected while drawer is closed)
  if (selectedSpecies.length === 1 || !isDrawerOpen) {
    return (
      <div className="fixed bottom-4 inset-x-0 z-30 flex justify-center px-4 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-900/95 px-4 py-3 text-slate-100 shadow-xl backdrop-blur">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-medium text-emerald-400">Compare:</span>
            {selectedSpecies.map((bird) => (
              <span
                key={bird.taxid}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-100"
              >
                {bird.commonName || bird.scientificName}
                <button
                  type="button"
                  onClick={() => removeSpecies(bird.taxid)}
                  aria-label={`Remove ${bird.scientificName}`}
                  className="text-slate-400 hover:text-white"
                >
                  ×
                </button>
              </span>
            ))}
            {selectedSpecies.length === 1 && (
              <span className="text-xs text-slate-400">
                Select one more species to compare
              </span>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2">
            {selectedSpecies.length === 2 && (
              <button
                type="button"
                onClick={() => setIsDrawerOpen(true)}
                className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Open Comparison
              </button>
            )}
            <button
              type="button"
              onClick={clearComparison}
              className="rounded-lg px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
            >
              Clear
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <aside
      aria-label="Species Comparison Drawer"
      className="fixed inset-y-0 right-0 z-40 flex w-full max-w-2xl flex-col border-l border-slate-800 bg-slate-950 text-slate-100 shadow-2xl"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-white">
            Side-by-Side Species Comparison
          </h2>
          <p className="text-xs text-slate-400">
            Taxonomy, assembly metrics, and conserved avian loci
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={clearComparison}
            className="rounded-md px-2.5 py-1.5 text-xs text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={() => setIsDrawerOpen(false)}
            aria-label="Close comparison drawer"
            className="rounded-md border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
          >
            Close
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
        {/* Species Column Headers */}
        <div className="grid grid-cols-2 gap-4">
          {[birdA, birdB].map((bird) => (
            <div
              key={bird.taxid}
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-white">
                    {bird.commonName || bird.scientificName}
                  </div>
                  <div className="text-xs italic text-slate-400">
                    {bird.scientificName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeSpecies(bird.taxid)}
                  className="text-xs text-slate-400 hover:text-rose-400"
                >
                  Remove
                </button>
              </div>
              <div className="mt-2 text-[11px] text-slate-400">
                TaxID: <span className="tabular-nums text-slate-300">{bird.taxid}</span> ·{" "}
                <span>{bird.assembly.level}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Taxonomic Relationship */}
        {comparisonSummary && (
          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Taxonomic Relationship
            </h3>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {(["order", "family", "genus"] as const).map((rank) => {
                const isShared = comparisonSummary.sharedRanks[rank];
                return (
                  <div
                    key={rank}
                    className={`rounded-lg border p-2.5 ${
                      isShared
                        ? "border-emerald-500/40 bg-emerald-950/30 text-emerald-200"
                        : "border-slate-800 bg-slate-900/50 text-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between font-medium capitalize">
                      <span>{rank}</span>
                      <span className="text-[11px]">
                        {isShared ? "Shared" : "Distinct"}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[11px] text-slate-400">
                      {birdA.lineage[rank]} vs. {birdB.lineage[rank]}
                    </div>
                  </div>
                );
              })}
            </div>

            {comparisonSummary.convergentNote && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-200">
                {comparisonSummary.convergentNote}
              </div>
            )}
          </section>
        )}

        {/* Genomic Metrics Table */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Genome Assembly Metrics
          </h3>
          <div className="overflow-hidden rounded-xl border border-slate-800">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-slate-900 text-slate-400">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Metric</th>
                  <th className="px-3.5 py-2.5 font-medium">{birdA.scientificName}</th>
                  <th className="px-3.5 py-2.5 font-medium">{birdB.scientificName}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 bg-slate-950 tabular-nums">
                <tr>
                  <td className="px-3.5 py-2.5 text-slate-400">Genome Size</td>
                  <td className="px-3.5 py-2.5 text-slate-100">
                    {formatMb(birdA.genomics.genomeSizeBp)}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-100">
                    {formatMb(birdB.genomics.genomeSizeBp)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2.5 text-slate-400">Chromosomes</td>
                  <td className="px-3.5 py-2.5 text-slate-100">
                    {formatNumber(birdA.genomics.chromosomeCount)}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-100">
                    {formatNumber(birdB.genomics.chromosomeCount)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2.5 text-slate-400">GC Content</td>
                  <td className="px-3.5 py-2.5 text-slate-100">
                    {birdA.genomics.gcPercent != null
                      ? `${birdA.genomics.gcPercent.toFixed(1)}%`
                      : "—"}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-100">
                    {birdB.genomics.gcPercent != null
                      ? `${birdB.genomics.gcPercent.toFixed(1)}%`
                      : "—"}
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2.5 text-slate-400">Scaffold N50</td>
                  <td className="px-3.5 py-2.5 text-slate-100">
                    {formatMb(birdA.genomics.scaffoldN50)}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-100">
                    {formatMb(birdB.genomics.scaffoldN50)}
                  </td>
                </tr>
                <tr>
                  <td className="px-3.5 py-2.5 text-slate-400">Contig N50</td>
                  <td className="px-3.5 py-2.5 text-slate-100">
                    {formatMb(birdA.genomics.contigN50)}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-100">
                    {formatMb(birdB.genomics.contigN50)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Conserved Genes */}
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Conserved Avian Genes
          </h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {CONSERVED_GENES.map((gene) => {
              const noteA = birdA.evolution.conservedGenes[gene];
              const noteB = birdB.evolution.conservedGenes[gene];
              const bothPresent = Boolean(noteA && noteB);

              return (
                <div
                  key={gene}
                  className={`rounded-lg border p-3 text-xs ${
                    bothPresent
                      ? "border-sky-500/35 bg-sky-950/20"
                      : "border-slate-800 bg-slate-900/40"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono font-semibold text-slate-100">
                    <span>{gene}</span>
                    <span className="text-[10px] font-sans text-slate-400">
                      {bothPresent ? "Both" : noteA ? "A only" : noteB ? "B only" : "N/A"}
                    </span>
                  </div>
                  <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-slate-400">
                    {noteA || noteB || "No annotation recorded for this locus."}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Future Bedrock Comparative Genomics Hook */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Comparative Genomics Synthesis (Iteration 2)
              </h3>
              <p className="text-[11px] text-slate-400">
                Connects to your AWS Lambda + Amazon Bedrock endpoint via `IComparativeGenomicsService`.
              </p>
            </div>
            <button
              type="button"
              disabled={!genomicsService || isLoadingNote}
              onClick={handleRunComparativeAnalysis}
              className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 border border-slate-700 hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoadingNote
                ? "Analyzing..."
                : genomicsService
                  ? "Synthesize Comparison"
                  : "Bedrock Hook (Coming Soon)"}
            </button>
          </div>
          {aiNote && (
            <p className="rounded-lg border border-slate-800 bg-slate-950 p-3 text-xs leading-relaxed text-slate-200">
              {aiNote}
            </p>
          )}
        </section>
      </div>
    </aside>
  );
};