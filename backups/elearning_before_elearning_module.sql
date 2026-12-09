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
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Course`
--

LOCK TABLES `Course` WRITE;
/*!40000 ALTER TABLE `Course` DISABLE KEYS */;
INSERT INTO `Course` VALUES (1,'Python Programming','Dr. Sharma',8),(2,'Database Management Systems','Prof. Rao',10),(3,'Web Development','Dr. Kumar',12),(4,'Machine Learning','Prof. Mehta',10),(5,'Computer Networks','Dr. Singh',8);
/*!40000 ALTER TABLE `Course` ENABLE KEYS */;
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
INSERT INTO `Enrollment` VALUES (1,1,'2026-01-10','Completed'),(1,2,'2026-01-11','Completed'),(2,1,'2026-01-10','Completed'),(2,3,'2026-01-12','Completed'),(3,1,'2026-01-10','Completed'),(3,2,'2026-01-11','Completed'),(4,2,'2026-01-13','Completed'),(4,5,'2026-01-14','Completed'),(5,1,'2026-01-15','Completed'),(5,4,'2026-01-16','Completed'),(6,2,'2026-01-17','Completed'),(6,3,'2026-01-18','Completed'),(7,3,'2026-01-19','Completed'),(7,5,'2026-01-20','Completed'),(8,1,'2026-01-22','Completed'),(8,4,'2026-01-21','Completed'),(9,2,'2026-01-24','Completed'),(9,5,'2026-01-23','Completed'),(10,3,'2026-01-26','Completed'),(10,4,'2026-01-25','Completed');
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
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `Student`
--

LOCK TABLES `Student` WRITE;
/*!40000 ALTER TABLE `Student` DISABLE KEYS */;
INSERT INTO `Student` VALUES (1,'Aarav Sharma','aarav@gmail.com','CSE'),(2,'Priya Reddy','priya@gmail.com','ISE'),(3,'Rahul Kumar','rahul@gmail.com','CSE'),(4,'Sneha Patil','sneha@gmail.com','ECE'),(5,'Arjun Mehta','arjun@gmail.com','AI&DS'),(6,'Ananya Rao','ananya@gmail.com','CSE'),(7,'Vikram Singh','vikram@gmail.com','ISE'),(8,'Kavya Nair','kavya@gmail.com','AI&DS'),(9,'Rohan Das','rohan@gmail.com','ECE'),(10,'Meera Joshi','meera@gmail.com','AI&DS'),(11,'Rahul P','1si24ad022@gmail.com','ECE');
/*!40000 ALTER TABLE `Student` ENABLE KEYS */;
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
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-09  9:40:41
