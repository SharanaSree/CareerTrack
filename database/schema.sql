-- CareerTrack MySQL Schema
-- Safe initialization script (non-destructive: uses IF NOT EXISTS)

CREATE DATABASE IF NOT EXISTS `careertrack`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE `careertrack`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` int NOT NULL AUTO_INCREMENT,
  `full_name` varchar(100) NOT NULL,
  `email` varchar(100) NOT NULL,
  `college_name` varchar(150) DEFAULT NULL,
  `department` varchar(100) DEFAULT NULL,
  `password_hash` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `applications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `company_name` varchar(150) NOT NULL,
  `job_role` varchar(150) NOT NULL,
  `job_type` enum('Internship','Full-Time','Co-op','Part-Time') NOT NULL DEFAULT 'Internship',
  `application_date` date NOT NULL,
  `application_status` enum('Applied','Interview','Offer','Rejected') NOT NULL DEFAULT 'Applied',
  `job_description` text,
  `job_link` varchar(500) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_applications_user_date` (`user_id`,`application_date`),
  KEY `idx_applications_user_status` (`user_id`,`application_status`),
  KEY `idx_applications_user_type` (`user_id`,`job_type`),
  CONSTRAINT `fk_applications_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `interviews` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `application_id` int DEFAULT NULL,
  `company_name` varchar(150) DEFAULT NULL,
  `job_role` varchar(150) DEFAULT NULL,
  `interview_date` date NOT NULL,
  `interview_time` time NOT NULL,
  `interview_type` varchar(80) NOT NULL DEFAULT 'Technical Round',
  `interview_status` enum('Scheduled','Completed','Cancelled') NOT NULL DEFAULT 'Scheduled',
  `notes` text,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_interviews_user_date` (`user_id`,`interview_date`,`interview_time`),
  KEY `idx_interviews_application` (`application_id`),
  CONSTRAINT `fk_interviews_application` FOREIGN KEY (`application_id`) REFERENCES `applications` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_interviews_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
