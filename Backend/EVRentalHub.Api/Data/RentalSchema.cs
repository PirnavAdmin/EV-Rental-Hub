using Microsoft.EntityFrameworkCore;
namespace EVRentalHub.Api.Data;
public static class RentalSchema
{
    public static async Task EnsureAsync(AppDbContext db)
    {
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS RentalCases (
              `Id` varchar(20) NOT NULL PRIMARY KEY,
              `CustomerId` varchar(20) NOT NULL,
              `BikeId` varchar(20) NOT NULL,
              `State` varchar(30) NOT NULL,
              `Payload` longtext NOT NULL,
              `Revision` int NOT NULL,
              `Created` datetime(6) NOT NULL,
              `Updated` datetime(6) NOT NULL,
              `Submitted` datetime(6) ,
              `Start` datetime(6) ,
              `End` datetime(6) ,
              `DriverId` varchar(20) ,
              `OrderId` varchar(64) ,
              `PaymentId` varchar(64) ,
              `Paise` bigint NOT NULL,
              FOREIGN KEY(CustomerId) REFERENCES Customers(Id), FOREIGN KEY(BikeId) REFERENCES Bikes(Id), UNIQUE(OrderId), UNIQUE(PaymentId), INDEX slot(BikeId,State,Start,End), INDEX reviewQueue(State,Updated)
            ) ENGINE=InnoDB
            """);
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE IF NOT EXISTS ContactProofs (
              `Id` varchar(32) NOT NULL PRIMARY KEY,
              `CustomerId` varchar(20) NOT NULL,
              `Destination` longtext NOT NULL,
              `Challenge` longtext NOT NULL,
              `Sent` datetime(6) NOT NULL,
              `Verified` datetime(6) ,
              `Attempts` int NOT NULL,
              `Revision` int NOT NULL,
              FOREIGN KEY(CustomerId) REFERENCES Customers(Id), INDEX expiry(Sent)
            ) ENGINE=InnoDB
            """);
    }
}
