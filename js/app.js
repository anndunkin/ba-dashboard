(function () {
  window.BA = window.BA || {};

  function getActiveFilters() {
    const categories = [...document.querySelectorAll('.f-category:checked')].map((c) => c.value);
    const markets = [...document.querySelectorAll('.f-market:checked')].map((c) => c.value);
    const nercs = [...document.querySelectorAll('.f-nerc:checked')].map((c) => c.value);
    return { categories, markets, nercs };
  }

  function applyFilters(allRows) {
    const { categories, markets, nercs } = getActiveFilters();
    return allRows.filter(
      (d) => categories.includes(d.category) && markets.includes(d.marketTypeShort) && nercs.includes(d.nercRegion)
    );
  }

  function updateKpis(rows) {
    const totalCount = rows.length;
    const totalLoad = rows.reduce((sum, d) => sum + (d.peakLoadMW || 0), 0);
    const marketLoad = rows.reduce((sum, d) => sum + (BA.isMarketDriven(d.marketTypeShort) ? (d.peakLoadMW || 0) : 0), 0);
    const utilityLoad = totalLoad - marketLoad;
    const marketShare = totalLoad ? ((marketLoad / totalLoad) * 100).toFixed(1) : '0.0';
    const utilityShare = totalLoad ? ((utilityLoad / totalLoad) * 100).toFixed(1) : '0.0';

    document.getElementById('kpiTotalCount').textContent = totalCount;
    document.getElementById('kpiTotalLoad').textContent = BA.fmtMW(Math.round(totalLoad));
    document.getElementById('kpiMarketShare').textContent = marketShare;
    document.getElementById('kpiUtilityShare').textContent = utilityShare;
    document.getElementById('lastEntityCount').textContent = totalCount;
  }

  function updateCategoryCounts(allRows) {
    const counts = { ISO: 0, RTO: 0, 'Utility BA': 0 };
    allRows.forEach((d) => { counts[d.category] = (counts[d.category] || 0) + 1; });
    document.querySelectorAll('[data-count-cat]').forEach((el) => {
      const key = el.dataset.countCat;
      el.textContent = `(${counts[key] || 0})`;
    });
  }

  function refresh(allRows) {
    const filtered = applyFilters(allRows);
    BA._currentRows = filtered;
    updateKpis(filtered);
    BA.updateMap(filtered);
    BA.updateCharts(filtered);
    BA.updateTable(filtered);
  }

  async function init() {
    lucide.createIcons();

    const allRows = await BA.loadData();
    updateCategoryCounts(allRows);

    BA.initMap(allRows);
    BA.initCharts(allRows);
    BA.initTable(allRows);
    refresh(allRows);

    // Filter listeners
    document.querySelectorAll('.f-category, .f-market, .f-nerc').forEach((el) => {
      el.addEventListener('change', () => refresh(allRows));
    });

    document.getElementById('btnReset').addEventListener('click', () => {
      document.querySelectorAll('.f-category, .f-market, .f-nerc').forEach((el) => { el.checked = true; });
      document.getElementById('tableSearch').value = '';
      refresh(allRows);
    });

    // Methodology modal
    const modalOverlay = document.getElementById('modalOverlay');
    document.getElementById('btnMethodology').addEventListener('click', () => {
      modalOverlay.hidden = false;
      document.body.style.overflow = 'hidden';
    });
    document.getElementById('modalClose').addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) closeModal(); });
    function closeModal() {
      modalOverlay.hidden = true;
      document.body.style.overflow = '';
    }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !modalOverlay.hidden) closeModal(); });

    // Mobile sidebar toggle
    const sidebar = document.getElementById('sidebar');
    const sidebarBackdrop = document.getElementById('sidebarBackdrop');
    document.getElementById('sidebarToggle').addEventListener('click', () => {
      sidebar.classList.toggle('open');
      sidebarBackdrop.classList.toggle('open');
    });
    sidebarBackdrop.addEventListener('click', () => {
      sidebar.classList.remove('open');
      sidebarBackdrop.classList.remove('open');
    });

    // Theme toggle
    const themeToggle = document.getElementById('themeToggle');
    const root = document.documentElement;
    let currentTheme = matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light';
    root.setAttribute('data-theme', currentTheme);
    setThemeIcon(currentTheme);

    themeToggle.addEventListener('click', () => {
      currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', currentTheme);
      setThemeIcon(currentTheme);
      BA.rebuildMapStyle(BA._currentRows || allRows);
      BA.refreshChartTheme(BA._currentRows || allRows);
      BA.rerenderTableTheme(BA._currentRows || allRows);
    });

    function setThemeIcon(theme) {
      themeToggle.setAttribute('aria-label', 'Switch to ' + (theme === 'dark' ? 'light' : 'dark') + ' mode');
      themeToggle.innerHTML = theme === 'dark'
        ? '<i data-lucide="sun"></i>'
        : '<i data-lucide="moon"></i>';
      lucide.createIcons();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
