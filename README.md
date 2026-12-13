# Multi-zone Failure Showcase

Pick a design for a multi-zone AI data center region, break a zone, and watch step by step what survives and what doesn’t.

It accompanies Part 17, "A Multi-zone AI Data Center Region," of the article series **Learning by Doing: AI Data Centers & AI Networking Infrastructure**, and works as an interactive study check for it.

<!-- Add the link to the article or the series here, for example your LinkedIn article URL. -->

**Live:** https://yonathan1963.github.io/Multi_Zone_Failure_Showcase/

![Scenario 1, concept A: two of three voters in one building. Zone A is dark, the control database has lost its quorum, and identity stops in every zone.](docs/screenshot-quorum.png)

## What you see

| Area | What it shows |
| --- | --- |
| Left | Three scenarios, four design concepts (A to D) for each, the facts of the selected design, and your prediction: survives, degrades or fails. |
| Middle | The region: users, on-call team and attacker on top, the regional gateway, traffic per zone, and every zone with its replicas, load, voting replicas and services. It changes with every step of the failure. |
| Right | Served requests against the target, failed requests, the key indicator of the scenario, a chart over all steps, and the explanation of the current step with what it looks like in logs and config. At the end: the verdict, whether your prediction was right, the lesson, and where to read more in the article. |

## The scenarios

| Scenario | The failure | Concepts A to D |
| --- | --- | --- |
| 1 · Quorum placement | A battery room fire powers down one building, following the pattern of the Paris incident of April 2023. | A: two of three voters in one building · B: two zones, two voters · C: one voter per building · D: two zones plus a witness |
| 2 · Survivor and quota | A gray failure in zone A, detected by comparing zones, followed by a zonal shift. | A: no plan, unlimited retries · B: quota store primary in one zone, fail-closed · C: degraded-mode plan with zone-local quota counters · D: three zones with the same 96 accelerators |
| 3 · Identity and break-glass | Zone A is lost with the primary of the identity database, and an attacker tries the emergency path during the incident. | A: no way in but the front door · B: a classic emergency user without MFA and alerts · C: break-glass with the same controls, at smaller scale · D: fix the dependency, keep the glass |

Twelve runs, each with eight steps. Some designs survive, some degrade as planned, some fail, and one stays available but fails security and audit.

## Controls

- **Play / Pause** runs the failure at reading speed. **Step** goes one step forward and stops. **Back** shows the previous step. **Restart** starts over.
- **Speed** from 0.5× to 2×. A thin bar under the explanation shows when the next step comes.
- **All steps** (right, at the bottom) jumps to any step.
- **EN / DE** switches between English and German.
- Keyboard: Space = play/pause, → = step, ← = back, Home = restart.

## Direct links

The address remembers language, scenario and concept, so you can link to a single run:

- `index.html#en/quorum/A`, `#de/quorum/C`
- `index.html#en/capacity/B`, `#de/capacity/D`
- `index.html#en/access/B`, `#de/access/C`

## Important: this is a simulation

Nothing leaves your browser, and no real system is called. All designs, numbers and times are illustrative. Scenario 1 follows the pattern of Google Cloud’s public incident report for europe-west9 (April 2023), but the region, the numbers and the recovery steps are simplified. The attacker in scenario 3 is fictional; `203.0.113.47` is a documentation address (RFC 5737). The regulatory note in scenario 3 is a pointer for further reading, not legal advice.

## Run it locally

No dependencies, no build step, no network access.

1. Download this repository: **Code > Download ZIP** on GitHub, or `git clone`.
2. Open `index.html` in a current browser (Chrome, Edge, Firefox or Safari from 2024 on).

## Files

| File | Content |
| --- | --- |
| `index.html` | Page layout |
| `css/style.css` | Styles, light and dark mode |
| `js/scenarios.js` | All scenarios, concepts and steps, in English and German. Add your own concept here. |
| `js/app.js` | Rendering and playback |

## Put it online with GitHub Pages

1. Make sure the repository is public.
2. Open **Settings > Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**, select the branch `main` and the folder `/ (root)`, and save.
4. After a minute or two, the page is live at `https://<your-user>.github.io/<repository-name>/`.

## License

MIT, see [LICENSE](LICENSE).
