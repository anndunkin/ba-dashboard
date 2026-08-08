// Chart.js visualizations: market MW split, NERC region counts, top load, category count.
(function () {
  window.BA = window.BA || {};
  let chartMarketMW, chartNerc, chartTopLoad, chartCategoryCount;

  function themeColors() {
    const dark = BA.isDarkMode();
    return {
      text: dark ? '#8a96a0' : '#566270',
      grid: dark ? '#232b33' : '#e4e8eb',
      market: dark ? '#e08a3e' : '#b5560f',
      weim: dark ? '#4bb3ac' : '#0d7a75',
      utility: dark ? '#6fa3ce' : '#2f5f8a',
    };
  }

  function baseFont() {
    return { family: "'General Sans', sans-serif", size: 12 };
  }
  function monoFont() {
    return { family: "'Geist Mono', monospace", size: 11 };
  }

  BA.initCharts = function (rows) {
    const ctx1 = document.getElementById('chartMarketMW').getContext('2d');
    const ctx2 = document.getElementById('chartNerc').getContext('2d');
    const ctx3 = document.getElementById('chartTopLoad').getContext('2d');
    const ctx4 = document.getElementById('chartCategoryCount').getContext('2d');

    const c = themeColors();

    chartMarketMW = new Chart(ctx1, {
      type: 'doughnut',
      data: {
        labels: ['Day-ahead + Real-time', 'WEIM (Real-time only)', 'Bilateral (no market)'],
        datasets: [{ data: [0, 0, 0], backgroundColor: [c.market, c.weim, c.utility], borderWidth: 0 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false, cutout: '62%',
        plugins: {
          legend: { position: 'bottom', labels: { color: c.text, font: baseFont(), boxWidth: 10, boxHeight: 10, padding: 10 } },
          tooltip: {
            callbacks: {
              label: (ctx) => ` ${ctx.label}: ${Number(ctx.parsed).toLocaleString('en-US')} MW`,
            },
          },
        },
      },
    });

    chartNerc = new Chart(ctx2, {
      type: 'bar',
      data: {
        labels: [],
        datasets: [{ label: 'Entities', data: [], backgroundColor: c.market, borderRadius: 4, maxBarThickness: 28 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => ` ${ctx.parsed.y} entities` } } },
        scales: {
          x: { ticks: { color: c.text, font: baseFont() }, grid: { display: false } },
          y: { ticks: { color: c.text, font: monoFont(), precision: 0 }, grid: { color: c.grid } },
        },
      },
    });

    chartTopLoad = new Chart(ctx3, {
      type: 'bar',
      data: {
        labels: [],
        datasets: [{ label: 'Peak load (MW)', data: [], backgroundColor: [], borderRadius: 4, maxBarThickness: 22 }],
      },
      options: {
        indexAxis: 'y',
        responsive: true, maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: (ctx) => ` ${Number(ctx.parsed.x).toLocaleString('en-US')} MW` } },
        },
        scales: {
          x: { ticks: { color: c.text, font: monoFont(), callback: (v) => (v >= 1000 ? v / 1000 + 'k' : v) }, grid: { color: c.grid } },
          y: { ticks: { color: c.text, font: baseFont() }, grid: { display: false } },
        },
      },
    });

    chartCategoryCount = new Chart(ctx4, {
      type: 'bar',
      data: {
        labels: ['ISO', 'RTO', 'Utility BA'],
        datasets: [{ data: [0, 0, 0], backgroundColor: [c.market, c.market, c.utility], borderRadius: 4, maxBarThickness: 32 }],
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx) => ` ${ctx.parsed.y} entities` } } },
        scales: {
          x: { ticks: { color: c.text, font: baseFont() }, grid: { display: false } },
          y: { ticks: { color: c.text, font: monoFont(), precision: 0 }, grid: { color: c.grid } },
        },
      },
    });

    BA._charts = { chartMarketMW, chartNerc, chartTopLoad, chartCategoryCount };
    BA.updateCharts(rows);
  };

  BA.updateCharts = function (rows) {
    if (!chartMarketMW) return;
    const c = themeColors();

    // Market MW doughnut
    const marketMW = { 'DA+RT': 0, 'WEIM (RT)': 0, Bilateral: 0 };
    rows.forEach((d) => {
      if (d.peakLoadMW) marketMW[d.marketTypeShort] = (marketMW[d.marketTypeShort] || 0) + d.peakLoadMW;
    });
    chartMarketMW.data.datasets[0].data = [marketMW['DA+RT'], marketMW['WEIM (RT)'], marketMW['Bilateral']];
    chartMarketMW.data.datasets[0].backgroundColor = [c.market, c.weim, c.utility];
    chartMarketMW.update();

    // NERC region counts
    const nercOrder = ['WECC', 'SERC', 'MRO', 'RF', 'NPCC', 'Texas RE'];
    const nercCounts = {};
    rows.forEach((d) => { nercCounts[d.nercRegion] = (nercCounts[d.nercRegion] || 0) + 1; });
    const nercLabels = nercOrder.filter((r) => nercCounts[r]);
    chartNerc.data.labels = nercLabels;
    chartNerc.data.datasets[0].data = nercLabels.map((r) => nercCounts[r]);
    chartNerc.data.datasets[0].backgroundColor = c.market;
    chartNerc.update();

    // Top 15 by load
    const top = rows.filter((d) => d.peakLoadMW).sort((a, b) => b.peakLoadMW - a.peakLoadMW).slice(0, 15);
    chartTopLoad.data.labels = top.map((d) => d.id);
    chartTopLoad.data.datasets[0].data = top.map((d) => d.peakLoadMW);
    chartTopLoad.data.datasets[0].backgroundColor = top.map((d) => BA.categoryHex(d.category, BA.isDarkMode()));
    chartTopLoad.update();

    // Category counts
    const catCounts = { ISO: 0, RTO: 0, 'Utility BA': 0 };
    rows.forEach((d) => { catCounts[d.category] = (catCounts[d.category] || 0) + 1; });
    chartCategoryCount.data.datasets[0].data = [catCounts.ISO, catCounts.RTO, catCounts['Utility BA']];
    chartCategoryCount.data.datasets[0].backgroundColor = [c.market, c.market, c.utility];
    chartCategoryCount.update();
  };

  BA.refreshChartTheme = function (rows) {
    if (!chartMarketMW) return;
    const c = themeColors();
    [chartMarketMW, chartNerc, chartTopLoad, chartCategoryCount].forEach((ch) => {
      Chart.helpers.each(ch.options.scales || {}, (scale) => {
        if (scale.ticks) scale.ticks.color = c.text;
        if (scale.grid) scale.grid.color = c.grid;
      });
      if (ch.options.plugins && ch.options.plugins.legend && ch.options.plugins.legend.labels) {
        ch.options.plugins.legend.labels.color = c.text;
      }
    });
    BA.updateCharts(rows);
  };
})();
