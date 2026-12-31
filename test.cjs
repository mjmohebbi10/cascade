const test = require('node:test'),
  check = require('node:assert/strict');
require('./dist/model.js');
const { levels, simulate, cost, valid, score, optimum, district, clean } = Grid;
const link = (a, b) => ({ type: 'line', a, b }),
  protect = (a) => ({ type: 'shield', a }),
  bat = (a) => ({ type: 'battery', a });
const solutions = [
  [protect(2)],
  [link(1, 2)],
  [link(0, 4), link(1, 7)],
  [protect(2)],
  [link(1, 4), link(1, 6), bat(3)],
  [protect(3), link(3, 4)],
  [bat(3), bat(4), bat(5)],
  [protect(1), protect(3), link(3, 4)],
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
    check.equal(score(levels[0], [link(0, 3), link(3, 4), link(4, 5)]), 2);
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
