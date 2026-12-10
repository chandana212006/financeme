-- financeme — MySQL 8 schema
-- Run once:  mysql -u root -p < database/schema.sql
-- (or open /install.php in the browser, which runs the same statements)

CREATE DATABASE IF NOT EXISTS financeme CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE financeme;

CREATE TABLE IF NOT EXISTS users (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name              VARCHAR(80)  NOT NULL,
  email             VARCHAR(160) NOT NULL UNIQUE,
  password_hash     VARCHAR(255) NOT NULL,
  university        VARCHAR(120) NULL,
  course            VARCHAR(120) NULL,
  department        VARCHAR(120) NULL,
  academic_year     VARCHAR(20)  NULL,
  monthly_allowance DECIMAL(12,2) NOT NULL DEFAULT 0,
  opening_balance   DECIMAL(12,2) NOT NULL DEFAULT 0,
  currency          CHAR(3)      NOT NULL DEFAULT 'INR',
  avatar_path       VARCHAR(255) NULL,
  preferences       TEXT         NULL,
  is_demo_account   TINYINT(1)   NOT NULL DEFAULT 0,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS transactions (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id        INT UNSIGNED NOT NULL,
  name           VARCHAR(120) NOT NULL,
  amount         DECIMAL(12,2) NOT NULL,
  type           ENUM('income','expense') NOT NULL,
  category       VARCHAR(40)  NOT NULL,
  txn_date       DATE         NOT NULL,
  payment_method VARCHAR(30)  NOT NULL,
  description    VARCHAR(500) NULL,
  is_demo        TINYINT(1)   NOT NULL DEFAULT 0,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_txn_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_txn_user_date (user_id, txn_date)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS budgets (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id    INT UNSIGNED NOT NULL,
  category   VARCHAR(40)  NOT NULL,
  amount     DECIMAL(12,2) NOT NULL,
  is_demo    TINYINT(1)   NOT NULL DEFAULT 0,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_budget_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uq_budget_user_cat (user_id, category)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS savings_goals (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id       INT UNSIGNED NOT NULL,
  name          VARCHAR(80)  NOT NULL,
  icon          VARCHAR(40)  NOT NULL DEFAULT 'target',
  target_amount DECIMAL(12,2) NOT NULL,
  deadline      DATE         NULL,
  completed_at  DATETIME     NULL,
  is_demo       TINYINT(1)   NOT NULL DEFAULT 0,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_goal_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS savings_contributions (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  goal_id        INT UNSIGNED NOT NULL,
  user_id        INT UNSIGNED NOT NULL,
  amount         DECIMAL(12,2) NOT NULL,   -- negative = withdrawal
  note           VARCHAR(160) NULL,
  contributed_on DATE         NOT NULL,
  is_demo        TINYINT(1)   NOT NULL DEFAULT 0,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_contrib_goal FOREIGN KEY (goal_id) REFERENCES savings_goals(id) ON DELETE CASCADE,
  CONSTRAINT fk_contrib_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_contrib_goal (goal_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS recurring_payments (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id        INT UNSIGNED NOT NULL,
  name           VARCHAR(80)  NOT NULL,
  amount         DECIMAL(12,2) NOT NULL,
  category       VARCHAR(40)  NOT NULL,
  frequency      ENUM('weekly','monthly','quarterly','semester','yearly') NOT NULL DEFAULT 'monthly',
  next_due       DATE         NOT NULL,
  payment_method VARCHAR(30)  NOT NULL DEFAULT 'UPI',
  last_paid_on   DATE         NULL,
  is_demo        TINYINT(1)   NOT NULL DEFAULT 0,
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rec_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
