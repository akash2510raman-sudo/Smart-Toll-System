const API_BASE = () => {
  const configured = localStorage.getItem("smartTollApi");
  if (configured) return configured.replace(/\/+$/, "");
  const servedByLiveServer = window.location.protocol === "file:" || ["5500", "5501"].includes(window.location.port);
  return servedByLiveServer ? "http://localhost:8080/api" : `${window.location.origin}/api`;
};
const state = { page: "dashboard", dashboard: null, charts: [], modal: null, searchTimer: null };
const titles = {
  dashboard: "Dashboard", vehicles: "Vehicle management", passes: "Monthly passes",
  verification: "Pass verification", payments: "Payment history", renewals: "Renewal alerts", settings: "Settings"
};
const content = document.getElementById("content");
const modalElement = document.getElementById("appModal");
const modal = new bootstrap.Modal(modalElement);

function setConnectionStatus(online) {
  const label = document.getElementById("connectionLabel");
  if (!label) return;
  label.textContent = online ? "API connected" : "API offline";
  label.parentElement.classList.toggle("offline", !online);
}
function esc(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, char =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
function money(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value || 0));
}
function date(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(`${value}T00:00:00`));
}
function statusBadge(value) {
  const key = String(value || "").toLowerCase().replace(/\s+/g, "-");
  return `<span class="status status-${esc(key)}">${esc(value || "Unknown")}</span>`;
}
function showToast(message, type = "success") {
  const id = `toast-${Date.now()}`;
  const icon = type === "error" ? "exclamation-circle-fill" : "check-circle-fill";
  const color = type === "error" ? "text-danger" : "text-success";
  document.getElementById("toastContainer").insertAdjacentHTML("beforeend",
    `<div id="${id}" class="toast align-items-center" role="alert"><div class="d-flex"><div class="toast-body"><i class="bi bi-${icon} ${color} me-2"></i>${esc(message)}</div><button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast"></button></div></div>`);
  const element = document.getElementById(id);
  element.addEventListener("hidden.bs.toast", () => element.remove());
  new bootstrap.Toast(element, { delay: 3500 }).show();
}
async function api(path, options = {}) {
  const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) };
  let response;
  try {
    response = await fetch(`${API_BASE()}${path}`, { ...options, headers });
  } catch (error) {
    setConnectionStatus(false);
    throw new Error("Cannot reach the API. Start the Spring Boot backend and confirm your database connection.");
  }
  setConnectionStatus(true);
  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try { message = (await response.json()).error || message; } catch (_) { /* use HTTP fallback */ }
    throw new Error(message);
  }
  return response.status === 204 ? null : response.json();
}
function heading(title, description, action = "") {
  return `<div class="page-heading"><div><h1>${esc(title)}</h1><p>${esc(description)}</p></div><div class="heading-actions">${action}</div></div>`;
}
function loading() {
  content.innerHTML = `<div class="loading-screen"><span class="spinner-border text-primary"></span><span>Loading ${esc(titles[state.page].toLowerCase())}...</span></div>`;
}
function errorView(error) {
  content.innerHTML = `<div class="error-card"><i class="bi bi-cloud-slash"></i><h2 class="h5 mt-3">Couldn’t load your data</h2><p class="text-secondary small">${esc(error.message)}</p><button class="btn btn-primary" data-action="retry"><i class="bi bi-arrow-clockwise me-1"></i>Try again</button></div>`;
}
async function navigate(page, params) {
  state.page = page;
  document.querySelectorAll(".side-nav [data-page], .sidebar-bottom [data-page]").forEach(item =>
    item.classList.toggle("active", item.dataset.page === page));
  document.getElementById("crumbTitle").textContent = titles[page];
  document.getElementById("sidebar").classList.remove("open");
  window.history.replaceState(null, "", `#${page}`);
  loading();
  try {
    const renderers = {
      dashboard: renderDashboard, vehicles: renderVehicles, passes: renderPasses,
      verification: renderVerification, payments: renderPayments, renewals: renderRenewals, settings: renderSettings
    };
    await renderers[page](params);
  } catch (error) { errorView(error); }
}
function statCard(label, value, icon, tone, foot) {
  return `<article class="stat-card"><div class="stat-top"><span>${esc(label)}</span><span class="stat-icon ${tone}"><i class="bi ${icon}"></i></span></div><div class="stat-value">${esc(value)}</div><div class="stat-foot">${foot}</div></article>`;
}
function passTableRows(rows) {
  if (!rows.length) return `<tr><td colspan="7"><div class="empty-state"><i class="bi bi-ticket-perforated"></i>No passes found</div></td></tr>`;
  return rows.map(item => `<tr><td class="primary-text">${esc(item.passId)}</td><td>${esc(item.vehicleNo)}</td><td>${esc(item.ownerName)}</td><td>${date(item.startDate)}</td><td>${date(item.endDate)}</td><td>${money(item.amount)}</td><td>${statusBadge(item.status)}</td></tr>`).join("");
}
function paymentRows(rows) {
  if (!rows.length) return `<tr><td colspan="6"><div class="empty-state"><i class="bi bi-wallet2"></i>No payments match your filters</div></td></tr>`;
  return rows.map(item => `<tr><td class="primary-text">${esc(item.paymentId)}</td><td>${esc(item.vehicleNo)}<span class="secondary-text">${esc(item.ownerName)}</span></td><td>${esc(item.passId)}</td><td>${date(item.paymentDate)}</td><td>${money(item.amount)}</td><td>${statusBadge(item.status)}</td></tr>`).join("");
}
function vehicleRows(rows) {
  if (!rows.length) return `<tr><td colspan="4"><div class="empty-state"><i class="bi bi-car-front"></i>No vehicles registered yet</div></td></tr>`;
  return rows.map(item => `<tr><td class="primary-text">${esc(item.vehicleNo)}</td><td>${esc(item.ownerName)}</td><td>${esc(item.phone)}</td><td><div class="row-actions"><button class="row-action" title="Edit vehicle" data-action="edit-vehicle" data-id="${esc(item.vehicleNo)}"><i class="bi bi-pencil"></i></button><button class="row-action danger" title="Delete vehicle" data-action="delete-vehicle" data-id="${esc(item.vehicleNo)}"><i class="bi bi-trash3"></i></button></div></td></tr>`).join("");
}
async function renderDashboard() {
  const data = await api("/dashboard");
  state.dashboard = data;
  document.getElementById("vehicleNavCount").textContent = data.totalVehicles;
  document.getElementById("renewalNavCount").textContent = data.expiringSoon;
  document.getElementById("topRenewalDot").style.display = data.expiringSoon ? "block" : "none";
  const recent = data.recentVehicles || [];
  const pmt = data.recentPayments || [];
  const renewals = data.upcomingRenewals || [];
  const monthly = data.monthlyCollections || [];
  const plazaName = localStorage.getItem("smartTollPlaza") || "your toll plaza";
  content.innerHTML = `${heading("Good day, Operator", `Operations overview for ${plazaName}.`,
    `<button class="btn btn-outline-secondary" data-action="refresh"><i class="bi bi-arrow-clockwise me-1"></i>Refresh</button><button class="btn btn-primary" data-action="add-pass"><i class="bi bi-plus-lg me-1"></i>Issue a pass</button>`)}
    <div class="stat-grid">
      ${statCard("Registered vehicles", data.totalVehicles, "bi-car-front-fill", "", `<span class="positive">+${esc(data.registrationsThisMonth)}</span> added this month`)}
      ${statCard("Monthly passes", data.totalPasses, "bi-ticket-perforated-fill", "", `${esc(data.paymentsCount)} recorded transactions`)}
      ${statCard("Active passes", data.activePasses, "bi-shield-check", "green", "More than 7 days remaining")}
      ${statCard("Expired passes", data.expiredPasses, "bi-calendar-x", "red", "Requires renewal")}
      ${statCard("Expiring in 7 days", data.expiringSoon, "bi-bell-fill", "orange", "Renewal action recommended")}
      ${statCard("Total collected", money(data.totalCollected), "bi-currency-rupee", "green", "Successful demo payments")}
    </div>
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-header"><div><h2 class="panel-title">Monthly collection</h2><p class="panel-subtitle">Successful payments over the last six months</p></div><span class="text-secondary small">INR</span></div><div class="chart-wrap"><canvas id="collectionChart" aria-label="Monthly payment collection chart"></canvas></div></section>
      <section class="panel"><div class="panel-header"><div><h2 class="panel-title">Pass status overview</h2><p class="panel-subtitle">Current validity across all issued passes</p></div></div><div class="chart-wrap small"><canvas id="statusChart" aria-label="Active and expired passes chart"></canvas></div></section>
      <section class="panel"><div class="panel-header"><div><h2 class="panel-title">Vehicle registrations</h2><p class="panel-subtitle">New registrations by month</p></div></div><div class="chart-wrap small"><canvas id="registrationChart" aria-label="Monthly vehicle registrations chart"></canvas></div></section>
    </div>
    <div class="lower-grid">
      <section class="table-panel"><div class="table-toolbar"><div><h2>Recent registrations</h2><div class="subtle">Latest vehicles added to the system</div></div><button class="btn btn-outline-secondary btn-sm" data-page="vehicles">View all</button></div><div class="table-responsive"><table class="table"><thead><tr><th>Vehicle</th><th>Owner</th><th>Phone</th><th></th></tr></thead><tbody>${vehicleRows(recent)}</tbody></table></div></section>
      <section class="table-panel"><div class="table-toolbar"><div><h2>Upcoming renewals</h2><div class="subtle">Passes expiring in the next 7 days</div></div><button class="btn btn-outline-secondary btn-sm" data-page="renewals">View all</button></div><div class="table-responsive"><table class="table"><thead><tr><th>Vehicle</th><th>Owner</th><th>Expiry</th><th>Remaining</th></tr></thead><tbody>${renewals.length ? renewals.slice(0, 5).map(item => `<tr><td class="primary-text">${esc(item.vehicleNo)}</td><td>${esc(item.ownerName)}</td><td>${date(item.endDate)}</td><td>${item.daysRemaining} days</td></tr>`).join("") : `<tr><td colspan="4"><div class="empty-state"><i class="bi bi-check-circle"></i>No upcoming renewals</div></td></tr>`}</tbody></table></div></section>
    </div>
    <section class="table-panel mt-3"><div class="table-toolbar"><div><h2>Recent payments</h2><div class="subtle">Latest demo payment transactions</div></div><button class="btn btn-outline-secondary btn-sm" data-page="payments">View history</button></div><div class="table-responsive"><table class="table"><thead><tr><th>Payment ID</th><th>Vehicle</th><th>Pass ID</th><th>Date</th><th>Amount</th><th>Status</th></tr></thead><tbody>${paymentRows(pmt)}</tbody></table></div></section>`;
  drawCharts(data);
}
function drawCharts(data) {
  state.charts.forEach(chart => chart.destroy());
  state.charts = [];
  const common = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } };
  const monthly = data.monthlyCollections || [];
  const labels = monthly.map(item => new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit" }).format(new Date(`${item.month}-01T00:00:00`)));
  state.charts.push(new Chart(document.getElementById("collectionChart"), {
    type: "bar",
    data: { labels, datasets: [{ data: monthly.map(item => Number(item.total)), backgroundColor: "#4b73eb", hoverBackgroundColor: "#3158ce", borderRadius: 5, maxBarThickness: 38 }] },
    options: { ...common, scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: "#929db0", font: { size: 10 } } }, y: { beginAtZero: true, grid: { color: "#f0f2f6" }, border: { display: false }, ticks: { color: "#929db0", font: { size: 9 }, callback: value => `₹${Number(value).toLocaleString("en-IN")}` } } } }
  }));
  state.charts.push(new Chart(document.getElementById("statusChart"), {
    type: "doughnut",
    data: { labels: ["Active", "Expiring soon", "Expired"], datasets: [{ data: [data.activePasses, data.expiringSoon, data.expiredPasses], backgroundColor: ["#27a77c", "#e7a044", "#e16b70"], borderWidth: 0, hoverOffset: 4 }] },
    options: { ...common, cutout: "72%", plugins: { legend: { display: true, position: "bottom", labels: { usePointStyle: true, pointStyle: "circle", boxWidth: 7, padding: 18, color: "#738097", font: { size: 10 } } } } }
  }));
  const registrations = data.monthlyRegistrations || [];
  const registrationLabels = registrations.map(item => new Intl.DateTimeFormat("en-IN", { month: "short", year: "2-digit" }).format(new Date(`${item.month}-01T00:00:00`)));
  state.charts.push(new Chart(document.getElementById("registrationChart"), {
    type: "line",
    data: { labels: registrationLabels, datasets: [{ data: registrations.map(item => Number(item.total)), borderColor: "#3867e8", backgroundColor: "rgba(56,103,232,.10)", fill: true, tension: .35, pointRadius: 3, pointBackgroundColor: "#3867e8" }] },
    options: { ...common, scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: "#929db0", font: { size: 10 } } }, y: { beginAtZero: true, ticks: { precision: 0, color: "#929db0", font: { size: 9 } }, grid: { color: "#f0f2f6" }, border: { display: false } } } }
  }));
}
async function renderVehicles(search = "") {
  const items = await api(`/vehicles?search=${encodeURIComponent(search)}`);
  content.innerHTML = `${heading("Vehicle management", "Manage registered vehicles and their owner information.", `<button class="btn btn-primary" data-action="add-vehicle"><i class="bi bi-plus-lg me-1"></i>Add vehicle</button>`)}
    <section class="table-panel"><div class="table-toolbar"><div><h2>Registered vehicles</h2><div class="subtle">${items.length} vehicle${items.length === 1 ? "" : "s"} found</div></div><div class="search-box"><i class="bi bi-search"></i><input class="form-control" data-search="vehicles" value="${esc(search)}" placeholder="Search number or owner"></div></div><div class="table-responsive"><table class="table"><thead><tr><th>Registration number</th><th>Owner name</th><th>Contact phone</th><th>Actions</th></tr></thead><tbody>${vehicleRows(items)}</tbody></table></div><div class="table-footer">Vehicle registration numbers are stored in uppercase.</div></section>`;
}
async function renderPasses(search = "") {
  const items = await api(`/passes?search=${encodeURIComponent(search)}`);
  content.innerHTML = `${heading("Monthly passes", "Issue, track and renew monthly toll passes.", `<button class="btn btn-primary" data-action="add-pass"><i class="bi bi-plus-lg me-1"></i>Issue pass</button>`)}
    <section class="table-panel"><div class="table-toolbar"><div><h2>Issued passes</h2><div class="subtle">${items.length} pass${items.length === 1 ? "" : "es"} found</div></div><div class="search-box"><i class="bi bi-search"></i><input class="form-control" data-search="passes" value="${esc(search)}" placeholder="Search vehicle or pass ID"></div></div><div class="table-responsive"><table class="table"><thead><tr><th>Pass ID</th><th>Vehicle</th><th>Owner</th><th>Start date</th><th>Expiry date</th><th>Amount</th><th>Status</th></tr></thead><tbody>${passTableRows(items)}</tbody></table></div><div class="table-footer">Each pass is valid for one calendar month, less one day.</div></section>`;
}
async function renderVerification(result = null, searched = "") {
  content.innerHTML = `${heading("Pass verification", "Confirm monthly pass validity before a vehicle enters the toll lane.")}
    <section class="table-panel verification-card"><div class="verify-hero"><div class="eyebrow">TOLL LANE CHECK</div><h2>Verify a vehicle pass</h2><p>Enter a registration number to view its latest pass details and validity status.</p><form class="verify-search" id="verifyForm"><input class="form-control" name="vehicleNo" value="${esc(searched)}" placeholder="e.g. TN01AB1234" required><button class="btn btn-primary" type="submit"><i class="bi bi-shield-check me-1"></i>Verify</button></form></div>
    <div class="verify-result" id="verifyResult">${result ? verificationDetails(result) : `<div class="empty-state"><i class="bi bi-search"></i>Pass details will appear here after verification</div>`}</div></section>`;
}
function verificationDetails(item) {
  return `<div class="d-flex justify-content-between align-items-start mb-4"><div><div class="detail-label">LATEST PASS</div><div class="detail-value">${esc(item.passId)}</div></div>${statusBadge(item.status)}</div><div class="verify-result-grid">
    <div><div class="detail-label">Vehicle number</div><div class="detail-value">${esc(item.vehicleNo)}</div></div><div><div class="detail-label">Owner name</div><div class="detail-value">${esc(item.ownerName)}</div></div><div><div class="detail-label">Pass amount</div><div class="detail-value">${money(item.amount)}</div></div>
    <div><div class="detail-label">Pass start date</div><div class="detail-value">${date(item.startDate)}</div></div><div><div class="detail-label">Pass expiry date</div><div class="detail-value">${date(item.endDate)}</div></div><div><div class="detail-label">Validity remaining</div><div class="detail-value">${item.daysRemaining < 0 ? "Expired" : `${item.daysRemaining} day${item.daysRemaining === 1 ? "" : "s"}`}</div></div></div>`;
}
async function renderPayments(filters = {}) {
  const query = new URLSearchParams();
  if (filters.vehicle) query.set("vehicle", filters.vehicle);
  if (filters.status) query.set("status", filters.status);
  if (filters.from) query.set("from", filters.from);
  if (filters.to) query.set("to", filters.to);
  const [items, summary] = await Promise.all([api(`/payments?${query}`), api("/dashboard")]);
  content.innerHTML = `${heading("Payment history", "Review demo transactions and filter by vehicle, date or payment status.", `<span class="small text-secondary">Total collected<br><strong class="text-dark fs-6">${money(summary.totalCollected)}</strong></span>`)}
    <section class="table-panel"><div class="table-toolbar"><div><h2>All transactions</h2><div class="subtle">${items.length} payment${items.length === 1 ? "" : "s"} shown · Demo payments only</div></div></div>
    <form class="table-toolbar toolbar-filters" id="paymentFilters"><div class="search-box"><i class="bi bi-search"></i><input class="form-control" name="vehicle" value="${esc(filters.vehicle || "")}" placeholder="Vehicle number"></div><input class="form-control" type="date" name="from" aria-label="From date" value="${esc(filters.from || "")}"><input class="form-control" type="date" name="to" aria-label="To date" value="${esc(filters.to || "")}"><select class="form-select" name="status"><option value="">All statuses</option><option ${filters.status === "SUCCESS" ? "selected" : ""}>SUCCESS</option><option ${filters.status === "PENDING" ? "selected" : ""}>PENDING</option><option ${filters.status === "FAILED" ? "selected" : ""}>FAILED</option></select><button class="btn btn-outline-secondary btn-sm" type="submit">Filter</button></form>
    <div class="table-responsive"><table class="table"><thead><tr><th>Payment ID</th><th>Vehicle / owner</th><th>Pass ID</th><th>Payment date</th><th>Amount</th><th>Status</th></tr></thead><tbody>${paymentRows(items)}</tbody></table></div><div class="table-footer">Payments are recorded as demo transactions; no real money is processed.</div></section>`;
}
async function renderRenewals() {
  const items = await api("/renewals");
  document.getElementById("renewalNavCount").textContent = items.length;
  document.getElementById("topRenewalDot").style.display = items.length ? "block" : "none";
  const rows = items.length ? items.map(item => `<tr><td class="primary-text">${esc(item.vehicleNo)}</td><td>${esc(item.ownerName)}</td><td>${esc(item.passId)}</td><td>${date(item.endDate)}</td><td><strong class="text-warning-emphasis">${item.daysRemaining} day${item.daysRemaining === 1 ? "" : "s"}</strong></td><td>${statusBadge(item.status)}</td><td><button class="btn btn-primary btn-sm" data-action="renew-pass" data-id="${esc(item.passId)}" data-amount="${esc(item.amount)}"><i class="bi bi-arrow-repeat me-1"></i>Renew</button></td></tr>`).join("") : `<tr><td colspan="7"><div class="empty-state"><i class="bi bi-check-circle"></i>No upcoming renewals. All passes are clear for the next seven days.</div></td></tr>`;
  content.innerHTML = `${heading("Renewal alerts", "Passes approaching expiry, ready for proactive renewal.", `<span class="status status-expiring-soon">${items.length} expiring soon</span>`)}
    <div class="welcome-card mb-3"><strong><i class="bi bi-info-circle text-primary me-2"></i>Renewal window</strong><div class="small text-secondary mt-1">This list includes passes expiring from today through the next seven days. Renewal starts the day after the current pass expires.</div></div>
    <section class="table-panel"><div class="table-toolbar"><div><h2>Upcoming pass expiries</h2><div class="subtle">Renewals due within 7 days</div></div></div><div class="table-responsive"><table class="table"><thead><tr><th>Vehicle</th><th>Owner</th><th>Pass ID</th><th>Expiry date</th><th>Days left</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
}
function renderSettings() {
  const plaza = localStorage.getItem("smartTollPlaza") || "Central Toll Plaza";
  const endpoint = API_BASE();
  content.innerHTML = `${heading("Settings", "Configure your toll plaza display and backend connection.")}
    <section class="panel settings-form"><div class="panel-header"><div><h2 class="panel-title">Application settings</h2><p class="panel-subtitle">Saved in this browser on this device.</p></div></div>
    <form id="settingsForm"><div class="mb-3"><label class="form-label" for="plazaName">Toll plaza name</label><input class="form-control" id="plazaName" name="plazaName" value="${esc(plaza)}" required maxlength="80"></div>
    <div class="mb-2"><label class="form-label" for="apiEndpoint">Backend API URL</label><input class="form-control" id="apiEndpoint" name="apiEndpoint" type="url" value="${esc(endpoint)}" required><div class="form-hint mt-2">Default Spring Boot API: http://localhost:8080/api</div></div>
    <div class="welcome-card my-4"><i class="bi bi-shield-lock text-primary me-2"></i><strong>Demo payment mode</strong><div class="small text-secondary mt-1">Payment records are created for tracking only. No payment gateway or real-money processing is connected.</div></div>
    <button class="btn btn-primary" type="submit">Save settings</button></form></section>`;
}
function openModal(title, body, submitLabel = "Save vehicle") {
  document.getElementById("modalContent").innerHTML = `<form id="modalForm"><div class="modal-header"><h2 class="modal-title">${esc(title)}</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button></div><div class="modal-body">${body}</div><div class="modal-footer"><button type="button" class="btn btn-outline-secondary" data-bs-dismiss="modal">Cancel</button><button type="submit" class="btn btn-primary" id="modalSubmit">${esc(submitLabel)}</button></div></form>`;
  modal.show();
}
async function vehicleModal(vehicleNo = "") {
  let item = null;
  if (vehicleNo) item = (await api(`/vehicles?search=${encodeURIComponent(vehicleNo)}`)).find(vehicle => vehicle.vehicleNo === vehicleNo);
  if (vehicleNo && !item) throw new Error("Vehicle not found.");
  const editing = Boolean(item);
  openModal(editing ? "Edit vehicle" : "Register a vehicle",
    `<div class="mb-3"><label class="form-label" for="vehicleNo">Registration number</label><input class="form-control text-uppercase" id="vehicleNo" name="vehicleNo" value="${esc(item?.vehicleNo || "")}" ${editing ? "readonly" : ""} placeholder="TN01AB1234" required minlength="6" maxlength="15" pattern="[A-Za-z0-9 -]{6,15}"></div>
     <div class="mb-3"><label class="form-label" for="ownerName">Owner name</label><input class="form-control" id="ownerName" name="ownerName" value="${esc(item?.ownerName || "")}" required maxlength="100"></div>
     <div><label class="form-label" for="phone">Contact phone</label><input class="form-control" id="phone" name="phone" value="${esc(item?.phone || "")}" inputmode="numeric" pattern="[6-9][0-9]{9}" minlength="10" maxlength="10" placeholder="10-digit Indian number" required></div>`,
    editing ? "Save changes" : "Register vehicle");
  document.getElementById("modalForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    data.vehicleNo = data.vehicleNo.toUpperCase().replace(/\s+/g, "");
    await saveWithButton(event.submitter, async () => {
      await api(editing ? `/vehicles/${encodeURIComponent(vehicleNo)}` : "/vehicles", {
        method: editing ? "PUT" : "POST", body: JSON.stringify(data)
      });
      modal.hide();
      showToast(editing ? "Vehicle details updated." : "Vehicle registered.");
      await navigate("vehicles");
    });
  });
}
async function passModal(pass = null) {
  const vehicles = await api("/vehicles");
  if (!vehicles.length) { showToast("Register a vehicle before issuing a pass.", "error"); navigate("vehicles"); return; }
  const renewing = Boolean(pass);
  openModal(renewing ? "Renew monthly pass" : "Issue a monthly pass",
    `${!renewing ? `<div class="mb-3"><label class="form-label" for="passVehicle">Registered vehicle</label><select class="form-select" id="passVehicle" name="vehicleNo" required><option value="">Select a vehicle</option>${vehicles.map(vehicle => `<option value="${esc(vehicle.vehicleNo)}">${esc(vehicle.vehicleNo)} · ${esc(vehicle.ownerName)}</option>`).join("")}</select><div class="form-hint mt-2" id="vehicleOwnerHint">Choose a vehicle to see owner details.</div></div>` : `<div class="welcome-card mb-3"><strong>${esc(pass.vehicleNo)}</strong><div class="small text-secondary mt-1">${esc(pass.ownerName)} · Renewal of ${esc(pass.passId)}</div></div><input type="hidden" name="vehicleNo" value="${esc(pass.vehicleNo)}">`}
      <div><label class="form-label" for="passAmount">Monthly pass amount (INR)</label><input class="form-control" id="passAmount" name="amount" type="number" min="1" max="99999999" step="0.01" value="${esc(pass?.amount || "")}" placeholder="e.g. 1500" required></div>
      <div class="form-hint mt-3">A demo payment will be recorded with this pass. No real money is processed.</div>`,
    renewing ? "Confirm renewal" : "Issue pass");
  const select = document.getElementById("passVehicle");
  if (select) select.addEventListener("change", () => {
    const vehicle = vehicles.find(item => item.vehicleNo === select.value);
    document.getElementById("vehicleOwnerHint").textContent = vehicle ? `Registered owner: ${vehicle.ownerName} · ${vehicle.phone}` : "Choose a vehicle to see owner details.";
  });
  document.getElementById("modalForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = Object.fromEntries(new FormData(form));
    await saveWithButton(event.submitter, async () => {
      const result = renewing
        ? await api(`/passes/${encodeURIComponent(pass.passId)}/renew`, { method: "POST", body: JSON.stringify({ amount: Number(data.amount) }) })
        : await api("/passes", { method: "POST", body: JSON.stringify({ vehicleNo: data.vehicleNo, amount: Number(data.amount) }) });
      modal.hide();
      showToast(`Pass ${result.passId} issued successfully.`);
      await navigate("passes");
    });
  });
}
async function saveWithButton(button, action) {
  if (button) { button.disabled = true; button.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span>Saving`; }
  try { await action(); }
  catch (error) {
    showToast(error.message, "error");
    if (button) { button.disabled = false; button.textContent = "Try again"; }
  }
}
document.addEventListener("click", async event => {
  const pageButton = event.target.closest("[data-page]");
  if (pageButton) { event.preventDefault(); navigate(pageButton.dataset.page); return; }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  try {
    if (action === "retry" || action === "refresh") await navigate(state.page);
    if (action === "add-vehicle") await vehicleModal();
    if (action === "edit-vehicle") await vehicleModal(button.dataset.id);
    if (action === "delete-vehicle") {
      if (!window.confirm(`Delete vehicle ${button.dataset.id}? Vehicles linked to passes cannot be deleted.`)) return;
      await api(`/vehicles/${encodeURIComponent(button.dataset.id)}`, { method: "DELETE" });
      showToast("Vehicle deleted.");
      await navigate("vehicles");
    }
    if (action === "add-pass") await passModal();
    if (action === "renew-pass") await passModal({ passId: button.dataset.id, amount: button.dataset.amount, vehicleNo: button.closest("tr").children[0].textContent, ownerName: button.closest("tr").children[1].textContent });
  } catch (error) { showToast(error.message, "error"); }
});
document.addEventListener("input", event => {
  const input = event.target.closest("[data-search]");
  if (!input) return;
  clearTimeout(state.searchTimer);
  const page = input.dataset.search;
  const value = input.value;
  state.searchTimer = setTimeout(() => {
    if (page === state.page) navigate(page, value);
  }, 300);
});
document.addEventListener("submit", async event => {
  if (event.target.id === "verifyForm") {
    event.preventDefault();
    const vehicleNo = new FormData(event.target).get("vehicleNo").trim().toUpperCase();
    const result = document.getElementById("verifyResult");
    result.innerHTML = `<div class="empty-state"><span class="spinner-border spinner-border-sm text-primary"></span><div class="mt-2">Checking pass validity...</div></div>`;
    try { result.innerHTML = verificationDetails(await api(`/passes/verify?vehicleNo=${encodeURIComponent(vehicleNo)}`)); }
    catch (error) { result.innerHTML = `<div class="empty-state text-danger"><i class="bi bi-exclamation-circle"></i>${esc(error.message)}</div>`; }
  }
  if (event.target.id === "paymentFilters") {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.target));
    try { await renderPayments(values); } catch (error) { errorView(error); }
  }
  if (event.target.id === "settingsForm") {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.target));
    const url = values.apiEndpoint.replace(/\/+$/, "");
    if (!/^https?:\/\/.+\/api$/i.test(url)) { showToast("API URL should end with /api.", "error"); return; }
    localStorage.setItem("smartTollPlaza", values.plazaName.trim());
    localStorage.setItem("smartTollApi", url);
    showToast("Settings saved.");
  }
});
document.getElementById("mobileMenu").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
document.addEventListener("click", event => {
  const sidebar = document.getElementById("sidebar");
  if (window.innerWidth <= 800 && sidebar.classList.contains("open") &&
      !sidebar.contains(event.target) && !event.target.closest("#mobileMenu")) sidebar.classList.remove("open");
});
const initialPage = window.location.hash.slice(1);
navigate(titles[initialPage] ? initialPage : "dashboard");
