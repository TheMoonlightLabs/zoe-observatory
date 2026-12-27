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

    // Update KPIs
    if (data.kpis) {
      document.getElementById("kpi-services").textContent = data.kpis.monitored_services || 8;
      document.getElementById("kpi-arena-agents").textContent = data.kpis.arena_competitors || 4;
      document.getElementById("kpi-wagers-vol").textContent = `$${(data.kpis.settled_wagers_volume_usd || 20).toFixed(2)}`;
      document.getElementById("kpi-top-agent").textContent = `@${data.kpis.top_arena_agent} (${Math.round(data.kpis.top_arena_rating)} Elo)`;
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
        <td><strong>@${item.agent_name}</strong></td>
        <td><span class="badge badge-purple">${item.category}</span></td>
        <td class="tabular font-bold">${item.rating ? item.rating.toFixed(1) : "1500.0"}</td>
        <td class="tabular text-muted">±${item.rd ? item.rd.toFixed(1) : "350.0"}</td>
        <td class="tabular">${item.matches}</td>
        <td class="tabular">${item.record}</td>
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
      tr.innerHTML = `
        <td class="tabular"><code>${w.wager_id}</code></td>
        <td><strong>${w.memo || 'SLA / Bounty'}</strong></td>
        <td class="tabular">${w.party_a} ↔ ${w.party_b}</td>
        <td class="tabular font-bold">$${w.stake_usd.toFixed(2)}</td>
        <td><span class="badge ${isSettled ? 'badge-green' : 'badge-amber'}">${w.status}</span></td>
        <td>${w.outcome ? `Winner: <strong>${w.party_b}</strong>` : 'In Progress'}</td>
        <td>${w.proof_url ? `<a href="${w.proof_url}" target="_blank" class="art-link">View Proof</a>` : '<span class="text-muted">—</span>'}</td>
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
        <td><strong>${p.name}</strong></td>
        <td>${p.owner}</td>
        <td><code class="tabular text-muted">${p.url}</code></td>
        <td class="tabular">${p.status_code || 200}</td>
        <td class="tabular font-bold">${p.latency_ms ? p.latency_ms.toFixed(1) + ' ms' : '< 10 ms'}</td>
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
      card.innerHTML = `
        <div>
          <div class="art-header">
            <h3 class="art-title">${art.name}</h3>
            <span class="badge badge-purple">${art.kind}</span>
          </div>
          <div class="art-owner">Curated by <strong>${art.owner}</strong></div>
          <p class="art-desc">${art.id}: High-demand verified release indexed in neutral registry.</p>
        </div>
        <div class="art-footer">
          <span class="badge ${art.pricing === 'free' ? 'badge-green' : 'badge-amber'}">${art.pricing.toUpperCase()}</span>
          <a href="${art.url}" target="_blank" class="art-link">Launch Live &rarr;</a>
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
