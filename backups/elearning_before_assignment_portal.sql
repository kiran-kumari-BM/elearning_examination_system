-- MySQL dump 10.13  Distrib 9.5.0, for macos26.0 (arm64)
--
-- Host: localhost    Database: elearning_db
-- ------------------------------------------------------
-- Server version	9.5.0

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
SET @MYSQLDUMP_TEMP_LOG_BIN = @@SESSION.SQL_LOG_BIN;
SET @@SESSION.SQL_LOG_BIN= 0;

--
-- GTID state at the beginning of the backup 
--

SET @@GLOBAL.GTID_PURGED=/*!80000 '+'*/ '43495ba2-b6e0-11f0-838a-d070c072fa8d:1-275';

--
-- Table structure for table `Assignment`
--

DROP TABLE IF EXISTS `Assignment`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Assignment` (
  `assignment_id` int NOT NULL AUTO_INCREMENT,
  `course_id` int NOT NULL,
  `title` varchar(150) NOT NULL,
  `description` text,
  `due_date` datetime DEFAULT NULL,
  `max_marks` decimal(5,2) DEFAULT '100.00',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`assignment_id`),
  UNIQUE KEY `assignment_id` (`assignment_id`,`course_id`),
  KEY `course_id` (`course_id`),
  CONSTRAINT `assignment_ibfk_1` FOREIGN KEY (`course_id`) REFERENCES `Course` (`course_id`) ON DELETE CASCADE,
  CONSTRAINT `assignment_chk_1` CHECK (((`max_marks` > 0) and (`max_marks` <= 100)))
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Assignment`
--

LOCK TABLES `Assignment` WRITE;
/*!40000 ALTER TABLE `Assignment` DISABLE KEYS */;
INSERT INTO `Assignment` VALUES (1,1,'Python Basics Assignment','Write Python programs using variables, data types and operators.','2026-12-20 23:59:00',20.00,'2026-12-09 04:14:41'),(2,1,'Control Structures Assignment','Solve programming problems using conditional statements and loops.','2026-12-25 23:59:00',30.00,'2026-12-09 04:14:41');
/*!40000 ALTER TABLE `Assignment` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `AssignmentSubmission`
--

DROP TABLE IF EXISTS `AssignmentSubmission`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `AssignmentSubmission` (
  `submission_id` int NOT NULL AUTO_INCREMENT,
  `assignment_id` int NOT NULL,
  `course_id` int NOT NULL,
  `student_id` int NOT NULL,
  `submission_text` text,
  `file_url` varchar(500) DEFAULT NULL,
  `submitted_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `marks` decimal(5,2) DEFAULT NULL,
  `feedback` text,
  PRIMARY KEY (`submission_id`),
  UNIQUE KEY `assignment_id` (`assignment_id`,`student_id`),
  KEY `assignment_id_2` (`assignment_id`,`course_id`),
  KEY `student_id` (`student_id`,`course_id`),
  CONSTRAINT `assignmentsubmission_ibfk_1` FOREIGN KEY (`assignment_id`, `course_id`) REFERENCES `Assignment` (`assignment_id`, `course_id`) ON DELETE CASCADE,
  CONSTRAINT `assignmentsubmission_ibfk_2` FOREIGN KEY (`student_id`, `course_id`) REFERENCES `Enrollment` (`student_id`, `course_id`) ON DELETE CASCADE,
  CONSTRAINT `assignmentsubmission_chk_1` CHECK (((`marks` is null) or (`marks` >= 0)))
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `AssignmentSubmission`
--

LOCK TABLES `AssignmentSubmission` WRITE;
/*!40000 ALTER TABLE `AssignmentSubmission` DISABLE KEYS */;
INSERT INTO `AssignmentSubmission` VALUES (1,1,1,1,'Completed Python programs covering variables, data types and operators.',NULL,'2026-12-09 04:15:13',18.00,'Good understanding of Python basics. Well-written programs.'),(2,2,1,1,'Completed programs using if-else statements, for loops and while loops.',NULL,'2026-12-09 04:15:13',26.00,'Good implementation of loops and conditional statements.'),(3,1,1,2,'Completed Python programs covering variables, data types and operators.',NULL,'2026-12-09 08:52:50',17.00,'Good work. Improve code documentation.');
/*!40000 ALTER TABLE `AssignmentSubmission` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Course`
--

DROP TABLE IF EXISTS `Course`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Course` (
  `course_id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(100) NOT NULL,
  `instructor_name` varchar(100) DEFAULT NULL,
  `duration_weeks` int DEFAULT NULL,
  PRIMARY KEY (`course_id`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Course`
--

LOCK TABLES `Course` WRITE;
/*!40000 ALTER TABLE `Course` DISABLE KEYS */;
INSERT INTO `Course` VALUES (1,'Python Programming','Dr. Sharma',8),(2,'Database Management Systems','Prof. Rao',10),(3,'Web Development','Dr. Kumar',12),(4,'Machine Learning','Prof. Mehta',10),(5,'Computer Networks','Dr. Singh',8),(6,'Business Intelligence ','Sumalatha Aradhya',8);
/*!40000 ALTER TABLE `Course` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `CourseModule`
--

DROP TABLE IF EXISTS `CourseModule`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `CourseModule` (
  `module_id` int NOT NULL AUTO_INCREMENT,
  `course_id` int NOT NULL,
  `module_title` varchar(150) NOT NULL,
  `description` text,
  `sequence_no` int NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`module_id`),
  UNIQUE KEY `course_id` (`course_id`,`sequence_no`),
  CONSTRAINT `coursemodule_ibfk_1` FOREIGN KEY (`course_id`) REFERENCES `Course` (`course_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `CourseModule`
--

LOCK TABLES `CourseModule` WRITE;
/*!40000 ALTER TABLE `CourseModule` DISABLE KEYS */;
INSERT INTO `CourseModule` VALUES (1,1,'Python Fundamentals','Introduction to Python programming, syntax and basic concepts.',1,'2026-12-09 04:11:58'),(2,1,'Control Structures and Functions','Learn conditions, loops and reusable functions in Python.',2,'2026-12-09 04:11:58'),(3,1,'Advanced Python Programming','Learn advanced Python concepts and programming techniques.',3,'2026-12-09 13:03:40');
/*!40000 ALTER TABLE `CourseModule` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Enrollment`
--

DROP TABLE IF EXISTS `Enrollment`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Enrollment` (
  `student_id` int NOT NULL,
  `course_id` int NOT NULL,
  `enroll_date` date DEFAULT NULL,
  `status` varchar(20) DEFAULT NULL,
  PRIMARY KEY (`student_id`,`course_id`),
  KEY `course_id` (`course_id`),
  CONSTRAINT `enrollment_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `Student` (`student_id`),
  CONSTRAINT `enrollment_ibfk_2` FOREIGN KEY (`course_id`) REFERENCES `Course` (`course_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Enrollment`
--

LOCK TABLES `Enrollment` WRITE;
/*!40000 ALTER TABLE `Enrollment` DISABLE KEYS */;
INSERT INTO `Enrollment` VALUES (1,1,'2026-01-10','Completed'),(1,2,'2026-01-11','Completed'),(2,1,'2026-01-10','Completed'),(2,3,'2026-01-12','Completed'),(3,1,'2026-01-10','Completed'),(3,2,'2026-01-11','Completed'),(4,2,'2026-01-13','Completed'),(4,5,'2026-01-14','Completed'),(5,1,'2026-01-15','Completed'),(5,4,'2026-01-16','Completed'),(6,2,'2026-01-17','Completed'),(6,3,'2026-01-18','Completed'),(7,3,'2026-01-19','Completed'),(7,5,'2026-01-20','Completed'),(8,1,'2026-01-22','Completed'),(8,4,'2026-01-21','Completed'),(9,2,'2026-01-24','Completed'),(9,5,'2026-01-23','Completed'),(10,3,'2026-01-26','Completed'),(10,4,'2026-01-25','Completed'),(14,1,'2026-12-09','Active');
/*!40000 ALTER TABLE `Enrollment` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ExamResult`
--

DROP TABLE IF EXISTS `ExamResult`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ExamResult` (
  `result_id` int NOT NULL AUTO_INCREMENT,
  `student_id` int DEFAULT NULL,
  `course_id` int DEFAULT NULL,
  `marks` decimal(5,2) DEFAULT NULL,
  PRIMARY KEY (`result_id`),
  KEY `student_id` (`student_id`,`course_id`),
  CONSTRAINT `examresult_ibfk_1` FOREIGN KEY (`student_id`, `course_id`) REFERENCES `Enrollment` (`student_id`, `course_id`),
  CONSTRAINT `examresult_chk_1` CHECK ((`marks` between 0 and 100))
) ENGINE=InnoDB AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ExamResult`
--

LOCK TABLES `ExamResult` WRITE;
/*!40000 ALTER TABLE `ExamResult` DISABLE KEYS */;
INSERT INTO `ExamResult` VALUES (1,1,1,95.00),(2,1,2,88.00),(3,2,1,82.00),(4,2,3,90.00),(5,3,1,76.00),(6,3,2,85.00),(7,4,2,92.00),(8,4,5,78.00),(9,5,1,89.00),(10,5,4,94.00),(11,6,2,80.00),(12,6,3,86.00),(13,7,3,73.00),(14,7,5,81.00),(15,8,4,97.00),(16,8,1,91.00),(17,9,5,88.00),(18,9,2,75.00),(19,10,4,84.00),(20,10,3,93.00);
/*!40000 ALTER TABLE `ExamResult` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `LearningResource`
--

DROP TABLE IF EXISTS `LearningResource`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `LearningResource` (
  `resource_id` int NOT NULL AUTO_INCREMENT,
  `lesson_id` int NOT NULL,
  `resource_title` varchar(150) NOT NULL,
  `resource_type` enum('PDF','PPT','DOC','LINK','OTHER') NOT NULL,
  `resource_url` varchar(500) NOT NULL,
  `uploaded_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`resource_id`),
  KEY `lesson_id` (`lesson_id`),
  CONSTRAINT `learningresource_ibfk_1` FOREIGN KEY (`lesson_id`) REFERENCES `Lesson` (`lesson_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `LearningResource`
--

LOCK TABLES `LearningResource` WRITE;
/*!40000 ALTER TABLE `LearningResource` DISABLE KEYS */;
INSERT INTO `LearningResource` VALUES (1,1,'Python Introduction Notes','PDF','https://example.com/python-introduction.pdf','2026-12-09 04:13:25'),(2,2,'Python Data Types Notes','PDF','https://example.com/python-data-types.pdf','2026-12-09 04:13:25'),(3,3,'Python Operators Reference','LINK','https://docs.python.org/3/library/operator.html','2026-12-09 04:13:25');
/*!40000 ALTER TABLE `LearningResource` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Lesson`
--

DROP TABLE IF EXISTS `Lesson`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Lesson` (
  `lesson_id` int NOT NULL AUTO_INCREMENT,
  `module_id` int NOT NULL,
  `lesson_title` varchar(150) NOT NULL,
  `description` text,
  `video_url` varchar(500) DEFAULT NULL,
  `duration_minutes` int DEFAULT '0',
  `sequence_no` int NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`lesson_id`),
  UNIQUE KEY `module_id` (`module_id`,`sequence_no`),
  CONSTRAINT `lesson_ibfk_1` FOREIGN KEY (`module_id`) REFERENCES `CourseModule` (`module_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Lesson`
--

LOCK TABLES `Lesson` WRITE;
/*!40000 ALTER TABLE `Lesson` DISABLE KEYS */;
INSERT INTO `Lesson` VALUES (1,1,'Introduction to Python','Understand Python, its features and applications.','https://www.youtube.com/results?search_query=python+introduction+tutorial',15,1,'2026-12-09 04:12:21'),(2,1,'Python Variables and Data Types','Learn variables, numbers, strings and basic data types.','https://www.youtube.com/results?search_query=python+variables+data+types',25,2,'2026-12-09 04:12:21'),(3,1,'Python Operators','Understand arithmetic, logical and comparison operators.','https://www.youtube.com/results?search_query=python+operators+tutorial',20,3,'2026-12-09 04:12:21'),(4,2,'Conditional Statements','Learn if, elif and else statements.','https://www.youtube.com/results?search_query=python+if+else+tutorial',20,1,'2026-12-09 04:12:21'),(5,2,'Loops in Python','Understand for loops and while loops.','https://www.youtube.com/results?search_query=python+loops+tutorial',30,2,'2026-12-09 04:12:21'),(6,2,'Functions in Python','Learn how to define and call reusable functions.','https://www.youtube.com/results?search_query=python+functions+tutorial',25,3,'2026-12-09 04:12:21');
/*!40000 ALTER TABLE `Lesson` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `LessonProgress`
--

DROP TABLE IF EXISTS `LessonProgress`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `LessonProgress` (
  `progress_id` int NOT NULL AUTO_INCREMENT,
  `student_id` int NOT NULL,
  `lesson_id` int NOT NULL,
  `status` enum('Not Started','In Progress','Completed') DEFAULT 'Not Started',
  `completed_at` datetime DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`progress_id`),
  UNIQUE KEY `student_id` (`student_id`,`lesson_id`),
  KEY `lesson_id` (`lesson_id`),
  CONSTRAINT `lessonprogress_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `Student` (`student_id`) ON DELETE CASCADE,
  CONSTRAINT `lessonprogress_ibfk_2` FOREIGN KEY (`lesson_id`) REFERENCES `Lesson` (`lesson_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `LessonProgress`
--

LOCK TABLES `LessonProgress` WRITE;
/*!40000 ALTER TABLE `LessonProgress` DISABLE KEYS */;
INSERT INTO `LessonProgress` VALUES (1,1,1,'Completed','2026-12-09 09:44:06','2026-12-09 04:14:06'),(2,1,2,'Completed','2026-12-09 09:44:06','2026-12-09 04:14:06'),(3,1,3,'Completed','2026-12-09 15:03:23','2026-12-09 09:33:23');
/*!40000 ALTER TABLE `LessonProgress` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `Student`
--

DROP TABLE IF EXISTS `Student`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `Student` (
  `student_id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `email` varchar(100) NOT NULL,
  `dept` varchar(50) DEFAULT NULL,
  PRIMARY KEY (`student_id`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=16 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Student`
--

LOCK TABLES `Student` WRITE;
/*!40000 ALTER TABLE `Student` DISABLE KEYS */;
INSERT INTO `Student` VALUES (1,'Aarav Sharma','aarav@gmail.com','CSE'),(2,'Priya Reddy','priya@gmail.com','ISE'),(3,'Rahul Kumar','rahul@gmail.com','CSE'),(4,'Sneha Patil','sneha@gmail.com','ECE'),(5,'Arjun Mehta','arjun@gmail.com','AI&DS'),(6,'Ananya Rao','ananya@gmail.com','CSE'),(7,'Vikram Singh','vikram@gmail.com','ISE'),(8,'Kavya Nair','kavya@gmail.com','AI&DS'),(9,'Rohan Das','rohan@gmail.com','ECE'),(10,'Meera Joshi','meera@gmail.com','AI&DS'),(11,'Rahul P','1si24ad022@gmail.com','ECE'),(12,'monika M','monika@gmail.com','AI&DS'),(14,'KiranKumari B M','kirankumarimanjunath@gmail.com','Computer Science');
/*!40000 ALTER TABLE `Student` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `UserAccount`
--

DROP TABLE IF EXISTS `UserAccount`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `UserAccount` (
  `user_id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `email` varchar(100) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('ADMIN','FACULTY','STUDENT') NOT NULL,
  `student_id` int DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `student_id` (`student_id`),
  CONSTRAINT `fk_user_student` FOREIGN KEY (`student_id`) REFERENCES `Student` (`student_id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `UserAccount`
--

LOCK TABLES `UserAccount` WRITE;
/*!40000 ALTER TABLE `UserAccount` DISABLE KEYS */;
INSERT INTO `UserAccount` VALUES (3,'KiranKumari B M','kirankumarimanjunath@gmail.com','scrypt:32768:8:1$YtuBh8fFEj2pxtSj$b5c09ede92c87db8fef9986e8cd765de563766bff09e0a929a0f9f6b9b0526781205bf5d7c6a961b3fc0a8b29112db6df77bbbd906f6ff4eb9f5826615c29983','STUDENT',14,'2026-12-09 13:36:52'),(5,'swathi c','swathi@gmail.com','scrypt:32768:8:1$NOUUcR4BDsxtsJKv$4244237399c3a71941d222f359a4e0560e353375eea9aed9775f23d4b086baad81477226c7f6d8c44fceba4a4ee7434492648e9e6679d8caaaa4190d29bafca8','FACULTY',NULL,'2026-12-09 13:42:21');
/*!40000 ALTER TABLE `UserAccount` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Temporary view structure for view `vw_student_performance`
--

DROP TABLE IF EXISTS `vw_student_performance`;
/*!50001 DROP VIEW IF EXISTS `vw_student_performance`*/;
SET @saved_cs_client     = @@character_set_client;
/*!50503 SET character_set_client = utf8mb4 */;
/*!50001 CREATE VIEW `vw_student_performance` AS SELECT 
 1 AS `student_id`,
 1 AS `student_name`,
 1 AS `dept`,
 1 AS `course_id`,
 1 AS `course_name`,
 1 AS `marks`*/;
SET character_set_client = @saved_cs_client;

--
-- Final view structure for view `vw_student_performance`
--

/*!50001 DROP VIEW IF EXISTS `vw_student_performance`*/;
/*!50001 SET @saved_cs_client          = @@character_set_client */;
/*!50001 SET @saved_cs_results         = @@character_set_results */;
/*!50001 SET @saved_col_connection     = @@collation_connection */;
/*!50001 SET character_set_client      = utf8mb4 */;
/*!50001 SET character_set_results     = utf8mb4 */;
/*!50001 SET collation_connection      = utf8mb4_0900_ai_ci */;
/*!50001 CREATE ALGORITHM=UNDEFINED */
/*!50013 DEFINER=`elearning_user`@`localhost` SQL SECURITY DEFINER */
/*!50001 VIEW `vw_student_performance` AS select `s`.`student_id` AS `student_id`,`s`.`name` AS `student_name`,`s`.`dept` AS `dept`,`c`.`course_id` AS `course_id`,`c`.`title` AS `course_name`,`er`.`marks` AS `marks` from ((`student` `s` join `examresult` `er` on((`s`.`student_id` = `er`.`student_id`))) join `course` `c` on((`er`.`course_id` = `c`.`course_id`))) */;
/*!50001 SET character_set_client      = @saved_cs_client */;
/*!50001 SET character_set_results     = @saved_cs_results */;
/*!50001 SET collation_connection      = @saved_col_connection */;
SET @@SESSION.SQL_LOG_BIN = @MYSQLDUMP_TEMP_LOG_BIN;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-09 19:15:08
