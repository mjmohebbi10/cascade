/* A dependency graph with simultaneous failures. All working sites can relay
   power. Backup batteries serve just their own district. */
(function (scope) {
  const names = {
    wind: 'Wind Farm',
    solar: 'Solar Farm',
    hydro: 'Hydro Dam',
    relay: 'Substation',
    city: 'Downtown',
    homes: 'Homes',
    hospital: 'Hospital',
    factory: 'Factory',
  };
  const price = { line: 100, splitter: 175, battery: 150, generator: 200, rod: 90, shield: 250 };
  const source = (n) => ['wind', 'solar', 'hydro'].includes(n.kind);
  const district = (n) => ['homes', 'city', 'hospital', 'factory'].includes(n.kind);
  const same = (e, a, b) => e.includes(a) && e.includes(b) && a !== b;
  function level(title, budget, slots, links, danger, forecast, hint, limits = {}) {
    const nodes = slots.map(([kind, x, y, name], id) => ({ kind, id, x, y, name: name || names[kind] }));
    return {
      title,
      budget,
      nodes,
      links,
      danger,
      forecast,
      hint,
      limits: { generator: 1, splitter: 1, rod: 1, ...limits },
    };
  }
  const levels = [
    level(
      'First Light',
      400,
      [
        ['wind', 15, 34],
        ['solar', 15, 75],
        ['relay', 44, 54],
        ['hospital', 67, 24],
        ['city', 86, 54],
        ['homes', 67, 82],
      ],
      [
        [0, 2],
        [1, 2],
        [2, 3],
        [2, 4],
        [2, 5],
      ],
      [2],
      'Lightning will hit the substation. Protect it or route power around it.',
      'Both farms can power the whole grid. Can you lose one farm instead of the substation?',
    ),
    level(
      'Second Wind',
      300,
      [
        ['solar', 16, 34],
        ['wind', 16, 75],
        ['relay', 42, 35],
        ['city', 66, 22],
        ['hospital', 85, 51],
        ['homes', 64, 79],
      ],
      [
        [0, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [0, 1],
      ],
      [0],
      'The solar farm will shut down. Connect wind power to the other side.',
      'Districts can pass power to each other. One new line from the wind farm to the connected group is enough.',
      { rod: 0 },
    ),
    level(
      'Cross Currents',
      350,
      [
        ['wind', 15, 34],
        ['solar', 15, 74],
        ['relay', 41, 37, 'North Hub'],
        ['relay', 42, 76, 'South Hub'],
        ['hospital', 64, 22],
        ['city', 85, 39],
        ['factory', 84, 75],
        ['homes', 63, 56],
      ],
      [
        [0, 2],
        [1, 3],
        [2, 4],
        [4, 5],
        [3, 6],
        [3, 7],
        [6, 7],
        [2, 3],
      ],
      [2, 3],
      'Both hubs will fail. Find a way to supply each pair of districts.',
      'Try a splitter from one farm to a district in each pair. Look for the lines between neighbours.',
    ),
    level(
      'After Dark',
      400,
      [
        ['wind', 16, 36],
        ['solar', 16, 76],
        ['relay', 42, 54],
        ['hospital', 65, 23],
        ['homes', 84, 53],
        ['city', 65, 82],
      ],
      [
        [0, 2],
        [1, 2],
        [2, 3],
        [2, 4],
        [2, 5],
      ],
      [0, 2],
      'Wind and the substation will fail. One power line is available.',
      'The solar farm still works. Protecting its path through the substation costs less than three separate fixes.',
      { line: 1, splitter: 0 },
    ),
    level(
      'Last Reserve',
      450,
      [
        ['hydro', 15, 33],
        ['wind', 15, 75],
        ['relay', 40, 52],
        ['homes', 63, 21],
        ['city', 86, 39],
        ['factory', 83, 75],
        ['hospital', 58, 77],
      ],
      [
        [0, 2],
        [1, 2],
        [2, 3],
        [2, 4],
        [4, 5],
        [2, 6],
      ],
      [2, 0],
      'The dam and substation will fail. No shields are available this time.',
      'Downtown and Factory share power. Use one splitter for two groups and a line for the third.',
      { line: 2, shield: 0 },
    ),
    level(
      'Chain Reaction',
      550,
      [
        ['wind', 14, 36],
        ['solar', 14, 76],
        ['relay', 39, 34, 'North Hub'],
        ['relay', 39, 75, 'South Hub'],
        ['hospital', 63, 21],
        ['city', 86, 40],
        ['factory', 85, 76],
        ['homes', 63, 57],
      ],
      [
        [0, 2],
        [1, 3],
        [2, 3],
        [2, 4],
        [2, 5],
        [3, 6],
        [3, 7],
        [4, 5],
      ],
      [0, 2, 3],
      'Wind and both hubs will fail. Solar is your only surviving source.',
      'The solar farm feeds South Hub. Protect that hub, then supply the connected northern pair with one line.',
      { line: 1, shield: 1, splitter: 0 },
    ),
    level(
      'Island Mode',
      500,
      [
        ['hydro', 16, 34],
        ['wind', 16, 74],
        ['relay', 43, 53],
        ['hospital', 67, 22],
        ['homes', 87, 51],
        ['factory', 67, 81],
      ],
      [
        [0, 2],
        [1, 2],
        [2, 3],
        [2, 4],
        [2, 5],
      ],
      [0, 1, 2],
      'Every source and the substation will fail. Make power inside the city.',
      'Give one district a generator. Use a splitter to reach both of the others.',
      { shield: 1 },
    ),
    level(
      'Perfect Storm',
      650,
      [
        ['solar', 14, 36],
        ['hydro', 14, 75],
        ['relay', 39, 34, 'North Hub'],
        ['relay', 39, 75, 'South Hub'],
        ['city', 65, 20],
        ['hospital', 86, 40],
        ['factory', 85, 76],
        ['homes', 63, 57],
      ],
      [
        [0, 2],
        [1, 3],
        [2, 3],
        [2, 4],
        [4, 5],
        [3, 6],
        [3, 7],
      ],
      [0, 1, 2, 3],
      'All four supply sites will fail. Downtown and Hospital share a line.',
      'Install a generator in Downtown. Its existing line reaches Hospital. A splitter can reach the others.',
      { line: 2, shield: 2 },
    ),
  ];
  function simulate(map, plan = [], storm = true) {
    const lines = map.links.concat(
      plan.flatMap((p) =>
        p.type === 'line'
          ? [[p.a, p.b]]
          : p.type === 'splitter'
            ? [
                [p.a, p.b],
                [p.a, p.c],
              ]
            : [],
      ),
    );
    const upgrades = (t) => new Set(plan.filter((p) => p.type === t).map((p) => p.a));
    const shields = upgrades('shield'),
      batteries = upgrades('battery');
    const generators = upgrades('generator'),
      diverted = upgrades('rod');
    const sacrifices = new Set(plan.filter((p) => p.type === 'rod').map((p) => p.b));
    const threats = new Set([...map.danger.filter((i) => !diverted.has(i)), ...sacrifices]);
    const down = new Set(storm ? [...threats].filter((i) => !shields.has(i)) : []);
    const graph = new Map(map.nodes.map((n) => [n.id, []]));
    for (const [a, b] of lines) {
      graph.get(a).push(b);
      graph.get(b).push(a);
    }
    const depth = new Map(),
      queue = [];
    for (const n of map.nodes)
      if ((source(n) || generators.has(n.id)) && !down.has(n.id)) {
        queue.push(n.id);
        depth.set(n.id, 0);
      }
    for (const id of queue)
      for (const other of graph.get(id)) {
        if (!down.has(other) && !depth.has(other)) {
          depth.set(other, depth.get(id) + 1);
          queue.push(other);
        }
      }
    const powered = new Set(depth.keys());
    for (const id of batteries) if (!down.has(id)) powered.add(id);
    const targets = map.nodes.filter(district);
    const lost = targets.filter((n) => !powered.has(n.id));
    return {
      lines,
      down,
      graph,
      shields,
      generators,
      diverted,
      sacrifices,
      threats,
      batteries,
      depth,
      powered,
      targets,
      lost,
      win: targets.length > 0 && !lost.length,
    };
  }
  function cost(plan) {
    return plan.reduce((sum, p) => sum + price[p.type], 0);
  }
  function count(map, plan, t) {
    return (map.limits?.[t] ?? Infinity) - plan.filter((p) => p.type === t).length;
  }
  function valid(map, plan, p) {
    const n = map.nodes.find((m) => m.id === p.a);
    if (!n || !Object.hasOwn(price, p.type)) return 'Select a site on the grid.';
    if (count(map, plan, p.type) <= 0) return 'No more of this tool available.';
    if (cost(plan) + price[p.type] > map.budget)
      return 'Not enough coins. Undo a move to get coins back.';
    const r = simulate(map, plan);
    if (p.type === 'line' || p.type === 'splitter') {
      const ends = p.type === 'line' ? [p.b] : [p.b, p.c];
      if (new Set([p.a, ...ends]).size !== ends.length + 1)
        return 'Choose a different site for each end.';
      for (const id of ends) {
        if (!map.nodes.some((x) => x.id === id)) return 'Choose another site.';
        if (r.graph.get(p.a).includes(id)) return 'Already connected. Try a different pair.';
      }
      if ([p.a, ...ends].some((i) => r.down.has(i)))
        return 'This site will fail. Go around it or protect it first.';
    } else if (p.type === 'shield' || p.type === 'rod') {
      if (!map.danger.includes(p.a) || !r.down.has(p.a)) return 'Choose a site with an orange bolt.';
      if (p.type === 'rod') {
        const target = map.nodes.find((x) => x.id === p.b);
        if (!target || district(target) || map.danger.includes(p.b) || r.sacrifices.has(p.b))
          return 'Choose a safe farm, dam or hub to take the hit.';
      }
    } else {
      if (!district(n)) return 'Choose Homes, Downtown, Factory or Hospital.';
      if (r.generators.has(p.a) || r.batteries.has(p.a)) return 'This district already has backup power.';
    }
    return '';
  }
  // Enumerate protection choices first. In the remaining graph the only
  // information needed for optimal cost is the size of each isolated group.
  function optimum(map) {
    let best = Infinity;
    function visit(index, plan) {
      if (cost(plan) >= best) return;
      if (index < map.danger.length) {
        const a = map.danger[index];
        visit(index + 1, plan);
        if (count(map, plan, 'shield') > 0) visit(index + 1, [...plan, { type: 'shield', a }]);
        if (count(map, plan, 'rod') > 0)
          for (const n of map.nodes) {
            const p = { type: 'rod', a, b: n.id };
            if (!valid(map, plan, p)) visit(index + 1, [...plan, p]);
          }
        return;
      }
      const r = simulate(map, plan),
        seen = new Set(r.down),
        groups = [];
      for (const n of r.lost) {
        if (seen.has(n.id)) continue;
        const queue = [n.id];
        seen.add(n.id);
        let size = 0;
        for (const id of queue) {
          if (r.lost.some((d) => d.id === id)) size++;
          for (const next of r.graph.get(id))
            if (!seen.has(next)) {
              seen.add(next);
              queue.push(next);
            }
        }
        groups.push(size);
      }
      groups.sort((a, b) => b - a);
      // Any powered site can feed multiple branches. Each generator or
      // line covers one group, a splitter covers two. Buy local batteries
      // for remaining districts, leaving the smallest groups for last.
      const N = groups.length;
      for (let gens = 0; gens <= Math.min(N, count(map, plan, 'generator')); gens++) {
        const canFeed = gens > 0 || r.depth.size > 0;
        const maxSplit = canFeed ? Math.min(Math.floor((N - gens) / 2), count(map, plan, 'splitter')) : 0;
        for (let split = 0; split <= maxSplit; split++) {
          const lines = canFeed ? Math.min(N - gens - 2 * split, count(map, plan, 'line')) : 0;
          const batteries = groups.slice(gens + 2 * split + lines).reduce((sum, v) => sum + v, 0);
          if (batteries > count(map, plan, 'battery')) continue;
          best = Math.min(
            best,
            cost(plan) +
              gens * price.generator +
              split * price.splitter +
              lines * price.line +
              batteries * price.battery,
          );
        }
      }
    }
    visit(0, []);
    return best;
  }
  function score(map, plan) {
    if (
      plan.some((p, i) => valid(map, plan.slice(0, i), p)) ||
      !simulate(map, plan).win ||
      cost(plan) > map.budget
    )
      return 0;
    const extra = cost(plan) - optimum(map);
    return extra === 0 ? 3 : extra <= 50 ? 2 : 1;
  }
  function empty() {
    return { nodes: [], links: [], danger: [], limits: {}, budget: Infinity, title: 'Free build' };
  }
  function clean(raw) {
    const m = empty();
    if (
      !Array.isArray(raw.nodes) ||
      raw.nodes.length > 12 ||
      !Array.isArray(raw.links) ||
      !Array.isArray(raw.danger)
    )
      throw Error('Invalid map');
    const ids = new Set(),
      node = (id) => m.nodes.find((n) => n.id === id);
    for (const { kind, id, x, y } of raw.nodes) {
      if (
        !Object.hasOwn(names, kind) ||
        !Number.isSafeInteger(id) ||
        id < 0 ||
        id > 10000 ||
        ids.has(id) ||
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        x < 6 ||
        x > 94 ||
        y < 14 ||
        y > 89
      )
        throw Error('Invalid site');
      ids.add(id);
      m.nodes.push({ id, kind, x, y, name: names[kind] });
    }
    for (const [a, b] of raw.links) {
      if (!ids.has(a) || !ids.has(b) || a === b || m.links.some((e) => same(e, a, b)))
        throw Error('Invalid line');
      m.links.push([a, b]);
    }
    for (const a of raw.danger) {
      if (!node(a) || district(node(a)) || m.danger.includes(a)) throw Error('Invalid strike');
      m.danger.push(a);
    }
    return m;
  }
  function vulnerability(map) {
    const baseline = simulate(map, [], false);
    const rows = map.nodes
      .filter((n) => !district(n))
      .map((n) => {
        const cut = simulate({ ...map, danger: [n.id] });
        return { site: n, impact: cut.lost.filter((d) => baseline.powered.has(d.id)) };
      })
      .sort((a, b) => b.impact.length - a.impact.length);
    return { rows, baseline };
  }
  scope.Grid = {
    vulnerability,
    source,
    district,
    names,
    levels,
    simulate,
    valid,
    cost,
    score,
    price,
    empty,
    clean,
    same,
    count,
    optimum,
  };
})(globalThis);
