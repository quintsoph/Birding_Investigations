#!/usr/bin/env python3
"""
Avian Taxonomy Explorer - NCBI Datasets v2 Pipeline
Fetches chromosome- and complete-level genome assemblies for Class Aves (taxid: 8782),
resolves Order/Family/Genus lineage, deduplicates to one representative assembly per species,
enriches with curated avian evolutionary genomics annotations, and writes public/data/birds.json.
"""

import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

BASE_API = "https://api.ncbi.nlm.nih.gov/datasets/v2"
AVES_TAXID = 8782
OUTPUT_PATH = os.path.join("public", "data", "birds.json")

# Curated avian evolutionary & conserved gene annotations mapped by Order
ORDER_EVOLUTIONARY_NOTES: Dict[str, Dict[str, Any]] = {
    "Passeriformes": {
        "clade": "Passerimorphae (Core Landbirds / Australaves)",
        "summary": "Largest avian radiation (~60% of all bird species), characterized by rapid vocal learning evolution and high chromosomal stability.",
        "convergent_highlights": [
            "Shares independent emergence of complex vocal learning with Psittaciformes and Trochiliformes.",
            "Sister group to Psittaciformes within Psittacopasserae, sharing close macrochromosomal synteny with Falconiformes."
        ],
        "key_genes": {
            "FOXP2": "Shows specialized striatal expression modulation in Area X during song acquisition and vocal plasticity.",
            "ROBO1": "Axon guidance receptor differentially regulated in song nuclei to establish direct cortico-brainstem vocal motor projections.",
            "MC1R": "Point mutations drive melanic plumage polymorphism across flycatchers, warblers, and corvids.",
            "CYP2J19": "Ketolase enzyme converting dietary yellow carotenoids into red ketocarotenoids in finches and tanagers.",
            "OPN1SW": "Shifted toward ultraviolet sensitivity (UVS, ~360-373 nm) in Passerida songbirds via Cys86/Ser90 substitutions."
        }
    },
    "Psittaciformes": {
        "clade": "Psittacopasserae (Australaves)",
        "summary": "Parrots exhibit extreme relative brain size, longevity, and dual 'shell-and-core' vocal learning brain circuitry.",
        "convergent_highlights": [
            "Closest living sister taxon to Passeriformes; shares ancestral genomic rearrangements with Falconiformes.",
            "Convergent evolution of vocal learning nuclei alongside songbirds and hummingbirds."
        ],
        "key_genes": {
            "FOXP2": "Conserved motor-learning transcription factor active across unique parrot 'core' and 'shell' song system regions.",
            "ROBO1": "Supports specialized telencephalic-brainstem connectivity underlying lifelong vocal mimicry.",
            "OPN1SW": "Retains ultraviolet-sensitive (UVS) SWS1 opsin tuning, aiding foraging and UV-fluorescent plumage signaling."
        }
    },
    "Falconiformes": {
        "clade": "Eufalconimorphae (Australaves)",
        "summary": "Diurnal raptors with restructured, highly rearranged karyotypes (often 2n ~ 50-52) compared to the ancestral avian 2n ~ 80.",
        "convergent_highlights": [
            "Classic example of morphological convergence: falcons share predatory talons and hooked beaks with Accipitriformes (hawks/eagles), yet phylogenomics places Falconiformes far closer to Psittaciformes and Passeriformes."
        ],
        "key_genes": {
            "MC1R": "Associated with plumage color morphs in gyrfalcons (Falco rusticolus) and eleonora's falcons.",
            "OPN1SW": "Tuned to violet sensitivity (VS) rather than UV, reducing chromatic aberration for high-speed aerial pursuit."
        }
    },
    "Accipitriformes": {
        "clade": "Accipitrimorphae (Afroaves)",
        "summary": "Hawks, eagles, and Old World vultures possessing high visual acuity and atypical avian karyotypes with fewer microchromosomes.",
        "convergent_highlights": [
            "Convergently evolved raptorial morphology and predatory lifestyle independently of Falconiformes and Strigiformes."
        ],
        "key_genes": {
            "MC1R": "Linked to dark/light plumage polymorphism in booted eagles and buzzards.",
            "OPN1SW": "Violet-sensitive (VS) tuning protects retina from UV damage and sharpens long-distance spatial resolution."
        }
    },
    "Apodiformes": {
        "clade": "Strisores",
        "summary": "Swifts and hummingbirds featuring extreme metabolic rates, hovering flight adaptations, and compact avian genomes (~1.0-1.1 Gb).",
        "convergent_highlights": [
            "Hummingbirds (Trochilidae) independently evolved vocal learning and specialized syringeal/forebrain pathways convergent with songbirds and parrots."
        ],
        "key_genes": {
            "FOXP2": "Expressed in hummingbird vocal nuclei (VA, HVC-analog) supporting song learning.",
            "ROBO1": "Shows convergent evolutionary rate shifts in vocal-learning hummingbird lineages.",
            "CYP2J19": "Drives vivid structural and carotenoid-assisted iridescent throat gorgets."
        }
    },
    "Galliformes": {
        "clade": "Galloanserae (Landfowl)",
        "summary": "Basal neognath lineage (chickens, turkeys, pheasants) serving as the primary genomic reference for ancestral avian chromosomal architecture.",
        "convergent_highlights": [
            "Retains the canonical avian karyotype (~39 chromosome pairs: macrochromosomes + dense gene-rich microchromosomes)."
        ],
        "key_genes": {
            "MC1R": "Well-characterized allelic series governing extended black, red, and wild-type plumage in Gallus.",
            "BMP4": "Regulates craniofacial and beak mesenchymal growth alongside limb bud patterning.",
            "CYP2J19": "Governs yellow/red skin, leg, and retinal oil droplet carotenoid pigmentation.",
            "OPN1SW": "Ancestral violet-sensitive (VS, ~415 nm) SWS1 opsin state."
        }
    },
    "Anseriformes": {
        "clade": "Galloanserae (Waterfowl)",
        "summary": "Ducks, geese, and swans with specialized mechanosensory bills and robust innate immune gene repertoires.",
        "convergent_highlights": [
            "Shares basal neognath divergence with Galliformes prior to the Neoaves radiation."
        ],
        "key_genes": {
            "MC1R": "Controls melanistic vs. wild-type plumage variants in mallards and domestic ducks.",
            "BMP4": "Modulates broad, flattened bill morphogenesis compared to conical passerine or galliform beaks."
        }
    },
    "Struthioniformes": {
        "clade": "Palaeognathae (Ratites)",
        "summary": "Flightless palaeognaths (ostriches) retaining large Z/W sex chromosome homology (pseudoautosomal regions) compared to Neognathae.",
        "convergent_highlights": [
            "Flightlessness and cursorial hindlimb adaptations evolved repeatedly across palaeognath ratites (ostriches, emus, rheas, kiwis)."
        ],
        "key_genes": {
            "BMP4": "Involved in hindlimb skeletal scaling and sternal keel reduction pathways.",
            "OPN1SW": "Retains ancestral violet-sensitive (VS) visual pigment."
        }
    },
    "Sphenisciformes": {
        "clade": "Aequornithes (Core Waterbirds)",
        "summary": "Flightless wing-propelled divers exhibiting dense bone osteosclerosis, thick blubber, and hydrofoil forelimbs.",
        "convergent_highlights": [
            "Convergent wing-propelled diving morphology with Alcidae (auks/puffins) in Charadriiformes."
        ],
        "key_genes": {
            "BMP4": "Contributes to forelimb skeletal flattening and flipper-like wing morphogenesis.",
            "OPN1SW": "Pseudogenized or functionally lost in multiple penguin lineages as an adaptation to dim underwater blue-green light."
        }
    },
    "Columbiformes": {
        "clade": "Columbimorphae",
        "summary": "Pigeons and doves noted for crop-milk production, navigational magnetoreception/olfaction, and diverse plumage color genetics.",
        "convergent_highlights": [
            "Independently evolved nutrient-rich esophageal 'crop milk' provisioning, convergent with flamingos and emperor penguins."
        ],
        "key_genes": {
            "MC1R": "Interacts epistatically with TYRP1 and SOX10 to produce classic blue-bar, ash-red, and spread pigeon phenotypes.",
            "BMP4": "Modulates craniofacial beak length variation across domestic and wild columbids."
        }
    }
}

DEFAULT_ORDER_NOTE: Dict[str, Any] = {
    "clade": "Neornithes (Modern Birds)",
    "summary": "Exhibits the characteristic compact avian genome (~1.0-1.4 Gb) with low transposable element load and conserved microchromosomes.",
    "convergent_highlights": [
        "Maintains strong macrochromosomal synteny typical of avian genomes despite ~100 million years of crown-group divergence."
    ],
    "key_genes": {
        "FOXP2": "Highly conserved forkhead-box transcription factor essential for sensorimotor coordination.",
        "MC1R": "Core melanocortin receptor regulating eumelanin vs. pheomelanin plumage deposition.",
        "BMP4": "Key developmental morphogen governing avian beak depth, width, and craniofacial allometry.",
        "OPN1SW": "Short-wavelength-sensitive opsin tuned between violet (VS) and ultraviolet (UVS) across avian clades."
    }
}


def http_get_json(url: str, retries: int = 3, backoff: float = 1.5) -> Dict[str, Any]:
    """Perform a GET request with simple exponential backoff and JSON decoding."""
    headers = {
        "Accept": "application/json",
        "User-Agent": "AvianTaxonomyExplorer/1.0"
    }
    req = urllib.request.Request(url, headers=headers)
    for attempt in range(1, retries + 1):
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as exc:
            if attempt == retries:
                raise RuntimeError(f"Failed fetching {url} after {retries} attempts: {exc}") from exc
            time.sleep(backoff * attempt)
    return {}


def fetch_all_avian_reports() -> List[Dict[str, Any]]:
    reports: List[Dict[str, Any]] = []
    page_token: Optional[str] = None
    page_num = 1

    while True:
        params: List[tuple[str, str]] = [
            ("filters.assembly_level", "chromosome"),
            ("filters.assembly_level", "complete_genome"),
            ("page_size", "250"),
        ]
        if page_token:
            params.append(("page_token", page_token))

        query = urllib.parse.urlencode(params, doseq=True)
        url = f"{BASE_API}/genome/taxon/{AVES_TAXID}/dataset_report?{query}"
        print(f"[Page {page_num}] Querying NCBI Datasets v2...")
        payload = http_get_json(url)

        batch = payload.get("reports", [])
        reports.extend(batch)
        print(f"  Retrieved {len(batch)} assemblies (total so far: {len(reports)})")

        page_token = payload.get("next_page_token")
        if not page_token:
            break
        page_num += 1
        time.sleep(0.35)

    return reports


def fetch_taxonomy_ranks(tax_ids: List[int]) -> Dict[int, Dict[str, str]]:
    """Batch-fetch Order, Family, and Genus names for unique NCBI taxids."""
    taxonomy_map: Dict[int, Dict[str, str]] = {}
    chunk_size = 200

    for i in range(0, len(tax_ids), chunk_size):
        chunk = tax_ids[i : i + chunk_size]
        joined_ids = ",".join(str(tid) for tid in chunk)
        url = f"{BASE_API}/taxonomy/taxon/{joined_ids}/dataset_report"
        print(f"Fetching taxonomy ranks for {len(chunk)} species ({i + 1}-{i + len(chunk)})...")
        payload = http_get_json(url)

        for item in payload.get("reports", []):
            tax_node = item.get("taxonomy", {})
            tid = tax_node.get("tax_id")
            if tid is None:
                continue

            classification = tax_node.get("classification", {})
            order_name = classification.get("order", {}).get("name") or "Unclassified Order"
            family_name = classification.get("family", {}).get("name") or "Unclassified Family"
            genus_name = classification.get("genus", {}).get("name") or "Unclassified Genus"

            # Fallback for genus from binomial scientific name if missing in classification
            sci_name = tax_node.get("current_scientific_name", {}).get("name", "")
            if genus_name == "Unclassified Genus" and " " in sci_name:
                genus_name = sci_name.split(" ")[0]

            taxonomy_map[int(tid)] = {
                "order": order_name,
                "family": family_name,
                "genus": genus_name,
                "common_name": tax_node.get("curator_common_name")
                or tax_node.get("genbank_common_name")
                or "",
            }
        time.sleep(0.35)

    return taxonomy_map


def safe_int(value: Any) -> Optional[int]:
    try:
        return int(value) if value is not None else None
    except (ValueError, TypeError):
        return None


def safe_float(value: Any) -> Optional[float]:
    try:
        return round(float(value), 2) if value is not None else None
    except (ValueError, TypeError):
        return None


def score_assembly(report: Dict[str, Any]) -> tuple:
    """
    Ranking key for deduplicating multiple assemblies of the same species:
    1. Prefer RefSeq (GCF_) over GenBank (GCA_)
    2. Prefer 'Complete Genome' over 'Chromosome'
    3. Higher scaffold N50
    """
    accession = report.get("accession", "")
    is_refseq = 1 if accession.startswith("GCF_") else 0

    level = report.get("assembly_info", {}).get("assembly_level", "").lower()
    is_complete = 1 if "complete" in level else 0

    stats = report.get("assembly_stats", {})
    scaffold_n50 = safe_int(stats.get("scaffold_n50")) or 0
    contig_n50 = safe_int(stats.get("contig_n50")) or 0

    return (is_refseq, is_complete, scaffold_n50, contig_n50)


def parse_and_deduplicate(
    reports: List[Dict[str, Any]], taxonomy_map: Dict[int, Dict[str, str]]
) -> List[Dict[str, Any]]:
    """Keep the best representative assembly per species taxid and format clean records."""
    best_by_taxid: Dict[int, Dict[str, Any]] = {}

    for rep in reports:
        organism = rep.get("organism", {})
        tax_id = safe_int(organism.get("tax_id"))
        if tax_id is None:
            continue

        # Skip subspecies/infraspecific entries if needed, or deduplicate strictly by species tax_id
        existing = best_by_taxid.get(tax_id)
        if existing is None or score_assembly(rep) > score_assembly(existing):
            best_by_taxid[tax_id] = rep

    species_records: List[Dict[str, Any]] = []

    for tax_id, rep in best_by_taxid.items():
        organism = rep.get("organism", {})
        assembly_info = rep.get("assembly_info", {})
        stats = rep.get("assembly_stats", {})
        tax_ranks = taxonomy_map.get(tax_id, {})

        sci_name = organism.get("organism_name", "Unknown species")
        # Normalize trinomials to binomial if desired while keeping full organism name available
        common_name = (
            organism.get("common_name")
            or tax_ranks.get("common_name")
            or sci_name
        )

        order = tax_ranks.get("order", "Unclassified Order")
        family = tax_ranks.get("family", "Unclassified Family")
        genus = tax_ranks.get("genus") or (sci_name.split(" ")[0] if " " in sci_name else "Unknown")

        order_notes = ORDER_EVOLUTIONARY_NOTES.get(order, DEFAULT_ORDER_NOTE)

        record = {
            "taxid": tax_id,
            "scientificName": sci_name,
            "commonName": common_name,
            "lineage": {
                "class": "Aves",
                "order": order,
                "family": family,
                "genus": genus,
            },
            "assembly": {
                "accession": rep.get("accession", ""),
                "name": assembly_info.get("assembly_name", ""),
                "level": assembly_info.get("assembly_level", ""),
                "releaseDate": assembly_info.get("release_date", ""),
                "submitter": assembly_info.get("submitter", ""),
            },
            "genomics": {
                "genomeSizeBp": safe_int(stats.get("total_sequence_length")),
                "ungappedLengthBp": safe_int(stats.get("total_ungapped_length")),
                "gcPercent": safe_float(stats.get("gc_percent")),
                "scaffoldN50": safe_int(stats.get("scaffold_n50")),
                "contigN50": safe_int(stats.get("contig_n50")),
                "chromosomeCount": safe_int(stats.get("total_number_of_chromosomes")),
            },
            "evolution": {
                "clade": order_notes["clade"],
                "orderSummary": order_notes["summary"],
                "convergentHighlights": order_notes["convergent_highlights"],
                "conservedGenes": order_notes["key_genes"],
            },
        }
        species_records.append(record)

    # Sort deterministically by Order -> Family -> Genus -> Scientific Name
    species_records.sort(
        key=lambda x: (
            x["lineage"]["order"],
            x["lineage"]["family"],
            x["lineage"]["genus"],
            x["scientificName"],
        )
    )
    return species_records


def main() -> None:
    raw_reports = fetch_all_avian_reports()
    unique_taxids = sorted(
        {
            int(r["organism"]["tax_id"])
            for r in raw_reports
            if r.get("organism", {}).get("tax_id") is not None
        }
    )
    print(f"Found {len(unique_taxids)} unique avian taxa across {len(raw_reports)} assemblies.")

    taxonomy_map = fetch_taxonomy_ranks(unique_taxids)
    species_list = parse_and_deduplicate(raw_reports, taxonomy_map)

    orders_present = sorted({s["lineage"]["order"] for s in species_list})
    families_present = sorted({s["lineage"]["family"] for s in species_list})

    dataset = {
        "metadata": {
            "source": "NCBI Datasets v2 REST API",
            "taxon": {"name": "Aves", "taxid": AVES_TAXID},
            "generatedAt": datetime.now(timezone.utc).isoformat(),
            "counts": {
                "species": len(species_list),
                "orders": len(orders_present),
                "families": len(families_present),
            },
        },
        "orderAnnotations": ORDER_EVOLUTIONARY_NOTES,
        "species": species_list,
    }

    os.makedirs(os.path.dirname(OUTPUT_PATH), exist_ok=True)
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(dataset, f, indent=2, ensure_ascii=False)

    print(f"Successfully wrote {len(species_list)} deduplicated species to {OUTPUT_PATH}")


if __name__ == "__main__":
    main()