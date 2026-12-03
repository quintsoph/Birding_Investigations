import { useEffect, useState } from "react";
import { SpeciesComparisonDrawer } from "./components/SpeciesComparisonDrawer";
import { useComparisonSelection } from "./hooks/useComparisonSelection";
import type { AvianDataset, BirdSpecies } from "./types/avian";

export function App() {
  const [speciesList, setSpeciesList] = useState<BirdSpecies[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    selectedSpecies,
    isDrawerOpen,
    setIsDrawerOpen,
    toggleSpecies,
    removeSpecies,
    clearComparison,
    comparisonSummary,
  } = useComparisonSelection();

  useEffect(() => {
    let active = true;
    fetch("/data/birds.json")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading /data/birds.json`);
        return res.json() as Promise<AvianDataset>;
      })
      .then((data) => {
        if (!active) return;
        setSpeciesList(Array.isArray(data.species) ? data.species : []);
        setStatus("ready");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : "Failed to load birds.json");
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="min-h-screen bg-slate-950 p-6 text-slate-100">
      <h1 className="text-2xl font-bold">Avian Taxonomy Explorer</h1>

      {status === "loading" && <p className="mt-4 text-slate-400">Loading avian dataset...</p>}
      {status === "error" && (
        <p className="mt-4 text-rose-400">Error: {errorMsg}</p>
      )}
      {status === "ready" && speciesList.length === 0 && (
        <p className="mt-4 text-amber-300">Loaded birds.json, but species list is empty.</p>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {speciesList.map((bird) => {
          const isSelected = selectedSpecies.some((item) => item.taxid === bird.taxid);
          return (
            <div
              key={bird.taxid}
              className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-4"
            >
              <div>
                <div className="font-semibold text-white">
                  {bird.commonName || bird.scientificName}
                </div>
                <div className="text-xs italic text-slate-400">{bird.scientificName}</div>
                <div className="mt-1 text-xs text-slate-400">
                  {bird.lineage.order} · {bird.lineage.family}
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleSpecies(bird)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  isSelected
                    ? "bg-emerald-500 text-slate-950"
                    : "border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                }`}
              >
                {isSelected ? "Selected" : "Compare"}
              </button>
            </div>
          );
        })}
      </div>

      <SpeciesComparisonDrawer
        selectedSpecies={selectedSpecies}
        isDrawerOpen={isDrawerOpen}
        setIsDrawerOpen={setIsDrawerOpen}
        removeSpecies={removeSpecies}
        clearComparison={clearComparison}
        comparisonSummary={comparisonSummary}
      />
    </main>
  );
}

export default App;