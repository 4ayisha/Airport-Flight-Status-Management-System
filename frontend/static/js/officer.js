/* ============================================================================
   officer.js — Officer dashboard
   Officers can only update: status, gate_number, departure_time.
   No add/delete, no user management.
   ============================================================================ */

let flights = [];

const tbody       = document.getElementById('flights-tbody');
const searchInput = document.getElementById('flight-search');
const modal       = document.getElementById('update-modal');
const form        = document.getElementById('update-form');

/* ---------- Logout ---------- */
document.getElementById('logout-btn').addEventListener('click', async () => {
  await api('/api/logout', { method: 'POST' });
  window.location.href = '/';
});

/* ---------- Fetch & render ---------- */
async function loadFlights() {
  try {
    flights = await api('/api/flights');
    render();
  } catch (err) {
    showToast('Failed to load flights: ' + err.message, 'error');
  }
}

function render() {
  const q = searchInput.value.trim().toLowerCase();
  const filtered = flights.filter(f =>
    !q ||
    f.flight_number.toLowerCase().includes(q) ||
    f.destination.toLowerCase().includes(q) ||
    f.airline_name.toLowerCase().includes(q)
  );

  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="loading-cell">No flights found.</td></tr>';
    return;
  }
  tbody.innerHTML = filtered.map(f => `
    <tr>
      <td><strong style="color:var(--accent)">${f.flight_number}</strong></td>
      <td>${f.airline_name}</td>
      <td>${f.destination}</td>
      <td>${formatDateTime(f.departure_time)}</td>
      <td>${f.gate_number || '—'}</td>
      <td>${f.terminal_name}</td>
      <td><span class="status-badge ${statusClass(f.status)}">${f.status}</span></td>
      <td><button class="btn btn-primary btn-small" onclick="openUpdate(${f.flight_id})">Update</button></td>
    </tr>
  `).join('');
}

searchInput.addEventListener('input', render);

/* ---------- Update modal ---------- */
window.openUpdate = function(id) {
  const f = flights.find(x => x.flight_id === id);
  if (!f) return;
  document.getElementById('upd-flight-num').textContent = f.flight_number;
  document.getElementById('upd-id').value        = f.flight_id;
  document.getElementById('upd-status').value    = f.status;
  document.getElementById('upd-gate').value      = f.gate_number || '';
  document.getElementById('upd-departure').value = (f.departure_time || '').replace(' ', 'T').substring(0, 16);
  modal.hidden = false;
};

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('upd-id').value;
  const body = {
    status:         document.getElementById('upd-status').value,
    gate_number:    document.getElementById('upd-gate').value.trim(),
    departure_time: document.getElementById('upd-departure').value.replace('T', ' ') + ':00',
  };
  try {
    await api(`/api/flights/${id}`, { method: 'PUT', body });
    showToast('Flight updated', 'success');
    modal.hidden = true;
    loadFlights();
  } catch (err) {
    showToast('Update failed: ' + err.message, 'error');
  }
});

/* ---------- Modal close ---------- */
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => modal.hidden = true);
});
modal.addEventListener('click', (e) => { if (e.target === modal) modal.hidden = true; });

/* ---------- Init ---------- */
loadFlights();
// Auto-refresh every 30s for officers
setInterval(loadFlights, 30000);
