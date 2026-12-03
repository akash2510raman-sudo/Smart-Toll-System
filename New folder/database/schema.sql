CREATE DATABASE IF NOT EXISTS smart_toll
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;
USE smart_toll;

CREATE TABLE IF NOT EXISTS vehicles (
  vehicle_no VARCHAR(15) NOT NULL,
  owner_name VARCHAR(100) NOT NULL,
  phone VARCHAR(10) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (vehicle_no),
  CONSTRAINT chk_vehicle_phone CHECK (phone REGEXP '^[6-9][0-9]{9}$')
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS passes (
  pass_id VARCHAR(40) NOT NULL,
  vehicle_no VARCHAR(15) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (pass_id),
  KEY idx_pass_vehicle (vehicle_no),
  KEY idx_pass_validity (start_date, end_date),
  CONSTRAINT fk_pass_vehicle FOREIGN KEY (vehicle_no) REFERENCES vehicles(vehicle_no)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_pass_dates CHECK (end_date >= start_date),
  CONSTRAINT chk_pass_amount CHECK (amount > 0)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS payments (
  payment_id VARCHAR(40) NOT NULL,
  pass_id VARCHAR(40) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  payment_date DATE NOT NULL,
  status ENUM('SUCCESS', 'PENDING', 'FAILED') NOT NULL DEFAULT 'SUCCESS',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (payment_id),
  KEY idx_payment_pass (pass_id),
  KEY idx_payment_date_status (payment_date, status),
  CONSTRAINT fk_payment_pass FOREIGN KEY (pass_id) REFERENCES passes(pass_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_payment_amount CHECK (amount > 0)
) ENGINE=InnoDB;
