/* ============================================================================
   main.js — shared utilities used by every page
   ============================================================================ */

/* ---------- Live digital clock ---------- */
function startClock() {
  const timeEl = document.getElementById('clock-time');
  const dateEl = document.getElementById('clock-date');
  if (!timeEl || !dateEl) return;

  function update() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    timeEl.textContent = `${hh}:${mm}:${ss}`;
    dateEl.textContent = now.toLocaleDateString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
    }).toUpperCase();
  }
  update();
  setInterval(update, 1000);
}

/* ---------- Toast notifications ---------- */
function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('fade-out');
    setTimeout(() => toast.remove(), 250);
  }, duration);
}

/* ---------- API helper (wraps fetch + JSON + error handling) ---------- */
async function api(url, options = {}) {
  const opts = {
    method: options.method || 'GET',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...options,
  };
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
  }

  const res = await fetch(url, opts);
  let data = null;
  try { data = await res.json(); } catch (_) { /* not JSON */ }

  if (!res.ok) {
    const msg = (data && data.error) || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

/* ---------- Format helpers ---------- */
function formatDateTime(isoStr) {
  if (!isoStr) return '—';
  // SQLite returns "YYYY-MM-DD HH:MM:SS" without timezone. Parse safely.
  const d = new Date(isoStr.replace(' ', 'T'));
  if (isNaN(d)) return isoStr;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = d.toLocaleString('en-US', { month: 'short' }).toUpperCase();
  return `${dd} ${mo} ${hh}:${mm}`;
}

function statusClass(status) {
  return 'status-' + status.toLowerCase().replace(/\s+/g, '-');
}

/* ---------- Boot ---------- */
document.addEventListener('DOMContentLoaded', startClock);
