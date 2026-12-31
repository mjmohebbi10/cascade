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
  const price = { line: 100, shield: 250, battery: 150 };
  const source = (n) => ['wind', 'solar', 'hydro'].includes(n.kind);
  const district = (n) => ['homes', 'city', 'hospital', 'factory'].includes(n.kind);
  const same = (e, a, b) => e.includes(a) && e.includes(b) && a !== b;
  function level(title, budget, slots, links, danger, forecast, hint, limits = {}) {
    const nodes = slots.map(([kind, x, y, name], id) => ({ kind, id, x, y, name: name || names[kind] }));
    return { title, budget, nodes, links, danger, forecast, hint, limits };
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
      'Three districts rely on a single substation. Try selecting Shield and tapping the substation.',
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
      'The solar farm will shut down. The wind farm can still supply power.',
      'Districts can pass power to each other. One new line from the wind farm to the connected group is enough.',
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
      'Connect one pair to a power source, then link the two pairs. Each pair can share a single supply.',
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
      'Wind and the substation will fail. Only one spare line is available.',
      'The solar farm still works. Protecting its path through the substation costs less than three separate fixes.',
      { line: 1 },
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
      'Downtown and the factory already share a line. Use the two lines to supply two groups and a battery for the last district.',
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
      'Both hubs and the wind farm will fail. You have one line and one shield.',
      'The solar farm feeds South Hub. Protect that hub, then supply the connected northern pair with one line.',
      { line: 1, shield: 1 },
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
      'Every source and the substation will go offline. Only one shield is left.',
      'With no supply, a new line alone cannot help. Compare three batteries with shielding a source and rewiring each district.',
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
      'All four supply sites will fail. Two lines and two shields are available.',
      'Shield a source and the hub that can reach the most districts. The two northern districts share power.',
      { line: 2, shield: 2 },
    ),
  ];
  function simulate(map, plan = [], storm = true) {
    const lines = map.links.concat(plan.filter((p) => p.type === 'line').map((p) => [p.a, p.b]));
    const upgrades = (t) => new Set(plan.filter((p) => p.type === t).map((p) => p.a));
    const shields = upgrades('shield'),
      batteries = upgrades('battery');
    const down = new Set(storm ? map.danger.filter((i) => !shields.has(i)) : []);
    const graph = new Map(map.nodes.map((n) => [n.id, []]));
    for (const [a, b] of lines) {
      graph.get(a).push(b);
      graph.get(b).push(a);
    }
    const depth = new Map(),
      queue = [];
    for (const n of map.nodes)
      if (source(n) && !down.has(n.id)) {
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
    if (p.type === 'line') {
      if (p.a === p.b || !map.nodes.some((m) => m.id === p.b)) return 'Select a different site.';
      if (simulate(map, plan, false).lines.some((e) => same(e, p.a, p.b)))
        return 'Already connected. Pick a different pair.';
    } else {
      if (plan.some((q) => p.type === q.type && q.a === p.a))
        return 'This site already has that upgrade.';
      if (p.type === 'shield' && !map.danger.includes(p.a))
        return 'Shield a site marked with a lightning bolt.';
      if (p.type === 'battery' && !district(n))
        return 'Batteries go on districts, such as homes or a hospital.';
    }
    return '';
  }
  // Try every possible set of shields. Each disconnected district group needs
  // one link to any live network or one battery per district. Spending scarce
  // links on the largest groups first saves the greatest number of batteries.
  function optimum(map) {
    let best = Infinity;
    for (let mask = 0; mask < 2 ** map.danger.length; mask++) {
      const plan = map.danger.filter((_, i) => mask & (1 << i)).map((a) => ({ type: 'shield', a }));
      if (count(map, plan, 'shield') < 0) continue;
      const r = simulate(map, plan),
        visited = new Set(r.down),
        groups = [];
      for (const n of r.lost) {
        if (visited.has(n.id)) continue;
        const q = [n.id];
        visited.add(n.id);
        let size = 0;
        for (const id of q) {
          if (r.lost.some((d) => d.id === id)) size++;
          for (const other of r.graph.get(id))
            if (!visited.has(other)) {
              visited.add(other);
              q.push(other);
            }
        }
        groups.push(size);
      }
      let total = cost(plan),
        available = r.depth.size ? count(map, plan, 'line') : 0;
      for (const size of groups.sort((a, b) => b - a))
        total += available-- > 0 ? price.line : size * price.battery;
      best = Math.min(best, total);
    }
    return best;
  }
  function score(map, plan) {
    if (!simulate(map, plan).win || cost(plan) > map.budget) return 0;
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
