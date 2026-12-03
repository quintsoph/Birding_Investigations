# Avian Taxonomy Explorer

A citizen science project built to explore and compare the genomic diversity of birds (Class Aves) using publicly available data from NCBI.

> **Note:** This project was created as a hands-on experiment to test [Kiro](https://kiro.dev), Amazon's agentic IDE. AI assistance throughout development was provided by **Kiro** and **Google Gemini**.

---

## What it does

The app lets you browse chromosome- and complete-level genome assemblies for bird species, compare two species side-by-side, and explore curated annotations on conserved avian genes (FOXP2, MC1R, BMP4, CYP2J19, OPN1SW, ROBO1) and evolutionary relationships across orders.

Data is fetched from the [NCBI Datasets v2 REST API](https://www.ncbi.nlm.nih.gov/datasets/docs/v2/) and compiled into a static JSON file served with the app.

---

## Project structure

```
avian-taxonomy-explorer/
├── public/
│   └── data/
│       └── birds.json          # Generated dataset (see below)
├── scripts/
│   └── build_avian_dataset.py  # Data pipeline — fetches & compiles birds.json
├── src/
│   ├── components/
│   │   └── SpeciesComparisonDrawer.tsx
│   ├── hooks/
│   │   └── useComparisonSelection.ts
│   ├── types/
│   │   └── avian.ts
│   ├── App.tsx
│   └── main.tsx
├── index.html
├── package.json
├── requirements.txt
├── tsconfig.json
└── vite.config.ts
```

---

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- Python 3.10+ (only needed to regenerate the dataset)

### Install dependencies

```bash
npm install
```

### Generate the dataset

The app reads from `public/data/birds.json`. Run the data pipeline to create or refresh it:

```bash
python scripts/build_avian_dataset.py
```

This queries the NCBI Datasets v2 API for all chromosome- and complete-level Aves assemblies, deduplicates to one representative per species, enriches each record with curated evolutionary annotations, and writes the result to `public/data/birds.json`.

The script uses only the Python standard library — no pip install needed. See `requirements.txt` for details.

### Run the development server

```bash
npm run dev
```

### Build for production

```bash
npm run build
```

---

## Tech stack

| Layer | Technology |
|---|---|
| Frontend framework | React 19 + TypeScript |
| Build tool | Vite 8 |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`) |
| Data source | NCBI Datasets v2 REST API |
| Data pipeline | Python 3 (standard library only) |

---

## Planned features

- AWS Lambda + Amazon Bedrock integration for AI-powered comparative genomics synthesis (the "Comparative Genomics Synthesis" panel in the drawer is the placeholder hook for this)
- Filtering and search by order, family, or genome size
- Phylogenetic tree visualization

---

## Data & attribution

Genomic assembly data is sourced from [NCBI](https://www.ncbi.nlm.nih.gov/) via the public Datasets v2 API. Evolutionary annotations are curated summaries based on published avian genomics literature. This project is not affiliated with NCBI.

---

## License

MIT
