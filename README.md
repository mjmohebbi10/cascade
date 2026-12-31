# Cascade

A storm is about to hit your city. You have 400 coins, three districts to protect and one substation in the path of the lightning. Do you shield it or build another route?

[**Download the game and source**](https://github.com/mjmohebbi10/cascade/archive/refs/heads/main.zip) · [Simulation model](dist/model.js) · [Tests](test.cjs)

![First Light, showing a wind farm and a solar farm supplying three districts through one threatened substation.](docs/first-light.png)

## Play

Unzip the download and open `dist/index.html` in a modern browser. Keep the contents of `dist` together. The game works offline without an account or installation.

- **Challenges** offers eight puzzles. Check the lightning markers, choose an upgrade, then select its target. Select **Run simulation** to see which districts stay online. Earn three stars by finding the least expensive winning plan.
- **Sandbox** lets you design a network of up to 12 sites. After a simulation, choose **Test each site** to see which failure would disconnect the most districts. Try adding a second route and repeat the test.

| Upgrade | Cost | Effect |
| --- | ---: | --- |
| Power line | 100 | Connects two sites in both directions |
| Shield | 250 | Keeps one threatened site working through a strike |
| Battery | 150 | Keeps one district online without powering its neighbours |

Use the mouse or touch controls to choose tools and sites. On a keyboard, press 1–3 to select tools, Escape to cancel, or Ctrl/Command + Z to undo. Best scores and the current Sandbox grid stay in browser storage when available. Use **Save** and **Load** to transfer a layout as a JSON file.

## How the simulation works

The [model](dist/model.js) represents sites as nodes and lines as edges in an undirected graph. When the storm hits, every unshielded target fails at the same time. A breadth-first search starts at all surviving power sources. A district stays online if the search reaches it or if it has its own battery.

The solver tries each allowed combination of shields. For every disconnected group of districts, one line to a live source can restore power to the entire group. If lines are scarce, connecting the largest groups first saves the most batteries. When no source survives, every district needs its own battery. The lowest total across the legal choices sets the three-star target.

The game explores redundancy and shared points of failure. Power supply and line capacity are unlimited. The fictional examples omit electrical loads, voltage, protective devices and repair times.

## Development

The game runs directly from [dist](dist/). Node.js 20 or newer supports the development tools.

- `npm test` runs the simulation tests using Node's built-in test runner.
- `npm run offline` creates a single self-contained `Cascade.html` for sharing.
- `npm ci` installs the optional browser testing and artwork dependencies from the lockfile.

To test the interface with Chrome installed, start a server from the repository root.

```sh
python3 -m http.server 8176 --bind 127.0.0.1 --directory dist
```

Open [the local game](http://127.0.0.1:8176) or run `npm run test:browser` in a second terminal for mouse and emulated touch playthroughs. The checks cover all eight levels, saved progress, and editing and exchanging Sandbox grids.

The [3D models](art/art.js) render to WebP sprites using Three.js and Playwright. The sprites are included. To regenerate them, install the optional dependencies and Chrome, then run `npm run render`.

## Credits

[Manrope](dist/assets/manrope-license.txt), [Space Grotesk](dist/assets/space-grotesk-license.txt) and [Lucide](dist/assets/icons-license.txt) are bundled locally with their licences. The game synthesizes short sound effects in the browser.
