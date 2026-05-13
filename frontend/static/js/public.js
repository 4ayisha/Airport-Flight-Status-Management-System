/* ============================================================================
   public.js — public flight status dashboard
   ============================================================================ */

const REFRESH_INTERVAL = 10;   // seconds

let allFlights = [];
let countdown = REFRESH_INTERVAL;

const board       = document.getElementById('flight-board');
const searchInput = document.getElementById('search-input');
const statusFilter= document.getElementById('status-filter');
const counterEl   = document.getElementById('refresh-counter');

/* ---------- Fetch & render ---------- */
async function loadFlights() {
  try {
    allFlights = await api('/api/flights');
    renderBoard();
    updateStats();
  } catch (err) {
    board.innerHTML = `<div class="empty-row">⚠ Unable to load flight data: ${err.message}</div>`;
  }
}

function renderBoard() {
  const q = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value;

  const filtered = allFlights.filter(f => {
    if (status && f.status !== status) return false;
    if (!q) return true;
    return (
      f.flight_number.toLowerCase().includes(q) ||
      f.airline_name.toLowerCase().includes(q) ||
      f.destination.toLowerCase().includes(q)
    );
  });

  if (filtered.length === 0) {
    board.innerHTML = '<div class="empty-row">No flights match your search.</div>';
    return;
  }

  board.innerHTML = filtered.map(f => `
    <div class="flight-row">
      <div class="flight-number">${f.flight_number}</div>
      <div class="airline-cell">
        <span class="airline-code">${f.airline_code}</span>
        <span>${f.airline_name}</span>
      </div>
      <div class="destination">${f.destination}</div>
      <div class="departure-time">${formatDateTime(f.departure_time)}</div>
      <div class="gate-cell">${f.gate_number || '—'}</div>
      <div class="terminal-cell">${f.terminal_name}</div>
      <div><span class="status-badge ${statusClass(f.status)}">${f.status}</span></div>
    </div>
  `).join('');
}

function updateStats() {
  const counts = {
    total:      allFlights.length,
    'On Time':   0,
    'Boarding':  0,
    'Delayed':   0,
    'Cancelled': 0,
  };
  allFlights.forEach(f => { if (counts[f.status] !== undefined) counts[f.status]++; });
  document.getElementById('stat-total').textContent     = counts.total;
  document.getElementById('stat-ontime').textContent    = counts['On Time'];
  document.getElementById('stat-boarding').textContent  = counts['Boarding'];
  document.getElementById('stat-delayed').textContent   = counts['Delayed'];
  document.getElementById('stat-cancelled').textContent = counts['Cancelled'];
}

/* ---------- Auto-refresh ticker ---------- */
function tickRefresh() {
  countdown--;
  if (countdown <= 0) {
    countdown = REFRESH_INTERVAL;
    loadFlights();
  }
  counterEl.textContent = countdown;
}

/* ---------- Wire up ---------- */
searchInput.addEventListener('input', renderBoard);
statusFilter.addEventListener('change', renderBoard);

loadFlights();
setInterval(tickRefresh, 1000);
