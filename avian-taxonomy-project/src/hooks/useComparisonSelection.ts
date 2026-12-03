import { useCallback, useMemo, useState } from "react";
import type { BirdSpecies } from "../types/avian";

export const CONSERVED_GENES = [
  "FOXP2",
  "ROBO1",
  "MC1R",
  "BMP4",
  "CYP2J19",
  "OPN1SW",
] as const;

export function useComparisonSelection() {
  const [selectedSpecies, setSelectedSpecies] = useState<BirdSpecies[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const toggleSpecies = useCallback((bird: BirdSpecies) => {
    setSelectedSpecies((prev) => {
      const exists = prev.some((item) => item.taxid === bird.taxid);
      if (exists) {
        return prev.filter((item) => item.taxid !== bird.taxid);
      }
      if (prev.length >= 2) {
        // Replace oldest selection so the user can keep clicking new birds to compare
        return [prev[1], bird];
      }
      const next = [...prev, bird];
      if (next.length === 2) {
        setIsDrawerOpen(true);
      }
      return next;
    });
  }, []);

  const removeSpecies = useCallback((taxid: number) => {
    setSelectedSpecies((prev) => prev.filter((item) => item.taxid !== taxid));
  }, []);

  const clearComparison = useCallback(() => {
    setSelectedSpecies([]);
    setIsDrawerOpen(false);
  }, []);

  const comparisonSummary = useMemo(() => {
    if (selectedSpecies.length < 2) return null;
    const [a, b] = selectedSpecies;

    const sharedRanks = {
      order: a.lineage.order === b.lineage.order,
      family: a.lineage.family === b.lineage.family,
      genus: a.lineage.genus === b.lineage.genus,
    };

    const sharedGenes = CONSERVED_GENES.filter(
      (gene) =>
        Boolean(a.evolution.conservedGenes[gene]) &&
        Boolean(b.evolution.conservedGenes[gene])
    );

    const convergentNote =
      !sharedRanks.order &&
      ((a.lineage.order === "Falconiformes" &&
        ["Accipitriformes", "Psittaciformes", "Passeriformes"].includes(
          b.lineage.order
        )) ||
        (b.lineage.order === "Falconiformes" &&
          ["Accipitriformes", "Psittaciformes", "Passeriformes"].includes(
            a.lineage.order
          )))
        ? "Cross-order comparison involving Falconiformes: check karyotype restructuring and convergent vs. phylogenomic relationships."
        : null;

    return { sharedRanks, sharedGenes, convergentNote };
  }, [selectedSpecies]);

  return {
    selectedSpecies,
    isDrawerOpen,
    setIsDrawerOpen,
    toggleSpecies,
    removeSpecies,
    clearComparison,
    comparisonSummary,
  };
}