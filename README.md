# places-to-visit-map

A quiet map of a shared Google Maps list. Places that are close together show as one yellow patch.

## How it updates

`.github/workflows/update.yml` runs about once an hour. It reads the list, saves any changes to
`site/data/places.json`, and publishes `site/` to GitHub Pages. Nothing to run by hand.
To update right away: Actions > Sync list and deploy > Run workflow.

Google has no official API for saved lists, so this reads the same data the Google Maps page uses.
If Google changes it, the run fails (GitHub emails you) and the site keeps showing the last good copy.
The list must stay shared by link.

## One-time setup

Settings > Pages > Source: **GitHub Actions**. Then run the workflow once.

## Settings (`config.json`)

| Key | Meaning |
| --- | --- |
| `listUrl` | The shared list link |
| `hideBareAddresses` | Leave out saved street addresses with no business name (homes, rentals) |
| `areaRadiusKm` | How near places must be to count as the same city |
| `walkMeters` | How near places must be to count as close together |
| `renameAreas` | Replace an automatically chosen city name |

## Run locally

    npm ci
    npm test
    npm run sync   # refresh the data
    npm run dev    # http://localhost:4173

Link straight to a city with `#tokyo`, `#new-york` and so on.

The page asks for the visitor's location. If they are within 50 km of a saved place it opens there;
otherwise it opens on the world view. City links always open that city.

Map data: OpenStreetMap, served by OpenFreeMap. Font: Figtree.
