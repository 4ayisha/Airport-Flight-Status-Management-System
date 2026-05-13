"""
============================================================================
Database initialization script
============================================================================
Run once before starting the server:
    python init_db.py

This script:
  1. Creates `database/airport.db` (deletes existing one if present)
  2. Executes `database/schema.sql` to create tables + base seed data
  3. Inserts default users with PROPERLY HASHED passwords
  4. Refreshes sample flight departure_time values to today's date so the
     dashboard always shows fresh-looking data.
============================================================================
"""

import os
import sqlite3
from datetime import datetime, timedelta
from werkzeug.security import generate_password_hash

BASE_DIR     = os.path.abspath(os.path.dirname(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(BASE_DIR, os.pardir))
DB_PATH      = os.path.join(PROJECT_ROOT, 'database', 'airport.db')
SCHEMA_PATH  = os.path.join(PROJECT_ROOT, 'database', 'schema.sql')


def init_database():
    # Fresh start
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)
        print(f'Removed existing database: {DB_PATH}')

    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row

    # Run the schema file
    with open(SCHEMA_PATH, 'r', encoding='utf-8') as f:
        conn.executescript(f.read())
    print('Schema created and base seed data inserted.')

    # ----- Insert default users (hashed passwords) --------------------------
    default_users = [
        # (employee_id, username, password,    full_name,         role_name)
        ('EMP001', 'admin',     'admin123',    'System Administrator', 'admin'),
        ('EMP002', 'officer1',  'officer123',  'Raj Kumar',            'officer'),
        ('EMP003', 'officer2',  'officer123',  'Priya Sharma',         'officer'),
    ]
    for emp_id, uname, pwd, full_name, role_name in default_users:
        role = conn.execute('SELECT role_id FROM roles WHERE role_name = ?',
                            (role_name,)).fetchone()
        conn.execute(
            'INSERT INTO users (employee_id, username, password_hash, '
            'full_name, role_id) VALUES (?, ?, ?, ?, ?)',
            (emp_id, uname, generate_password_hash(pwd), full_name, role['role_id'])
        )
    print(f'Inserted {len(default_users)} default users.')

    # ----- Refresh flight times so seed data looks current ------------------
    now = datetime.now().replace(minute=0, second=0, microsecond=0)
    offsets_hours = [1, 2, 3, 4, 6, 7, 9, 11, 13, 15, -2, -3]
    flights = conn.execute('SELECT flight_id FROM flights ORDER BY flight_id').fetchall()
    for f, h in zip(flights, offsets_hours):
        new_time = (now + timedelta(hours=h)).strftime('%Y-%m-%d %H:%M:%S')
        conn.execute('UPDATE flights SET departure_time = ? WHERE flight_id = ?',
                     (new_time, f['flight_id']))
    print('Refreshed flight departure times to today.')

    conn.commit()
    conn.close()
    print('\n  Database initialized successfully!')
    print(f'  File: {DB_PATH}')
    print('\n  Default login credentials:')
    print('  ----------------------------------------------------')
    print('  ADMIN    -> Emp ID: EMP001 | User: admin    | Pass: admin123')
    print('  OFFICER  -> Emp ID: EMP002 | User: officer1 | Pass: officer123')
    print('  OFFICER  -> Emp ID: EMP003 | User: officer2 | Pass: officer123')
    print('  ----------------------------------------------------\n')


if __name__ == '__main__':
    init_database()
