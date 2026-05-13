/* ============================================================================
   login.js — handles staff login form submission
   ============================================================================ */

const form    = document.getElementById('login-form');
const errBox  = document.getElementById('login-error');
const btn     = document.getElementById('login-btn');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  errBox.hidden = true;
  btn.disabled = true;
  btn.querySelector('.btn-text').textContent = 'Signing in...';

  const payload = {
    employee_id: document.getElementById('employee_id').value.trim(),
    username:    document.getElementById('username').value.trim(),
    password:    document.getElementById('password').value,
  };

  try {
    const data = await api('/api/login', { method: 'POST', body: payload });
    showToast(`Welcome, ${data.user.full_name}`, 'success');
    setTimeout(() => { window.location.href = data.redirect; }, 600);
  } catch (err) {
    errBox.textContent = err.message;
    errBox.hidden = false;
    btn.disabled = false;
    btn.querySelector('.btn-text').textContent = 'Sign In';
  }
});
