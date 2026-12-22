-- ============================================================
-- AI-Based Public Grievance & Civic Issue Reporting System
-- MySQL Schema (MySQL 8.0+)
-- ============================================================
-- Usage:
--   mysql -u root -p < server/src/db/schema.mysql.sql
--   Then set DB_MODE=mysql in .env and start the Node server.

CREATE DATABASE IF NOT EXISTS civic_grievance
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE civic_grievance;

CREATE TABLE IF NOT EXISTS departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(16) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL UNIQUE,
  category VARCHAR(120) NOT NULL,
  description VARCHAR(255) NOT NULL,
  sla_hours INT NOT NULL DEFAULT 48,
  contact_email VARCHAR(160) NOT NULL,
  color VARCHAR(24) NOT NULL DEFAULT '#0f766e',
  created_at VARCHAR(40) NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(40) NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('citizen', 'staff', 'admin') NOT NULL DEFAULT 'citizen',
  department_id INT NULL,
  created_at VARCHAR(40) NOT NULL,
  CONSTRAINT fk_users_department
    FOREIGN KEY (department_id) REFERENCES departments(id)
    ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS staff (
  user_id INT PRIMARY KEY,
  staff_name VARCHAR(120) NOT NULL,
  department_id INT NOT NULL,
  created_at VARCHAR(40) NOT NULL,
  CONSTRAINT fk_staff_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_staff_department
    FOREIGN KEY (department_id) REFERENCES departments(id),
  INDEX idx_staff_department (department_id)
);

CREATE TABLE IF NOT EXISTS complaints (
  id INT AUTO_INCREMENT PRIMARY KEY,
  complaint_code VARCHAR(32) NOT NULL UNIQUE,
  citizen_id INT NOT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(120) NOT NULL,
  department_id INT NOT NULL,
  priority ENUM('Low', 'Medium', 'High') NOT NULL DEFAULT 'Medium',
  status ENUM('Submitted', 'Assigned', 'In Progress', 'Resolved', 'Reopened') NOT NULL DEFAULT 'Submitted',
  location_address VARCHAR(255) NOT NULL,
  latitude DOUBLE NULL,
  longitude DOUBLE NULL,
  location_source VARCHAR(32) NOT NULL DEFAULT 'address',
  photo_url VARCHAR(255) NULL,
  ai_category VARCHAR(120) NULL,
  ai_department VARCHAR(120) NULL,
  ai_priority ENUM('Low', 'Medium', 'High') NULL,
  ai_confidence INT NULL,
  ai_reason TEXT NULL,
  ai_keywords TEXT NULL,
  ai_engine VARCHAR(64) NULL,
  resolution_note TEXT NULL,
  citizen_confirmed TINYINT(1) NULL,
  citizen_feedback TEXT NULL,
  created_at VARCHAR(40) NOT NULL,
  updated_at VARCHAR(40) NOT NULL,
  resolved_at VARCHAR(40) NULL,
  CONSTRAINT fk_complaints_citizen
    FOREIGN KEY (citizen_id) REFERENCES users(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_complaints_department
    FOREIGN KEY (department_id) REFERENCES departments(id)
    ON DELETE RESTRICT,
  INDEX idx_complaints_status (status),
  INDEX idx_complaints_priority (priority),
  INDEX idx_complaints_department (department_id),
  INDEX idx_complaints_citizen (citizen_id)
);

CREATE TABLE IF NOT EXISTS complaint_updates (
  id INT AUTO_INCREMENT PRIMARY KEY,
  complaint_id INT NOT NULL,
  actor_id INT NULL,
  actor_name VARCHAR(120) NOT NULL,
  actor_role VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL,
  note TEXT NOT NULL,
  created_at VARCHAR(40) NOT NULL,
  CONSTRAINT fk_updates_complaint
    FOREIGN KEY (complaint_id) REFERENCES complaints(id)
    ON DELETE CASCADE,
  INDEX idx_updates_complaint (complaint_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  complaint_id INT NULL,
  complaint_code VARCHAR(32) NULL,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(32) NOT NULL DEFAULT 'status',
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at VARCHAR(40) NOT NULL,
  CONSTRAINT fk_notifications_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE,
  INDEX idx_notifications_user (user_id, is_read)
);
