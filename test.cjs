const test = require('node:test'),
  check = require('node:assert/strict');
require('./dist/model.js');
const { levels, simulate, cost, valid, score, optimum, district, clean } = Grid;
const link = (a, b) => ({ type: 'line', a, b }),
  protect = (a) => ({ type: 'shield', a }),
  bat = (a) => ({ type: 'battery', a });
const split = (a, b, c) => ({ type: 'splitter', a, b, c }),
  gen = (a) => ({ type: 'generator', a }),
  rod = (a, b) => ({ type: 'rod', a, b });
const solutions = [
  [rod(2, 1)],
  [link(1, 2)],
  [split(0, 4, 7)],
  [protect(2)],
  [split(1, 4, 6), link(1, 3)],
  [protect(3), link(3, 4)],
  [gen(3), split(3, 4, 5)],
  [gen(4), split(4, 6, 7)],
];
module.exports = solutions;
if (require.main === module) {
  levels.forEach((m, i) =>
    test(m.title, () => {
      const solution = solutions[i];
      check.ok(simulate(m, [], false).win);
      check.equal(simulate(m).win, false);
      solution.forEach((a, j) => check.equal(valid(m, solution.slice(0, j), a), ''));
      check.ok(simulate(m, solution).win);
      check.equal(score(m, solution), 3);
      check.equal(optimum(m), cost(solution));
      check.ok(optimum(m) <= m.budget);
      check.deepEqual(simulate(clean(JSON.parse(JSON.stringify(m)))).powered, simulate(m).powered);
    }),
  );
  test('Alternative solutions earn one or two stars', () => {
    check.equal(score(levels[6], [gen(3), link(3, 4), link(4, 5)]), 2);
    check.equal(score(levels[0], [bat(3), link(1, 4), bat(5)]), 1);
    check.equal(score(levels[0], [bat(3), bat(4), bat(5)]), 0);
  });
  test('A battery cannot send power to a neighbour', () => {
    const r = simulate(levels[1], [bat(4)]);
    check.equal(r.lost.length, 2);
    check.ok(!r.depth.has(4) && r.powered.has(4));
  });
  test('An isolated loop cannot create power', () => {
    const m = clean(levels[1]);
    m.links.push([3, 5]);
    check.equal(simulate(m).lost.length, 3);
  });
  test('Reject self-links, duplicate lines and purchases, bad targets and unavailable tools', () => {
    for (const p of [link(1, 1), link(2, 1), protect(0), bat(1)]) check.ok(valid(levels[0], [], p));
    check.ok(valid(levels[0], [bat(4)], bat(4)));
    check.ok(valid(levels[0], [protect(2), link(0, 4)], link(1, 5)));
    check.ok(valid(levels[4], [], protect(2)));
    check.ok(valid(levels[3], [link(1, 3)], link(1, 4)));
  });
  test('A restored alternate path can supply a district through any working site', () => {
    const r = simulate(levels[1], [link(1, 5)]);
    check.ok(r.win);
    check.equal(r.depth.get(3), 3);
  });
  test('Imported grids reject invalid site types, coordinates, strikes, IDs and wiring', () => {
    for (const bad of [
      { nodes: [{ kind: 'bad', id: 0, x: 30, y: 40 }] },
      { links: [[0, 66]] },
      { links: [[0, 0]] },
      { nodes: [...levels[0].nodes, levels[0].nodes[0]] },
      { danger: [3] },
      { nodes: [{ kind: 'wind', id: 0, x: Infinity, y: 55 }] },
    ])
      check.throws(() => clean({ ...levels[0], ...bad }));
  });
}

if (require.main === module)
  test('Single-site tests rank actual lost districts without counting existing outages', () => {
    const m = clean(levels[0]);
    const { rows } = Grid.vulnerability(m);
    check.deepEqual(
      rows.map((r) => r.impact.length),
      [3, 0, 0],
    );
    m.links = m.links.filter((edge) => !edge.includes(4));
    check.deepEqual(
      Grid.vulnerability(m).rows.map((r) => r.impact.length),
      [2, 0, 0],
    );
  });
if (require.main === module) {
  test('Splitters cost one purchase and share their origin, never a third edge', () => {
    const s = split(0, 3, 4),
      grid = simulate(levels[0], [s]);
    check.equal(cost([s]), 175);
    check.ok(!grid.graph.get(3).includes(4));
    check.equal(grid.lost[0].id, 5);
    for (const bad of [split(0, 3, 3), split(0, 0, 3), split(0, 3, 2), split(0, 3, 8)])
      check.ok(valid(levels[0], [], bad));
  });
  test('Diversion sacrifices only a safe supply site and cannot double up with a shield', () => {
    const m = levels[0],
      p = rod(2, 0),
      r = simulate(m, [p]);
    check.deepEqual([...r.down], [0]);
    check.ok(r.win);
    check.ok(valid(m, [p], protect(2)));
    check.ok(valid(m, [p], protect(0)));
    check.ok(valid(m, [], rod(2, 4)));
    check.ok(valid(m, [], rod(2, 2)));
    check.ok(valid(m, [p], link(0, 5)));
    check.ok(valid(m, [protect(2)], p));
  });
  test('A generator can power its neighbours after every supply fails', () => {
    const m = levels[6],
      s = split(4, 3, 5);
    check.ok(simulate(m, [s, gen(5)]).win);
    check.equal(simulate(m, [s, bat(5)]).lost.length, 2);
    check.ok(valid(m, [bat(4)], gen(4)));
    check.ok(valid(m, [gen(4)], bat(4)));
    check.ok(valid(m, [gen(4)], gen(5)));
    check.ok(valid(m, [], gen(2)));
  });
  test('A bypass works either way and only saves the connected districts', () => {
    const m = levels[0];
    for (const p of [link(0, 3), link(3, 0)]) {
      check.equal(valid(m, [], p), '');
      check.deepEqual(
        simulate(m, [p]).lost.map((n) => n.id),
        [4, 5],
      );
      check.ok(valid(m, [p], link(3, 0)));
      check.ok(valid(m, [], link(2, 1)));
    }
  });
}
