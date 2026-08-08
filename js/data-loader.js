// Loads and exposes the balancing authorities dataset + shared helpers.
(function () {
  window.BA = window.BA || {};

  BA.categoryColor = function (category) {
    if (category === 'ISO' || category === 'RTO') return 'var(--color-market)';
    return 'var(--color-utility)';
  };

  BA.categoryHex = function (category, isDark) {
    if (category === 'ISO' || category === 'RTO') return isDark ? '#e08a3e' : '#b5560f';
    return isDark ? '#6fa3ce' : '#2f5f8a';
  };

  BA.marketHex = function (marketTypeShort, isDark) {
    if (marketTypeShort === 'DA+RT') return isDark ? '#e08a3e' : '#b5560f';
    if (marketTypeShort === 'WEIM (RT)') return isDark ? '#4bb3ac' : '#0d7a75';
    return isDark ? '#6fa3ce' : '#2f5f8a';
  };

  BA.isMarketDriven = function (marketTypeShort) {
    return marketTypeShort === 'DA+RT' || marketTypeShort === 'WEIM (RT)';
  };

  BA.fmtMW = function (n) {
    if (n === null || n === undefined) return '—';
    return n.toLocaleString('en-US');
  };

  BA.isDarkMode = function () {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  };

  BA.loadData = async function () {
    const res = await fetch('data/balancing_authorities.json');
    const data = await res.json();
    BA.allData = data;
    return data;
  };
})();
