# EV Rental Hub — Backend API & Database

ASP.NET Core 8 Web API + Entity Framework Core 8 powering the **Admin Module** (`Fleet`, `Hubs`, `Battery`, `Inspections`, `Repairs`, `Spare Parts`, `Customers`, `KYC`, `Delivery Team`, `Attendance`, `Work Reports`, `Bookings`, `Payments`, `Memberships`, `Offers`, `Complaints`, `Support Requests`, `Notifications`, `Settings`, `Dashboard Analytics`).

## Database Configuration (MySQL 8.0 / MySQL Workbench 8.0 CE)

The API uses **MySQL 8.0** (`Pomelo.EntityFrameworkCore.MySql`) via `appsettings.json`:

```json
{
  "ConnectionStrings": {
    "MySql": "Server=localhost;Port=3306;Database=ev_rental_hub;User=root;Password=YOUR_MYSQL_PASSWORD;"
  }
}
```

1. Update `Password=YOUR_MYSQL_PASSWORD;` in `appsettings.json` with your MySQL Workbench `root` password (or a dedicated MySQL user).
2. *(Optional)* Open `Backend/Database/ev_rental_hub_mysql.sql` in **MySQL Workbench 8.0 CE** if you want to pre-create or inspect the schema.
3. On startup, `Program.cs` automatically creates `ev_rental_hub` and all 20 tables (`EnsureCreatedAsync`) and runs `DbInitializer.SeedAsync()` to seed initial data if empty.

## Run Locally

```powershell
cd Backend\EVRentalHub.Api
dotnet run
```

- API base URL: `http://localhost:5000`
- Swagger UI: `http://localhost:5000/swagger`
- Health check: `GET http://localhost:5000/api/health`

## Default Admin Credentials

- **Super admin:** phone `9876543211`, password `ramana1234`
- **Operations admin:** phone `9123456789`, password `sushritha1234`
