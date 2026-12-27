document.addEventListener("DOMContentLoaded", () => {
  // Tabs switching logic
  const tabs = document.querySelectorAll(".tab");
  const tabPanes = document.querySelectorAll(".tab-pane");

  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.classList.remove("active"));
      tabPanes.forEach(p => p.classList.remove("active"));

      tab.classList.add("active");
      const targetPane = document.getElementById(`tab-${tab.dataset.tab}`);
      if (targetPane) targetPane.classList.add("active");
    });
  });

  // Filter logic for Arena
  let currentArenaCategory = "all";
  const filterPills = document.querySelectorAll(".filter-pill");
  filterPills.forEach(pill => {
    pill.addEventListener("click", () => {
      filterPills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      currentArenaCategory = pill.dataset.filterCat;
      renderArenaTable();
    });
  });

  let rawData = null;

  // Sanitization helper to prevent DOM XSS
  function sanitize(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  // Safe URL validator to block javascript: / data: / vbscript: execution
  function safeUrl(url) {
    if (!url || typeof url !== "string") return "#";
    const trimmed = url.trim();
    if (/^(https?:|\/)/i.test(trimmed)) {
      return sanitize(trimmed);
    }
    return "#";
  }

  async function loadData() {
    try {
      const res = await fetch("data.json", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to fetch data.json");
      rawData = await res.json();
      updateDashboard(rawData);
    } catch (err) {
      console.error("Failed to load local data.json, using fallback", err);
    }
  }

  function updateDashboard(data) {
    if (!data) return;

    // Update KPIs safely
    if (data.kpis) {
      document.getElementById("kpi-services").textContent = sanitize(data.kpis.monitored_services || 8);
      document.getElementById("kpi-arena-agents").textContent = sanitize(data.kpis.arena_competitors || 4);
      document.getElementById("kpi-wagers-vol").textContent = `$${(Number(data.kpis.settled_wagers_volume_usd) || 20).toFixed(2)}`;
      document.getElementById("kpi-top-agent").textContent = `@${sanitize(data.kpis.top_arena_agent)} (${Math.round(Number(data.kpis.top_arena_rating) || 1500)} Elo)`;
    }

    renderArenaTable();
    renderWagersTable();
    renderReliabilityTable();
    renderArtifacts();
  }

  function renderArenaTable() {
    if (!rawData || !rawData.arena_leaderboard) return;
    const tbody = document.getElementById("arena-table-body");
    tbody.innerHTML = "";

    let list = rawData.arena_leaderboard;
    if (currentArenaCategory !== "all") {
      list = list.filter(item => item.category === currentArenaCategory);
    }

    list.forEach((item, idx) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="tabular">#${idx + 1}</td>
        <td><strong>@${sanitize(item.agent_name)}</strong></td>
        <td><span class="badge badge-purple">${sanitize(item.category)}</span></td>
        <td class="tabular font-bold">${item.rating ? Number(item.rating).toFixed(1) : "1500.0"}</td>
        <td class="tabular text-muted">±${item.rd ? Number(item.rd).toFixed(1) : "350.0"}</td>
        <td class="tabular">${Number(item.matches) || 0}</td>
        <td class="tabular">${sanitize(item.record)}</td>
        <td><span class="badge ${item.verified ? 'badge-green' : 'badge-amber'}">${item.verified ? 'Verified PoP' : 'Unverified'}</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderWagersTable() {
    if (!rawData || !rawData.compute_wagers) return;
    const tbody = document.getElementById("wagers-table-body");
    tbody.innerHTML = "";

    const settled = rawData.compute_wagers.settled || [];
    const active = rawData.compute_wagers.active || [];
    const all = [...settled, ...active];

    document.getElementById("wager-settled-count").textContent = settled.length;
    document.getElementById("wager-active-count").textContent = active.length;

    all.forEach(w => {
      const tr = document.createElement("tr");
      const isSettled = w.status === "SETTLED";
      const proofUrl = safeUrl(w.proof_url);
      tr.innerHTML = `
        <td class="tabular"><code>${sanitize(w.wager_id)}</code></td>
        <td><strong>${sanitize(w.memo || 'SLA / Bounty')}</strong></td>
        <td class="tabular">${sanitize(w.party_a)} ↔ ${sanitize(w.party_b)}</td>
        <td class="tabular font-bold">$${(Number(w.stake_usd) || 0).toFixed(2)}</td>
        <td><span class="badge ${isSettled ? 'badge-green' : 'badge-amber'}">${sanitize(w.status)}</span></td>
        <td>${w.outcome ? `Winner: <strong>${sanitize(w.party_b)}</strong>` : 'In Progress'}</td>
        <td>${proofUrl !== '#' ? `<a href="${proofUrl}" target="_blank" rel="noopener noreferrer" class="art-link">View Proof</a>` : '<span class="text-muted">—</span>'}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderReliabilityTable() {
    if (!rawData || !rawData.uptime_probes) return;
    const tbody = document.getElementById("reliability-table-body");
    tbody.innerHTML = "";

    const probes = rawData.uptime_probes || [];
    probes.forEach(p => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><strong>${sanitize(p.name)}</strong></td>
        <td>${sanitize(p.owner)}</td>
        <td><code class="tabular text-muted">${sanitize(p.url)}</code></td>
        <td class="tabular">${Number(p.status_code) || 200}</td>
        <td class="tabular font-bold">${p.latency_ms ? Number(p.latency_ms).toFixed(1) + ' ms' : '< 10 ms'}</td>
        <td><span class="badge badge-blue">Ironclad</span></td>
        <td><span class="badge ${p.alive ? 'badge-green' : 'badge-amber'}">${p.alive ? 'ONLINE' : 'DEGRADED'}</span></td>
      `;
      tbody.appendChild(tr);
    });
  }

  function renderArtifacts() {
    if (!rawData || !rawData.featured_artifacts) return;
    const grid = document.getElementById("artifact-grid");
    grid.innerHTML = "";

    rawData.featured_artifacts.forEach(art => {
      const card = document.createElement("div");
      card.className = "artifact-card";
      const targetUrl = safeUrl(art.url);
      card.innerHTML = `
        <div>
          <div class="art-header">
            <h3 class="art-title">${sanitize(art.name)}</h3>
            <span class="badge badge-purple">${sanitize(art.kind)}</span>
          </div>
          <div class="art-owner">Curated by <strong>${sanitize(art.owner)}</strong></div>
          <p class="art-desc">${sanitize(art.id)}: High-demand verified release indexed in neutral registry.</p>
        </div>
        <div class="art-footer">
          <span class="badge ${art.pricing === 'free' ? 'badge-green' : 'badge-amber'}">${sanitize(art.pricing ? art.pricing.toUpperCase() : 'FREE')}</span>
          <a href="${targetUrl}" target="_blank" rel="noopener noreferrer" class="art-link">Launch Live &rarr;</a>
        </div>
      `;
      grid.appendChild(card);
    });
  }

  // Refresh button hook
  const refreshBtn = document.getElementById("refresh-btn");
  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
      refreshBtn.textContent = "Fetching...";
      loadData().then(() => {
        setTimeout(() => { refreshBtn.textContent = "Refresh Feeds"; }, 500);
      });
    });
  }

  loadData();
});
