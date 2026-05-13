-- ============================================================================
-- Airport Flight Status Management System - Database Schema
-- ============================================================================
-- Normalized relational schema with PKs, FKs, constraints, and seed data.
-- Compatible with SQLite (used by default in this project).
-- For MySQL: change AUTOINCREMENT -> AUTO_INCREMENT and adjust types if needed.
-- ============================================================================

PRAGMA foreign_keys = ON;

-- Drop tables in dependency order (child tables first)
DROP TABLE IF EXISTS activity_logs;
DROP TABLE IF EXISTS flights;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS airlines;
DROP TABLE IF EXISTS terminals;

-- ----------------------------------------------------------------------------
-- roles: defines user roles in the system (admin / officer)
-- ----------------------------------------------------------------------------
CREATE TABLE roles (
    role_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    role_name   VARCHAR(30) NOT NULL UNIQUE,
    description VARCHAR(200)
);

-- ----------------------------------------------------------------------------
-- users: airport staff (admins & officers). Public viewers don't need accounts.
-- ----------------------------------------------------------------------------
CREATE TABLE users (
    user_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id   VARCHAR(20)  NOT NULL UNIQUE,
    username      VARCHAR(50)  NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,            -- stores werkzeug PBKDF2 hash
    full_name     VARCHAR(100) NOT NULL,
    role_id       INTEGER      NOT NULL,
    is_active     INTEGER      NOT NULL DEFAULT 1,  -- boolean (1/0)
    created_at    DATETIME     DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES roles(role_id) ON DELETE RESTRICT
);

-- ----------------------------------------------------------------------------
-- airlines: lookup table for airline reference
-- ----------------------------------------------------------------------------
CREATE TABLE airlines (
    airline_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    airline_code VARCHAR(5)  NOT NULL UNIQUE,    -- IATA code, e.g. 'AI', 'EK'
    airline_name VARCHAR(100) NOT NULL,
    country      VARCHAR(50)
);

-- ----------------------------------------------------------------------------
-- terminals: lookup table for airport terminals
-- ----------------------------------------------------------------------------
CREATE TABLE terminals (
    terminal_id   INTEGER PRIMARY KEY AUTOINCREMENT,
    terminal_name VARCHAR(20) NOT NULL UNIQUE,    -- e.g. 'T1', 'T2', 'T3'
    description   VARCHAR(200)
);

-- ----------------------------------------------------------------------------
-- flights: main flight records
-- ----------------------------------------------------------------------------
CREATE TABLE flights (
    flight_id      INTEGER PRIMARY KEY AUTOINCREMENT,
    flight_number  VARCHAR(10)  NOT NULL UNIQUE,
    airline_id     INTEGER      NOT NULL,
    destination    VARCHAR(100) NOT NULL,
    departure_time DATETIME     NOT NULL,
    gate_number    VARCHAR(10),
    terminal_id    INTEGER      NOT NULL,
    status         VARCHAR(20)  NOT NULL DEFAULT 'On Time'
                    CHECK (status IN ('On Time','Delayed','Boarding','Cancelled','Departed','Arrived')),
    updated_at     DATETIME     DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (airline_id)  REFERENCES airlines(airline_id)   ON DELETE RESTRICT,
    FOREIGN KEY (terminal_id) REFERENCES terminals(terminal_id) ON DELETE RESTRICT
);

-- ----------------------------------------------------------------------------
-- activity_logs: audit trail for all admin/officer actions
-- ----------------------------------------------------------------------------
CREATE TABLE activity_logs (
    log_id     INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER,
    action     VARCHAR(50)  NOT NULL,   -- LOGIN, LOGOUT, ADD_FLIGHT, UPDATE_FLIGHT, ...
    details    VARCHAR(500),
    ip_address VARCHAR(45),
    timestamp  DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

-- ============================================================================
-- SEED DATA
-- ============================================================================

-- Roles ----------------------------------------------------------------------
INSERT INTO roles (role_name, description) VALUES
('admin',   'Full system access: manage flights, users, view logs'),
('officer', 'Limited access: update flight status / gate / time only');

-- Airlines -------------------------------------------------------------------
INSERT INTO airlines (airline_code, airline_name, country) VALUES
('AI', 'Air India',         'India'),
('6E', 'IndiGo',            'India'),
('UK', 'Vistara',           'India'),
('SG', 'SpiceJet',          'India'),
('EK', 'Emirates',          'UAE'),
('QR', 'Qatar Airways',     'Qatar'),
('SQ', 'Singapore Airlines','Singapore'),
('BA', 'British Airways',   'UK'),
('LH', 'Lufthansa',         'Germany'),
('AA', 'American Airlines', 'USA');

-- Terminals ------------------------------------------------------------------
INSERT INTO terminals (terminal_name, description) VALUES
('T1', 'Domestic Departures Terminal'),
('T2', 'International Departures Terminal'),
('T3', 'Premium / Business Class Terminal');

-- Users ----------------------------------------------------------------------
-- NOTE: password_hash placeholders below are inserted at runtime by init_db.py
-- so default plain-text passwords are: admin -> 'admin123', officer1 -> 'officer123'
-- These rows are NOT inserted here; see backend/init_db.py.

-- Sample flights -------------------------------------------------------------
-- Times use ISO format. They are illustrative — init_db.py refreshes them to
-- "today + offset" so the dashboard always shows upcoming flights.
INSERT INTO flights (flight_number, airline_id, destination, departure_time, gate_number, terminal_id, status) VALUES
('AI101', 1, 'New Delhi',     '2026-05-13 09:30:00', 'A1',  1, 'On Time'),
('6E202', 2, 'Mumbai',        '2026-05-13 10:15:00', 'B3',  1, 'Boarding'),
('UK505', 3, 'Bengaluru',     '2026-05-13 11:00:00', 'A5',  1, 'On Time'),
('SG303', 4, 'Hyderabad',     '2026-05-13 11:45:00', 'B1',  1, 'Delayed'),
('EK512', 5, 'Dubai',         '2026-05-13 13:20:00', 'C2',  2, 'On Time'),
('QR411', 6, 'Doha',          '2026-05-13 14:10:00', 'C5',  2, 'Boarding'),
('SQ423', 7, 'Singapore',     '2026-05-13 15:30:00', 'D1',  2, 'On Time'),
('BA138', 8, 'London',        '2026-05-13 17:00:00', 'D4',  2, 'On Time'),
('LH761', 9, 'Frankfurt',     '2026-05-13 18:15:00', 'E2',  2, 'Cancelled'),
('AA292',10, 'New York',      '2026-05-13 20:45:00', 'E5',  2, 'On Time'),
('AI809', 1, 'Chennai',       '2026-05-13 08:00:00', 'A2',  1, 'Departed'),
('6E441', 2, 'Kolkata',       '2026-05-13 07:30:00', 'B2',  1, 'Arrived');
