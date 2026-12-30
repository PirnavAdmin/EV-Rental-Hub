using System.Text;
using System.Text.Json;
using EVRentalHub.Api.Data;
using EVRentalHub.Api.Middleware;
using EVRentalHub.Api.Repositories;
using EVRentalHub.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    });

var mySqlConn = builder.Configuration.GetConnectionString("MySql")
    ?? throw new InvalidOperationException("ConnectionStrings:MySql is missing.");
var serverVersion = new MySqlServerVersion(new Version(8, 0, 46));
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseMySql(mySqlConn, serverVersion));

builder.Services.AddScoped<JwtService>();
builder.Services.AddScoped<RentalWorkflow>();
builder.Services.AddDataProtection();
builder.Services.AddHostedService<RentalCleanup>();
builder.Services.AddSingleton<IRentalProviders,DisabledRentalProviders>();

// Customer Module Repositories & Services
builder.Services.AddScoped<ICustomerAccountRepository, CustomerAccountRepository>();
builder.Services.AddScoped<ICustomerBikeRepository, CustomerBikeRepository>();
builder.Services.AddScoped<ICustomerDriverRepository, CustomerDriverRepository>();
builder.Services.AddScoped<ICustomerBookingRepository, CustomerBookingRepository>();
builder.Services.AddScoped<ICustomerPaymentRepository, CustomerPaymentRepository>();

builder.Services.AddScoped<ICustomerAuthService, CustomerAuthService>();
builder.Services.AddScoped<ICustomerProfileService, CustomerProfileService>();
builder.Services.AddScoped<ICustomerBikeService, CustomerBikeService>();
builder.Services.AddScoped<ICustomerDriverService, CustomerDriverService>();
builder.Services.AddScoped<ICustomerBookingService, CustomerBookingService>();
builder.Services.AddScoped<ICustomerPaymentService, CustomerPaymentService>();
builder.Services.AddScoped<ICustomerDashboardService, CustomerDashboardService>();

builder.Services.AddScoped<IDeliveryRiderRepository, DeliveryRiderRepository>();
builder.Services.AddScoped<IDeliveryTaskRepository, DeliveryTaskRepository>();
builder.Services.AddScoped<IDeliveryAuthService, DeliveryAuthService>();
builder.Services.AddScoped<IDeliveryProfileService, DeliveryProfileService>();
builder.Services.AddScoped<IDeliveryOperationsService, DeliveryOperationsService>();

var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey) || Encoding.UTF8.GetByteCount(jwtKey)<32 || jwtKey.Contains("ChangeInProduction"))
    throw new InvalidOperationException("Set a private Jwt__Key of at least 32 random bytes.");
var jwtIssuer = builder.Configuration["Jwt:Issuer"] ?? "EVRentalHub.Api";
var jwtAudience = builder.Configuration["Jwt:Audience"] ?? "EVRentalHub.Frontend";

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = jwtIssuer,
            ValidAudience = jwtAudience,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
        };
    });

builder.Services.AddAuthorization();

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? new[] { "http://localhost:5173", "http://127.0.0.1:5173" };

builder.Services.AddCors(options =>
{
    options.AddPolicy("FrontendCors", policy =>
        policy.SetIsOriginAllowed(origin =>
            allowedOrigins.Contains(origin, StringComparer.OrdinalIgnoreCase) ||
            origin.StartsWith("http://localhost:", StringComparison.OrdinalIgnoreCase) ||
            origin.StartsWith("https://localhost:", StringComparison.OrdinalIgnoreCase) ||
            origin.StartsWith("http://127.0.0.1:", StringComparison.OrdinalIgnoreCase) ||
            origin.EndsWith(".ngrok-free.dev", StringComparison.OrdinalIgnoreCase) ||
            origin.EndsWith(".ngrok-free.app", StringComparison.OrdinalIgnoreCase))
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials());
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(c =>
{
    c.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "EV Rental Hub Admin API",
        Version = "v1",
        Description = "Backend REST API and database layer for EV Rental Hub Admin operations."
    });

    c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter JWT token returned by POST /api/auth/login"
    });

    c.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
    try
    {
        await db.Database.EnsureCreatedAsync();
        await CustomerSchemaInitializer.EnsureCustomerSchemaAsync(db);
        await RentalSchema.EnsureAsync(db);
        await BikeServiceSchema.EnsureAsync(db);
        await DeliverySchemaInitializer.EnsureDeliverySchemaAsync(db);
        if (app.Environment.IsDevelopment() && builder.Configuration.GetValue<bool>("SeedDemoData")) await DbInitializer.SeedAsync(db);
        logger.LogInformation("MySQL database initialized.");
    }
    catch (Exception ex)
    {
        logger.LogError(ex, "Failed to initialize/seed MySQL database. Check ConnectionStrings:MySql and that MySQL80 is running.");
    }
}

if (!app.Environment.IsDevelopment()) app.UseHttpsRedirection();
app.UseCors("FrontendCors");
app.UseMiddleware<GlobalExceptionMiddleware>();

app.UseSwagger();
app.UseSwaggerUI(c =>
{
    c.SwaggerEndpoint("/swagger/v1/swagger.json", "EV Rental Hub API v1");
});

app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/api/health", async (AppDbContext db) =>
{
    var canConnect = await db.Database.CanConnectAsync();
    return Results.Ok(new
    {
        status = canConnect ? "healthy" : "degraded",
        database = "MySQL 8.0",
        connected = canConnect,
        utc = DateTime.UtcNow
    });
}).AllowAnonymous();

app.MapControllers();

app.Run();
