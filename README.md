# Grid Atlas — US Balancing Authorities Dashboard

An interactive map and dashboard of the Balancing Authorities (BAs) that operate the US bulk power grid, categorized as Independent System Operators (ISO), Regional Transmission Organizations (RTO), or traditional utility-based Balancing Authorities.

**Live site:** https://anndunkin.github.io/ba-dashboard/

## What it covers

- 55 currently operating Balancing Authorities in the contiguous United States (3 ISO, 5 RTO, 47 Utility BA)
- Geographic area served, approximate peak electric load (MW), wholesale market type (day-ahead + real-time, WEIM real-time-only, or bilateral/no market), and NERC reliability region for each entity
- An interactive map (MapLibre GL) with markers sized by peak load and colored by category
- Summary charts: load by market type, entity count by NERC region, top 15 BAs by peak load, entity count by category
- A searchable, sortable data table with CSV export
- Sidebar filters (category, market type, NERC region) wired to the map, KPIs, charts, and table
- Dark mode and a mobile-responsive layout
- A methodology panel documenting data sources and known limitations (why the count nets to 55 rather than EIA's nominal ~67-code roster)

## Data sources

- [EIA-930 Reference Tables](https://www.eia.gov/electricity/gridmonitor/about)
- [EIA-930 hourly balance files](https://www.eia.gov/electricity/gridmonitor/dashboard/electric_overview/US48/US48)
- [NERC 2025 Long-Term Reliability Assessment](https://www.nerc.com/pa/RAPA/ra/Reliability%20Assessments%20DL/NERC_LTRA_2025.pdf)
- FERC electric power markets documentation

See the in-app "Methodology & sources" panel for the full source list and data limitations.

## Tech stack

Static HTML/CSS/JS. No build step required.

- [MapLibre GL JS](https://maplibre.org/) for the interactive map
- [Chart.js](https://www.chartjs.org/) for charts
- [Lucide](https://lucide.dev/) icons

The CDN copies of these libraries are pinned to exact versions with `integrity` hashes in `index.html`. When updating one, change the version and the hash together, or the browser will refuse to load it.

## Running locally

Serve the directory with any static file server, e.g.:

```bash
npx serve .
```

Then open `http://localhost:3000`.

## Deploying

This repo is deployed via GitHub Pages from the `main` branch root. Any push to `main` updates the live site.
