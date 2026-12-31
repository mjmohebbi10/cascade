# Cascade

A storm is about to hit your city. You have 400 coins, three districts to protect and one substation in the path of the lightning. Can you keep the lights on even if the substation goes down?

[**Download the game and source**](https://github.com/mjmohebbi10/cascade/archive/refs/heads/main.zip) · [Simulation model](dist/model.js) · [Tests](test.cjs)

![First Light, showing a wind farm and a solar farm supplying three districts through one threatened substation.](docs/first-light.png)

## Play

Unzip the download and open `dist/index.html` in a modern browser. Keep the contents of `dist` together. The game works offline without an account or installation.

- **Tutorial** opens on the first visit. Three short storms introduce two tools each. You can skip, restart or replay them through **How to play**. Practice uses a separate budget and leaves your scores alone.
- **Challenges** offers eight puzzles. Check the lightning markers, choose an upgrade, then select its target. Select **Run simulation** to see which districts stay online. Earn three stars by finding the least expensive winning plan.
- **Sandbox** lets you design a network of up to 12 sites. After a simulation, choose **Test each site** to see which failure would disconnect the most districts. Try adding a second route and repeat the test.

### Build a bypass

On First Light, choose **Power line** and drag from **Wind Farm** to **Hospital**, or tap those two buildings in order. A blue cable appears. The hospital can now draw power directly from the wind farm even if the substation fails. Downtown and Homes still need a supply.

Choose **After storm** to see what will fail. Tap a district to highlight its surviving route in gold. A line between two isolated buildings only helps once one of them has a working supply. Lines connect at buildings, so crossing paths alone never create a junction.

| Key | Tool | Coins | How to use it |
| --- | --- | ---: | --- |
| 1 | Power line | 100 | Connect two sites. Power travels either way. |
| 2 | Splitter | 175 | Choose a starting site and two destinations. Pay once for both lines. |
| 3 | Battery | 150 | Keep one district online. Its neighbours cannot draw from the battery. |
| 4 | Generator | 200 | Supply a district and every working site connected to it. |
| 5 | Lightning rod | 90 | Move one strike from a threatened site to a spare farm, dam or hub. The spare goes offline. |
| 6 | Shield | 250 | Protect a threatened site without sacrificing another. A shielded hub still needs power. |

Some challenges limit supplies. Select a tool to see its instructions and eligible targets. Press **Escape** to cancel or **Ctrl/Command + Z** to undo. A win earns one star, a win within 50 coins of the cheapest plan earns two, and a minimum-cost win earns three.

Best scores and the current Sandbox grid stay in browser storage when available. Use **Save** and **Load** to transfer a layout as a JSON file.

![The tutorial traces the hospital's supply through two hubs to the solar farm after a strike takes out the wind farm.](docs/power-route.png)

## How the simulation works

The [model](dist/model.js) represents sites as nodes and power lines as edges in an undirected graph. It redirects strikes, applies shields, then takes the remaining targets offline simultaneously. A breadth-first search starts from all surviving farms, dams and installed generators. A district stays online if the search reaches it or if it has a battery. The gold route follows decreasing distances back to one source.

The solver checks possible shields and diversions, then groups the remaining unpowered districts by connectivity. A generator can supply an entire group. With a working source, a line can reach one more group and a splitter can reach two. The solver compares legal combinations, covering larger groups first and using batteries for individual districts left over. The lowest winning cost sets the three-star target.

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

Open [the local game](http://127.0.0.1:8176) or run `npm run test:browser` in a second terminal for mouse and emulated touch playthroughs. The checks cover the tutorial, dragging and tapping cables, route previews, all eight levels, saved progress, and editing and exchanging Sandbox grids.

The [3D models](art/art.js) render to WebP sprites using Three.js and Playwright. The sprites are included. To regenerate them, install the optional dependencies and Chrome, then run `npm run render`.

## Credits

[Manrope](dist/assets/manrope-license.txt), [Space Grotesk](dist/assets/space-grotesk-license.txt) and [Lucide](dist/assets/icons-license.txt) are bundled locally with their licences. The game synthesizes short sound effects in the browser.
