-- EV Rental Hub — MySQL 8.0 Schema (compatible with MySQL Workbench 8.0 CE)
-- Note: EF Core automatically creates these tables and seeds initial data on API startup.
-- You can also execute this script in MySQL Workbench 8.0 CE to inspect or pre-create the schema.

CREATE DATABASE IF NOT EXISTS `ev_rental_hub`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `ev_rental_hub`;

CREATE TABLE IF NOT EXISTS `Admins` (
  `Id` VARCHAR(20) NOT NULL,
  `Name` VARCHAR(100) NOT NULL,
  `Phone` VARCHAR(20) NOT NULL,
  `Email` VARCHAR(150) NOT NULL,
  `Role` VARCHAR(60) NOT NULL,
  `PasswordHash` VARCHAR(255) NOT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `IX_Admins_Phone` (`Phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Hubs` (
  `Id` VARCHAR(20) NOT NULL,
  `Name` VARCHAR(120) NOT NULL,
  `Address` VARCHAR(250) NOT NULL,
  `Area` VARCHAR(80) NOT NULL,
  `Lat` DOUBLE NOT NULL,
  `Lng` DOUBLE NOT NULL,
  `ChargingPoints` INT NOT NULL,
  `TotalPoints` INT NOT NULL,
  `BatteryStock` INT NOT NULL,
  `SwapAvailable` INT NOT NULL,
  `Hours` VARCHAR(60) NOT NULL,
  `Contact` VARCHAR(30) NOT NULL,
  `Manager` VARCHAR(100) NOT NULL,
  `Status` VARCHAR(20) NOT NULL,
  PRIMARY KEY (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Bikes` (
  `Id` VARCHAR(20) NOT NULL,
  `Name` VARCHAR(100) NOT NULL,
  `Brand` VARCHAR(60) NOT NULL,
  `Model` VARCHAR(80) NOT NULL,
  `Category` VARCHAR(30) NOT NULL,
  `RegNo` VARCHAR(30) NOT NULL,
  `Battery` INT NOT NULL,
  `Range` INT NOT NULL,
  `Health` INT NOT NULL,
  `Hourly` DECIMAL(10,2) NOT NULL,
  `Daily` DECIMAL(10,2) NOT NULL,
  `Weekly` DECIMAL(10,2) NOT NULL,
  `Monthly` DECIMAL(10,2) NOT NULL,
  `Deposit` DECIMAL(10,2) NOT NULL,
  `Area` VARCHAR(80) NOT NULL,
  `HubId` VARCHAR(20) NOT NULL,
  `Status` VARCHAR(20) NOT NULL,
  `Odo` INT NOT NULL,
  `ChargingTime` VARCHAR(30) NOT NULL,
  `TopSpeed` INT NOT NULL,
  `Load` VARCHAR(40) NOT NULL,
  `Rating` DOUBLE NOT NULL,
  `Reviews` INT NOT NULL,
  `Image` VARCHAR(200) NOT NULL,
  `Color` VARCHAR(50) NOT NULL,
  `Year` INT NOT NULL,
  `Features` LONGTEXT NOT NULL,
  `Lat` DOUBLE NOT NULL,
  `Lng` DOUBLE NOT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `IX_Bikes_RegNo` (`RegNo`),
  KEY `IX_Bikes_Status` (`Status`),
  KEY `IX_Bikes_HubId` (`HubId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Customers` (
  `Id` VARCHAR(20) NOT NULL,
  `Name` VARCHAR(100) NOT NULL,
  `Phone` VARCHAR(20) NOT NULL,
  `Email` VARCHAR(150) NOT NULL,
  `Area` VARCHAR(80) NOT NULL,
  `Joined` VARCHAR(20) NOT NULL,
  `KycStatus` VARCHAR(20) NOT NULL,
  `Membership` VARCHAR(30) NOT NULL,
  `Trips` INT NOT NULL,
  `Spend` DECIMAL(12,2) NOT NULL,
  `Status` VARCHAR(20) NOT NULL,
  `BikeId` VARCHAR(20) NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `IX_Customers_Phone` (`Phone`),
  KEY `IX_Customers_KycStatus` (`KycStatus`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `CustomerDocuments` (
  `Id` INT NOT NULL AUTO_INCREMENT,
  `CustomerId` VARCHAR(20) NOT NULL,
  `Type` VARCHAR(60) NOT NULL,
  `Name` VARCHAR(120) NOT NULL,
  `Status` VARCHAR(20) NOT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_CustomerDocuments_CustomerId` (`CustomerId`),
  CONSTRAINT `FK_CustomerDocuments_Customers_CustomerId`
    FOREIGN KEY (`CustomerId`) REFERENCES `Customers` (`Id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Riders` (
  `Id` VARCHAR(20) NOT NULL,
  `Name` VARCHAR(100) NOT NULL,
  `Phone` VARCHAR(20) NOT NULL,
  `Zone` VARCHAR(80) NOT NULL,
  `Rating` DOUBLE NOT NULL,
  `Status` VARCHAR(20) NOT NULL,
  `TasksDone` INT NOT NULL,
  `EarningsToday` DECIMAL(10,2) NOT NULL,
  `DeliveriesToday` INT NOT NULL,
  `Vehicle` VARCHAR(100) NOT NULL,
  `Joined` VARCHAR(20) NOT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `IX_Riders_Phone` (`Phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Bookings` (
  `Id` VARCHAR(20) NOT NULL,
  `CustomerId` VARCHAR(20) NOT NULL,
  `CustomerName` VARCHAR(100) NOT NULL,
  `BikeId` VARCHAR(20) NOT NULL,
  `BikeName` VARCHAR(100) NOT NULL,
  `BikeImage` VARCHAR(200) NOT NULL,
  `Start` VARCHAR(20) NOT NULL,
  `End` VARCHAR(20) NOT NULL,
  `Plan` VARCHAR(20) NOT NULL,
  `Amount` DECIMAL(12,2) NOT NULL,
  `Deposit` DECIMAL(10,2) NOT NULL,
  `Status` VARCHAR(20) NOT NULL,
  `PaymentStatus` VARCHAR(20) NOT NULL,
  `Fulfilment` VARCHAR(30) NOT NULL,
  `Address` VARCHAR(250) NOT NULL,
  `HubId` VARCHAR(20) NOT NULL,
  `Otp` VARCHAR(10) NOT NULL,
  `CreatedAt` VARCHAR(20) NOT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_Bookings_Status` (`Status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Payments` (
  `Id` VARCHAR(20) NOT NULL,
  `Customer` VARCHAR(100) NOT NULL,
  `BookingId` VARCHAR(20) NOT NULL,
  `Amount` DECIMAL(12,2) NOT NULL,
  `Method` VARCHAR(30) NOT NULL,
  `Status` VARCHAR(20) NOT NULL,
  `Date` VARCHAR(20) NOT NULL,
  `Type` VARCHAR(20) NOT NULL,
  PRIMARY KEY (`Id`),
  KEY `IX_Payments_BookingId` (`BookingId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Tasks` (
  `Id` VARCHAR(20) NOT NULL,
  `Type` VARCHAR(20) NOT NULL,
  `Customer` VARCHAR(100) NOT NULL,
  `Phone` VARCHAR(20) NOT NULL,
  `Address` VARCHAR(250) NOT NULL,
  `BikeName` VARCHAR(100) NOT NULL,
  `RiderId` VARCHAR(20) NOT NULL,
  `Status` VARCHAR(20) NOT NULL,
  `Time` VARCHAR(60) NOT NULL,
  `Amount` DECIMAL(10,2) NOT NULL,
  `Otp` VARCHAR(10) NOT NULL,
  `Notes` VARCHAR(300) NULL,
  PRIMARY KEY (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Repairs` (
  `Id` VARCHAR(20) NOT NULL,
  `BikeId` VARCHAR(20) NOT NULL,
  `BikeName` VARCHAR(100) NOT NULL,
  `Issue` VARCHAR(300) NOT NULL,
  `Severity` VARCHAR(20) NOT NULL,
  `Assigned` VARCHAR(100) NOT NULL,
  `Status` VARCHAR(30) NOT NULL,
  `Cost` DECIMAL(10,2) NOT NULL,
  `Date` VARCHAR(20) NOT NULL,
  PRIMARY KEY (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Complaints` (
  `Id` VARCHAR(20) NOT NULL,
  `Customer` VARCHAR(100) NOT NULL,
  `Subject` VARCHAR(150) NOT NULL,
  `Category` VARCHAR(60) NOT NULL,
  `Priority` VARCHAR(20) NOT NULL,
  `Status` VARCHAR(20) NOT NULL,
  `Date` VARCHAR(20) NOT NULL,
  `Description` VARCHAR(1000) NOT NULL,
  `BikeName` VARCHAR(100) NULL,
  PRIMARY KEY (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Inspections` (
  `Id` VARCHAR(20) NOT NULL,
  `BikeId` VARCHAR(20) NOT NULL,
  `BikeName` VARCHAR(100) NOT NULL,
  `Inspector` VARCHAR(100) NOT NULL,
  `Date` VARCHAR(20) NOT NULL,
  `Score` INT NOT NULL,
  `Notes` VARCHAR(500) NOT NULL,
  `Status` VARCHAR(30) NOT NULL,
  PRIMARY KEY (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Parts` (
  `Id` VARCHAR(20) NOT NULL,
  `Name` VARCHAR(120) NOT NULL,
  `Category` VARCHAR(60) NOT NULL,
  `Sku` VARCHAR(40) NOT NULL,
  `Stock` INT NOT NULL,
  `Reorder` INT NOT NULL,
  `Price` DECIMAL(10,2) NOT NULL,
  `Supplier` VARCHAR(120) NOT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `IX_Parts_Sku` (`Sku`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Requests` (
  `Id` VARCHAR(20) NOT NULL,
  `Customer` VARCHAR(100) NOT NULL,
  `Type` VARCHAR(80) NOT NULL,
  `Detail` VARCHAR(500) NOT NULL,
  `Status` VARCHAR(20) NOT NULL,
  `Date` VARCHAR(20) NOT NULL,
  PRIMARY KEY (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Notifications` (
  `Id` VARCHAR(30) NOT NULL,
  `Title` VARCHAR(150) NOT NULL,
  `Body` VARCHAR(500) NOT NULL,
  `Type` VARCHAR(20) NOT NULL,
  `Time` VARCHAR(40) NOT NULL,
  `Read` TINYINT(1) NOT NULL,
  `Audience` VARCHAR(20) NOT NULL,
  `CreatedUtc` DATETIME(6) NOT NULL,
  PRIMARY KEY (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Attendance` (
  `Id` VARCHAR(20) NOT NULL,
  `Rider` VARCHAR(100) NOT NULL,
  `Date` VARCHAR(20) NOT NULL,
  `CheckIn` VARCHAR(20) NOT NULL,
  `CheckOut` VARCHAR(20) NOT NULL,
  `Status` VARCHAR(20) NOT NULL,
  `Hours` DOUBLE NOT NULL,
  PRIMARY KEY (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Reports` (
  `Id` VARCHAR(20) NOT NULL,
  `Rider` VARCHAR(100) NOT NULL,
  `Date` VARCHAR(20) NOT NULL,
  `Deliveries` INT NOT NULL,
  `Pickups` INT NOT NULL,
  `Distance` INT NOT NULL,
  `Earnings` DECIMAL(10,2) NOT NULL,
  `Rating` DOUBLE NOT NULL,
  PRIMARY KEY (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Offers` (
  `Id` VARCHAR(20) NOT NULL,
  `Title` VARCHAR(120) NOT NULL,
  `Code` VARCHAR(40) NOT NULL,
  `Detail` VARCHAR(300) NOT NULL,
  `Discount` VARCHAR(40) NOT NULL,
  `Active` TINYINT(1) NOT NULL,
  `Color` VARCHAR(20) NOT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `IX_Offers_Code` (`Code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `MembershipPlans` (
  `Id` VARCHAR(20) NOT NULL,
  `Name` VARCHAR(60) NOT NULL,
  `Price` DECIMAL(10,2) NOT NULL,
  `Period` VARCHAR(20) NOT NULL,
  `Discount` VARCHAR(100) NOT NULL,
  `Perks` LONGTEXT NOT NULL,
  `Popular` TINYINT(1) NOT NULL,
  PRIMARY KEY (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Settings` (
  `Id` INT NOT NULL,
  `Company` VARCHAR(120) NOT NULL,
  `City` VARCHAR(120) NOT NULL,
  `SupportPhone` VARCHAR(30) NOT NULL,
  `SupportEmail` VARCHAR(120) NOT NULL,
  `DeliveryFee` DECIMAL(10,2) NOT NULL,
  `SecurityDeposit` DECIMAL(10,2) NOT NULL,
  `LateFee` DECIMAL(10,2) NOT NULL,
  `AutoApproveKyc` TINYINT(1) NOT NULL,
  `MaintenanceMode` TINYINT(1) NOT NULL,
  PRIMARY KEY (`Id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
