# Tamoz Systems website

Static website for [tamoz-systems.com](https://tamoz-systems.com), published with GitHub Pages.

Tamoz is an intelligence layer for industrial machines: AI agents that investigate equipment faults and coordinate responses. The site is in a testing phase, so it is built to be changed quickly.

## Structure

| Path | Purpose |
|---|---|
| `index.html` | The live page served by GitHub Pages. A copy of one design, so don't edit it directly. |
| `designs/homepage.html` | Homepage. On desktop the factory scene fills the first screen behind the headline; on phones it sits below it. The three factory use-case pictures are stills from that scene. On phones the headline stands in the night sky above the scene, and the log shows only the latest line. The founder block (`#founder`, photo `img/founder.webp`) sits between Pilot and Questions. |
| `use-cases/belt-conveyors.html` | Use-case page "Tamoz for belt conveyors" (multi-drive belt conveyors in mining, aggregates, cement, ports, power and bulk terminals), linked from the homepage's use cases. Its animation replays one simulated test day. Served directly, not through `switch.sh`. |
| `tests.html` | Proof page "Tested before it reaches your plant": four experiments, each with what Tamoz showed, in words. Its chart is inline SVG drawn from `data/test-day-winding.csv` (offered as a download). Served directly, with a `CONFIG` entry in `seo.py`. |
| `imprint.html`, `privacy.html` | Imprint (§ 5 DDG) and privacy policy. Hand-written, not processed by `seo.py`. Update the privacy policy before adding any new outside service. |
| `js/consent.js`, `css/consent.css` | Consent banner, settings dialog and Google Tag Manager loader (Consent Mode v2), loaded by every page. While no tool is installed there is no banner and nothing is stored. Categories: Statistics (GA4) and Marketing (Google Ads, Meta Pixel, LinkedIn Insight Tag). Set `GTM_ID` at the top of the script; GTM loads only after consent. The header comment says how to set consent checks in GTM. Tags placed directly in a page need `<script type="text/plain" data-consent="marketing">`. New tool: update `privacy.html` (it says that none is installed) and `CATEGORIES`, then bump `VERSION`. |
| `js/menu.js` | Menu button for small screens. |
| `404.html` | Page shown for addresses that don't exist. |
| `css/site.css` | Shared styles for the homepage and the use-case pages (light page, animation in a rounded frame). |
| `switch.sh` | Chooses which design is live. |
| `scripts/seo.py` | SEO/GEO pass: title, description, canonical, Open Graph, JSON-LD (incl. FAQ), hidden H1 keywords. Re-run after editing a design. |
| `fonts/`, `img/`, `favicon.ico` | Self-hosted fonts, icons, pictures and one share picture per page (`share-*.jpg`). |
| `robots.txt`, `sitemap.xml`, `llms.txt` | Crawler, sitemap and AI-assistant summary files. Update `lastmod` and `llms.txt` when content changes. |
| `CNAME` | Custom domain for GitHub Pages. Don't delete it. |

Each page is a single HTML file with inline JS; the homepage and use-case pages share `css/site.css`, and the animation colours stay on `:root` because the scripts read them from there. Fonts are self-hosted in `fonts/` (no requests to Google). There is no build step.

## Workflow

1. Edit the design in `designs/`.
2. Run `python3 scripts/seo.py` (titles and descriptions live in its `CONFIG`).
3. Make it live:

   ```bash
   ./switch.sh homepage
   git add -A && git commit -m "Update design" && git push
   ```

   `./switch.sh <design> --push` switches, commits and pushes in one step.

Pages redeploys about a minute after each push.

To add another variant, drop a new `designs/<name>.html` and run `./switch.sh <name>`.

To add another use-case page, put it in `use-cases/<name>.html`, give it a `CONFIG` entry with `"path"` in `scripts/seo.py`, link it from the homepage's use cases and add it to `sitemap.xml` and `llms.txt`.

## Preview locally

```bash
python3 -m http.server 8765
```

Then open <http://127.0.0.1:8765/> for the live page, `/designs/<name>.html` for a specific design, or `/use-cases/belt-conveyors.html`.

## Known gaps

- The pilot request form posts to Formspree (`https://formspree.io/f/mjywbebj`) with `fetch`, and without JS it posts directly. Submissions go to the inbox set in the Formspree dashboard. The privacy policy relies on Formspree's data processing agreement (Art. 28 GDPR), which has to be accepted in the Formspree account.
- The test numbers on `use-cases/belt-conveyors.html` have no public source: the Streams Simulator document (`WEBSITE.md`, branch `belt-m4-evidence`) returns 404 (checked 2026-12-17), so its link was removed. Add it back once it is public.

## Related

- Project write-up, use cases, technical deep dive and evidence: the Tamoz pages on the author's personal site.
- Source: <https://github.com/ghassan-ai-projects/tamoz>
