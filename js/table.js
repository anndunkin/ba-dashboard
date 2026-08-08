// Sortable, searchable table of balancing authorities.
(function () {
  window.BA = window.BA || {};
  let sortKey = 'peakLoadMW';
  let sortDir = 'desc';
  let searchTerm = '';

  function catClass(category) {
    return category.replace(/\s+/g, '-');
  }

  function marketDotColor(marketTypeShort) {
    return BA.marketHex(marketTypeShort, BA.isDarkMode());
  }

  function render(rows) {
    const tbody = document.getElementById('baTableBody');
    const emptyState = document.getElementById('tableEmptyState');
    let filtered = rows;

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter((d) =>
        d.name.toLowerCase().includes(q) ||
        d.fullName.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q) ||
        d.nercRegion.toLowerCase().includes(q) ||
        (d.states || []).some((s) => s.toLowerCase().includes(q))
      );
    }

    filtered = [...filtered].sort((a, b) => {
      let av = a[sortKey], bv = b[sortKey];
      if (sortKey === 'peakLoadMW') { av = av || -1; bv = bv || -1; }
      if (typeof av === 'string') { av = av.toLowerCase(); bv = bv.toLowerCase(); }
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '';
      emptyState.hidden = false;
      return;
    }
    emptyState.hidden = true;

    tbody.innerHTML = filtered.map((d) => `
      <tr data-testid="row-ba-${d.id}">
        <td>
          <div class="name-cell">
            <span data-testid="text-name-${d.id}">${d.name}</span>
            <span class="full-name">${d.fullName}</span>
          </div>
        </td>
        <td><span class="cat-pill ${catClass(d.category)}" data-testid="text-category-${d.id}">${d.category}</span></td>
        <td data-testid="text-region-${d.id}">${d.region}</td>
        <td class="num" data-testid="text-load-${d.id}">${BA.fmtMW(d.peakLoadMW)}</td>
        <td>
          <span class="market-pill" data-testid="text-market-${d.id}">
            <span class="dot" style="background:${marketDotColor(d.marketTypeShort)}"></span>${d.marketType}
          </span>
        </td>
        <td data-testid="text-nerc-${d.id}">${d.nercRegion}</td>
      </tr>
    `).join('');
  }

  function updateSortHeaders() {
    document.querySelectorAll('#baTable thead th').forEach((th) => {
      th.classList.remove('sorted', 'sorted-asc');
      if (th.dataset.sort === sortKey) th.classList.add(sortDir === 'desc' ? 'sorted' : 'sorted-asc');
    });
  }

  BA.initTable = function (rows) {
    document.querySelectorAll('#baTable thead th[data-sort]').forEach((th) => {
      th.addEventListener('click', () => {
        const key = th.dataset.sort;
        if (sortKey === key) { sortDir = sortDir === 'desc' ? 'asc' : 'desc'; }
        else { sortKey = key; sortDir = key === 'peakLoadMW' ? 'desc' : 'asc'; }
        updateSortHeaders();
        render(BA._currentRows || rows);
      });
    });

    document.getElementById('tableSearch').addEventListener('input', (e) => {
      searchTerm = e.target.value;
      render(BA._currentRows || rows);
    });

    document.getElementById('btnExportCsv').addEventListener('click', () => {
      const dataRows = BA._currentRows || rows;
      const headers = ['ID', 'Name', 'Full Name', 'Category', 'Area Served', 'States', 'Peak Load (MW)', 'Peak Year', 'Market Type', 'NERC Region', 'Source'];
      const csvRows = [headers.join(',')];
      dataRows.forEach((d) => {
        const row = [
          d.id, `"${d.name}"`, `"${d.fullName}"`, d.category, `"${d.region}"`,
          (d.states || []).join(';'), d.peakLoadMW ?? '', d.peakYear, `"${d.marketType}"`, d.nercRegion, d.source,
        ];
        csvRows.push(row.join(','));
      });
      const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'us_balancing_authorities.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });

    updateSortHeaders();
    render(rows);
  };

  BA.updateTable = function (rows) {
    render(rows);
  };

  BA.rerenderTableTheme = function (rows) {
    render(rows);
  };
})();
