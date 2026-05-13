/* ============================================================================
   admin.js — Admin dashboard logic
   Handles: flights CRUD, users CRUD, activity logs viewing
   ============================================================================ */

let flights = [];
let airlines = [];
let terminals = [];
let roles = [];

/* ---------- Sidebar nav switching ---------- */
const views = {
  flights: { title: 'Flight Management', subtitle: 'Add, edit, and remove scheduled flights', loader: loadFlights },
  users:   { title: 'Officer Management', subtitle: 'Manage airport staff accounts',           loader: loadUsers },
  logs:    { title: 'Activity Logs',      subtitle: 'Audit trail of all user actions',         loader: loadLogs  },
};

document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const target = btn.dataset.view;
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    document.getElementById('view-' + target).classList.add('active');

    document.getElementById('view-title').textContent = views[target].title;
    document.getElementById('view-subtitle').textContent = views[target].subtitle;
    views[target].loader();
  });
});

/* ---------- Logout ---------- */
document.getElementById('logout-btn').addEventListener('click', async () => {
  await api('/api/logout', { method: 'POST' });
  window.location.href = '/';
});

/* ============================================================================
   FLIGHTS
   ============================================================================ */
async function loadFlights() {
  try {
    flights = await api('/api/flights');
    renderFlightsTable();
  } catch (err) {
    showToast('Failed to load flights: ' + err.message, 'error');
  }
}

function renderFlightsTable() {
  const tbody = document.getElementById('flights-tbody');
  const q = document.getElementById('flight-search').value.trim().toLowerCase();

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
      <td>
        <div class="action-buttons">
          <button class="icon-btn edit"   title="Edit"   onclick="openEditFlight(${f.flight_id})">✎</button>
          <button class="icon-btn delete" title="Delete" onclick="deleteFlight(${f.flight_id}, '${f.flight_number}')">🗑</button>
        </div>
      </td>
    </tr>
  `).join('');
}

document.getElementById('flight-search').addEventListener('input', renderFlightsTable);

/* ----- Flight modal ----- */
const flightModal = document.getElementById('flight-modal');
const flightForm  = document.getElementById('flight-form');

document.getElementById('add-flight-btn').addEventListener('click', () => openAddFlight());

async function openAddFlight() {
  await ensureLookups();
  flightForm.reset();
  document.getElementById('f-id').value = '';
  document.getElementById('flight-modal-title').textContent = 'Add Flight';
  flightModal.hidden = false;
}

window.openEditFlight = async function(id) {
  await ensureLookups();
  const f = flights.find(x => x.flight_id === id);
  if (!f) return;
  document.getElementById('flight-modal-title').textContent = `Edit Flight ${f.flight_number}`;
  document.getElementById('f-id').value             = f.flight_id;
  document.getElementById('f-flight-number').value  = f.flight_number;
  document.getElementById('f-destination').value    = f.destination;
  // departure_time is "YYYY-MM-DD HH:MM:SS" → convert to "YYYY-MM-DDTHH:MM"
  document.getElementById('f-departure').value = (f.departure_time || '').replace(' ', 'T').substring(0, 16);
  document.getElementById('f-gate').value           = f.gate_number || '';
  document.getElementById('f-status').value         = f.status;

  // Select correct airline & terminal by matching display name
  const airlineSel  = document.getElementById('f-airline');
  const terminalSel = document.getElementById('f-terminal');
  for (const opt of airlineSel.options)  if (opt.textContent === `${f.airline_code} — ${f.airline_name}`) opt.selected = true;
  for (const opt of terminalSel.options) if (opt.textContent === f.terminal_name) opt.selected = true;

  flightModal.hidden = false;
};

window.deleteFlight = async function(id, num) {
  if (!confirm(`Delete flight ${num}? This cannot be undone.`)) return;
  try {
    await api(`/api/admin/flights/${id}`, { method: 'DELETE' });
    showToast(`Flight ${num} deleted`, 'success');
    loadFlights();
  } catch (err) {
    showToast('Delete failed: ' + err.message, 'error');
  }
};

flightForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('f-id').value;
  const body = {
    flight_number:  document.getElementById('f-flight-number').value.trim(),
    airline_id:     parseInt(document.getElementById('f-airline').value),
    destination:    document.getElementById('f-destination').value.trim(),
    departure_time: document.getElementById('f-departure').value.replace('T', ' ') + ':00',
    gate_number:    document.getElementById('f-gate').value.trim(),
    terminal_id:    parseInt(document.getElementById('f-terminal').value),
    status:         document.getElementById('f-status').value,
  };

  try {
    if (id) {
      await api(`/api/flights/${id}`, { method: 'PUT', body });
      showToast('Flight updated', 'success');
    } else {
      await api('/api/admin/flights', { method: 'POST', body });
      showToast('Flight added', 'success');
    }
    flightModal.hidden = true;
    loadFlights();
  } catch (err) {
    showToast('Save failed: ' + err.message, 'error');
  }
});

/* ----- Load lookups (airlines + terminals) once ----- */
async function ensureLookups() {
  if (airlines.length && terminals.length) return;
  [airlines, terminals] = await Promise.all([
    api('/api/airlines'),
    api('/api/terminals'),
  ]);
  const aSel = document.getElementById('f-airline');
  aSel.innerHTML = airlines.map(a =>
    `<option value="${a.airline_id}">${a.airline_code} — ${a.airline_name}</option>`
  ).join('');
  const tSel = document.getElementById('f-terminal');
  tSel.innerHTML = terminals.map(t =>
    `<option value="${t.terminal_id}">${t.terminal_name}</option>`
  ).join('');
}

/* ============================================================================
   USERS
   ============================================================================ */
async function loadUsers() {
  try {
    const users = await api('/api/admin/users');
    const tbody = document.getElementById('users-tbody');
    if (!users.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="loading-cell">No users found.</td></tr>';
      return;
    }
    tbody.innerHTML = users.map(u => `
      <tr>
        <td>${u.employee_id}</td>
        <td><strong>${u.username}</strong></td>
        <td>${u.full_name}</td>
        <td><span class="badge role-${u.role_name}">${u.role_name}</span></td>
        <td><span class="badge ${u.is_active ? 'active' : 'inactive'}">
          ${u.is_active ? 'Active' : 'Disabled'}</span></td>
        <td>${formatDateTime(u.created_at)}</td>
        <td>
          <div class="action-buttons">
            <button class="icon-btn" title="${u.is_active ? 'Disable' : 'Enable'}"
                    onclick="toggleUser(${u.user_id})">${u.is_active ? '⏸' : '▶'}</button>
            <button class="icon-btn delete" title="Delete"
                    onclick="deleteUser(${u.user_id}, '${u.username}')">🗑</button>
          </div>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    showToast('Failed to load users: ' + err.message, 'error');
  }
}

window.toggleUser = async function(id) {
  try {
    await api(`/api/admin/users/${id}/toggle`, { method: 'POST' });
    showToast('User status changed', 'success');
    loadUsers();
  } catch (err) { showToast(err.message, 'error'); }
};

window.deleteUser = async function(id, name) {
  if (!confirm(`Delete user "${name}"? This cannot be undone.`)) return;
  try {
    await api(`/api/admin/users/${id}`, { method: 'DELETE' });
    showToast(`User ${name} deleted`, 'success');
    loadUsers();
  } catch (err) { showToast(err.message, 'error'); }
};

/* ----- Add user modal ----- */
const userModal = document.getElementById('user-modal');
const userForm  = document.getElementById('user-form');

document.getElementById('add-user-btn').addEventListener('click', async () => {
  if (!roles.length) {
    roles = await api('/api/admin/roles');
    document.getElementById('u-role').innerHTML = roles.map(r =>
      `<option value="${r.role_id}">${r.role_name}</option>`
    ).join('');
  }
  userForm.reset();
  userModal.hidden = false;
});

userForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = {
    employee_id: document.getElementById('u-empid').value.trim(),
    username:    document.getElementById('u-username').value.trim(),
    full_name:   document.getElementById('u-fullname').value.trim(),
    password:    document.getElementById('u-password').value,
    role_id:     parseInt(document.getElementById('u-role').value),
  };
  try {
    await api('/api/admin/users', { method: 'POST', body });
    showToast('User created', 'success');
    userModal.hidden = true;
    loadUsers();
  } catch (err) { showToast(err.message, 'error'); }
});

/* ============================================================================
   LOGS
   ============================================================================ */
async function loadLogs() {
  try {
    const logs = await api('/api/admin/logs');
    const tbody = document.getElementById('logs-tbody');
    if (!logs.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="loading-cell">No logs.</td></tr>';
      return;
    }
    tbody.innerHTML = logs.map(l => `
      <tr>
        <td>${formatDateTime(l.timestamp)}</td>
        <td>${l.username || '<i style="color:var(--text-dim)">deleted</i>'}</td>
        <td><strong style="color:var(--accent)">${l.action}</strong></td>
        <td style="font-family:var(--font-sans); color:var(--text-muted)">${l.details || ''}</td>
        <td style="color:var(--text-dim)">${l.ip_address || ''}</td>
      </tr>
    `).join('');
  } catch (err) {
    showToast('Failed to load logs: ' + err.message, 'error');
  }
}

/* ============================================================================
   MODAL CLOSE
   ============================================================================ */
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => {
    btn.closest('.modal-backdrop').hidden = true;
  });
});
document.querySelectorAll('.modal-backdrop').forEach(m => {
  m.addEventListener('click', (e) => { if (e.target === m) m.hidden = true; });
});

/* ---------- Init ---------- */
loadFlights();
