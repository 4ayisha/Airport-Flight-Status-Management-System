"""
============================================================================
Airport Flight Status Management System - Flask Backend
============================================================================
Main application file. Run with:   python app.py
The server starts on http://localhost:5000

Architecture:
  - Flask serves both the HTML templates (rendered) and the JSON REST API
  - SQLite via the standard `sqlite3` module (no ORM, easy to read for beginners)
  - Sessions store the logged-in user; passwords are hashed with werkzeug
  - Role-based access control via decorators (@admin_required / @login_required)
============================================================================
"""

import os
import sqlite3
from datetime import datetime
from functools import wraps

from flask import (Flask, render_template, request, jsonify, session,
                   redirect, url_for, g)
from werkzeug.security import generate_password_hash, check_password_hash

# ---------------------------------------------------------------------------
# App configuration
# ---------------------------------------------------------------------------
BASE_DIR = os.path.abspath(os.path.dirname(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(BASE_DIR, os.pardir))
DB_PATH = os.path.join(PROJECT_ROOT, 'database', 'airport.db')

app = Flask(
    __name__,
    template_folder=os.path.join(PROJECT_ROOT, 'frontend', 'templates'),
    static_folder=os.path.join(PROJECT_ROOT, 'frontend', 'static'),
)
# In production, set this via an environment variable
app.secret_key = os.environ.get('SECRET_KEY', 'change-me-in-production-airport-2026')


# ---------------------------------------------------------------------------
# Database helpers
# ---------------------------------------------------------------------------
def get_db():
    """Return a per-request SQLite connection (cached on `g`)."""
    if 'db' not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row          # access columns by name
        g.db.execute('PRAGMA foreign_keys = ON')
    return g.db


@app.teardown_appcontext
def close_db(_exc):
    db = g.pop('db', None)
    if db is not None:
        db.close()


def log_activity(user_id, action, details=''):
    """Insert an audit-trail row."""
    db = get_db()
    db.execute(
        'INSERT INTO activity_logs (user_id, action, details, ip_address) '
        'VALUES (?, ?, ?, ?)',
        (user_id, action, details, request.remote_addr)
    )
    db.commit()


# ---------------------------------------------------------------------------
# Auth decorators (role-based access control)
# ---------------------------------------------------------------------------
def login_required(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'success': False, 'error': 'Authentication required'}), 401
        return f(*args, **kwargs)
    return wrapper


def admin_required(f):
    @wraps(f)
    def wrapper(*args, **kwargs):
        if 'user_id' not in session:
            return jsonify({'success': False, 'error': 'Authentication required'}), 401
        if session.get('role') != 'admin':
            return jsonify({'success': False, 'error': 'Admin privileges required'}), 403
        return f(*args, **kwargs)
    return wrapper


# ---------------------------------------------------------------------------
# Page routes (render HTML templates)
# ---------------------------------------------------------------------------
@app.route('/')
def index():
    """Public flight status dashboard (no login required)."""
    return render_template('index.html')


@app.route('/login')
def login_page():
    return render_template('login.html')


@app.route('/dashboard')
def dashboard():
    """Routes the user to the right dashboard based on role."""
    if 'user_id' not in session:
        return redirect(url_for('login_page'))
    if session.get('role') == 'admin':
        return render_template('admin.html', username=session.get('username'))
    return render_template('officer.html', username=session.get('username'))


# ---------------------------------------------------------------------------
# Auth API
# ---------------------------------------------------------------------------
@app.route('/api/login', methods=['POST'])
def api_login():
    data = request.get_json() or {}
    employee_id = (data.get('employee_id') or '').strip()
    username    = (data.get('username') or '').strip()
    password    = data.get('password') or ''

    if not (employee_id and username and password):
        return jsonify({'success': False,
                        'error': 'Employee ID, username and password are required'}), 400

    db = get_db()
    row = db.execute(
        'SELECT u.user_id, u.username, u.password_hash, u.is_active, '
        '       u.full_name, r.role_name '
        'FROM users u JOIN roles r ON u.role_id = r.role_id '
        'WHERE u.employee_id = ? AND u.username = ?',
        (employee_id, username)
    ).fetchone()

    if not row or not check_password_hash(row['password_hash'], password):
        return jsonify({'success': False, 'error': 'Invalid credentials'}), 401
    if not row['is_active']:
        return jsonify({'success': False, 'error': 'Account is disabled'}), 403

    # Store session
    session.permanent = True
    session['user_id']   = row['user_id']
    session['username']  = row['username']
    session['full_name'] = row['full_name']
    session['role']      = row['role_name']

    log_activity(row['user_id'], 'LOGIN', f'User {row["username"]} logged in')

    return jsonify({
        'success': True,
        'user': {
            'username':  row['username'],
            'full_name': row['full_name'],
            'role':      row['role_name'],
        },
        'redirect': url_for('dashboard')
    })


@app.route('/api/logout', methods=['POST'])
def api_logout():
    user_id = session.get('user_id')
    if user_id:
        log_activity(user_id, 'LOGOUT', f'User {session.get("username")} logged out')
    session.clear()
    return jsonify({'success': True, 'redirect': url_for('index')})


@app.route('/api/me')
def api_me():
    """Return current session info (for frontend to know who's logged in)."""
    if 'user_id' not in session:
        return jsonify({'logged_in': False})
    return jsonify({
        'logged_in': True,
        'username':  session.get('username'),
        'full_name': session.get('full_name'),
        'role':      session.get('role'),
    })


# ---------------------------------------------------------------------------
# Flights API (public read; protected write)
# ---------------------------------------------------------------------------
@app.route('/api/flights', methods=['GET'])
def api_get_flights():
    """Public endpoint: list all flights with airline & terminal joined."""
    db = get_db()
    rows = db.execute(
        'SELECT f.flight_id, f.flight_number, f.destination, f.departure_time, '
        '       f.gate_number, f.status, f.updated_at, '
        '       a.airline_name, a.airline_code, '
        '       t.terminal_name '
        'FROM flights f '
        'JOIN airlines  a ON f.airline_id  = a.airline_id '
        'JOIN terminals t ON f.terminal_id = t.terminal_id '
        'ORDER BY f.departure_time ASC'
    ).fetchall()
    return jsonify([dict(r) for r in rows])


@app.route('/api/flights/<int:flight_id>', methods=['GET'])
def api_get_flight(flight_id):
    db = get_db()
    row = db.execute(
        'SELECT f.*, a.airline_name, t.terminal_name '
        'FROM flights f '
        'JOIN airlines a ON f.airline_id = a.airline_id '
        'JOIN terminals t ON f.terminal_id = t.terminal_id '
        'WHERE flight_id = ?',
        (flight_id,)
    ).fetchone()
    if not row:
        return jsonify({'success': False, 'error': 'Flight not found'}), 404
    return jsonify(dict(row))


@app.route('/api/admin/flights', methods=['POST'])
@admin_required
def api_add_flight():
    """Admin: create a new flight."""
    data = request.get_json() or {}
    required = ['flight_number', 'airline_id', 'destination',
                'departure_time', 'terminal_id']
    for field in required:
        if not data.get(field):
            return jsonify({'success': False, 'error': f'Missing field: {field}'}), 400

    db = get_db()
    try:
        cur = db.execute(
            'INSERT INTO flights (flight_number, airline_id, destination, '
            'departure_time, gate_number, terminal_id, status) '
            'VALUES (?, ?, ?, ?, ?, ?, ?)',
            (data['flight_number'].upper(), data['airline_id'], data['destination'],
             data['departure_time'], data.get('gate_number', ''),
             data['terminal_id'], data.get('status', 'On Time'))
        )
        db.commit()
        log_activity(session['user_id'], 'ADD_FLIGHT',
                     f'Added flight {data["flight_number"]}')
        return jsonify({'success': True, 'flight_id': cur.lastrowid})
    except sqlite3.IntegrityError as e:
        return jsonify({'success': False,
                        'error': f'Flight number already exists or invalid FK: {e}'}), 400


@app.route('/api/flights/<int:flight_id>', methods=['PUT'])
@login_required
def api_update_flight(flight_id):
    """
    Update a flight. Admins can update everything. Officers can only update
    status, gate_number, and departure_time (cannot rename, change airline, etc.)
    """
    data = request.get_json() or {}
    db = get_db()
    flight = db.execute('SELECT * FROM flights WHERE flight_id = ?',
                        (flight_id,)).fetchone()
    if not flight:
        return jsonify({'success': False, 'error': 'Flight not found'}), 404

    role = session.get('role')
    if role == 'admin':
        allowed = {'flight_number', 'airline_id', 'destination',
                   'departure_time', 'gate_number', 'terminal_id', 'status'}
    else:  # officer
        allowed = {'status', 'gate_number', 'departure_time'}

    fields, values = [], []
    for k, v in data.items():
        if k in allowed:
            fields.append(f'{k} = ?')
            values.append(v)
    if not fields:
        return jsonify({'success': False,
                        'error': 'No updatable fields provided'}), 400

    fields.append("updated_at = CURRENT_TIMESTAMP")
    values.append(flight_id)
    try:
        db.execute(f"UPDATE flights SET {', '.join(fields)} WHERE flight_id = ?",
                   values)
        db.commit()
        log_activity(
            session['user_id'], 'UPDATE_FLIGHT',
            f'Updated flight {flight["flight_number"]}: {data}'
        )
        return jsonify({'success': True})
    except sqlite3.IntegrityError as e:
        return jsonify({'success': False, 'error': str(e)}), 400


@app.route('/api/admin/flights/<int:flight_id>', methods=['DELETE'])
@admin_required
def api_delete_flight(flight_id):
    db = get_db()
    flight = db.execute('SELECT flight_number FROM flights WHERE flight_id = ?',
                        (flight_id,)).fetchone()
    if not flight:
        return jsonify({'success': False, 'error': 'Flight not found'}), 404
    db.execute('DELETE FROM flights WHERE flight_id = ?', (flight_id,))
    db.commit()
    log_activity(session['user_id'], 'DELETE_FLIGHT',
                 f'Deleted flight {flight["flight_number"]}')
    return jsonify({'success': True})


# ---------------------------------------------------------------------------
# Lookup data (airlines & terminals) for dropdowns
# ---------------------------------------------------------------------------
@app.route('/api/airlines')
def api_airlines():
    db = get_db()
    rows = db.execute('SELECT * FROM airlines ORDER BY airline_name').fetchall()
    return jsonify([dict(r) for r in rows])


@app.route('/api/terminals')
def api_terminals():
    db = get_db()
    rows = db.execute('SELECT * FROM terminals ORDER BY terminal_name').fetchall()
    return jsonify([dict(r) for r in rows])


# ---------------------------------------------------------------------------
# User management (admin only)
# ---------------------------------------------------------------------------
@app.route('/api/admin/users', methods=['GET'])
@admin_required
def api_list_users():
    db = get_db()
    rows = db.execute(
        'SELECT u.user_id, u.employee_id, u.username, u.full_name, '
        '       u.is_active, u.created_at, r.role_name '
        'FROM users u JOIN roles r ON u.role_id = r.role_id '
        'ORDER BY u.user_id'
    ).fetchall()
    return jsonify([dict(r) for r in rows])


@app.route('/api/admin/users', methods=['POST'])
@admin_required
def api_create_user():
    data = request.get_json() or {}
    required = ['employee_id', 'username', 'password', 'full_name', 'role_id']
    for f in required:
        if not data.get(f):
            return jsonify({'success': False, 'error': f'Missing field: {f}'}), 400

    db = get_db()
    try:
        cur = db.execute(
            'INSERT INTO users (employee_id, username, password_hash, '
            'full_name, role_id) VALUES (?, ?, ?, ?, ?)',
            (data['employee_id'], data['username'],
             generate_password_hash(data['password']),
             data['full_name'], data['role_id'])
        )
        db.commit()
        log_activity(session['user_id'], 'CREATE_USER',
                     f'Created user {data["username"]}')
        return jsonify({'success': True, 'user_id': cur.lastrowid})
    except sqlite3.IntegrityError as e:
        return jsonify({'success': False,
                        'error': f'Employee ID or username already exists: {e}'}), 400


@app.route('/api/admin/users/<int:user_id>', methods=['DELETE'])
@admin_required
def api_delete_user(user_id):
    if user_id == session.get('user_id'):
        return jsonify({'success': False,
                        'error': "You can't delete your own account"}), 400
    db = get_db()
    user = db.execute('SELECT username FROM users WHERE user_id = ?',
                      (user_id,)).fetchone()
    if not user:
        return jsonify({'success': False, 'error': 'User not found'}), 404
    db.execute('DELETE FROM users WHERE user_id = ?', (user_id,))
    db.commit()
    log_activity(session['user_id'], 'DELETE_USER',
                 f'Deleted user {user["username"]}')
    return jsonify({'success': True})


@app.route('/api/admin/users/<int:user_id>/toggle', methods=['POST'])
@admin_required
def api_toggle_user(user_id):
    """Enable / disable a user account."""
    if user_id == session.get('user_id'):
        return jsonify({'success': False,
                        'error': "You can't disable your own account"}), 400
    db = get_db()
    user = db.execute('SELECT username, is_active FROM users WHERE user_id = ?',
                      (user_id,)).fetchone()
    if not user:
        return jsonify({'success': False, 'error': 'User not found'}), 404
    new_state = 0 if user['is_active'] else 1
    db.execute('UPDATE users SET is_active = ? WHERE user_id = ?',
               (new_state, user_id))
    db.commit()
    log_activity(session['user_id'], 'TOGGLE_USER',
                 f'Set {user["username"]} active={new_state}')
    return jsonify({'success': True, 'is_active': new_state})


# ---------------------------------------------------------------------------
# Activity logs (admin only)
# ---------------------------------------------------------------------------
@app.route('/api/admin/logs')
@admin_required
def api_logs():
    db = get_db()
    rows = db.execute(
        'SELECT l.log_id, l.action, l.details, l.ip_address, l.timestamp, '
        '       u.username '
        'FROM activity_logs l LEFT JOIN users u ON l.user_id = u.user_id '
        'ORDER BY l.timestamp DESC LIMIT 200'
    ).fetchall()
    return jsonify([dict(r) for r in rows])


@app.route('/api/admin/roles')
@admin_required
def api_roles():
    db = get_db()
    rows = db.execute('SELECT * FROM roles').fetchall()
    return jsonify([dict(r) for r in rows])


# ---------------------------------------------------------------------------
# Generic error handlers
# ---------------------------------------------------------------------------
@app.errorhandler(404)
def not_found(_e):
    if request.path.startswith('/api/'):
        return jsonify({'success': False, 'error': 'Not found'}), 404
    return render_template('index.html'), 404


@app.errorhandler(500)
def server_error(_e):
    return jsonify({'success': False, 'error': 'Internal server error'}), 500


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------
if __name__ == '__main__':
    if not os.path.exists(DB_PATH):
        print('Database not found. Please run: python init_db.py')
    app.run(host='0.0.0.0', port=5000, debug=True)
