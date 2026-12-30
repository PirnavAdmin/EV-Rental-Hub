using System.Net;
using System.Text.Json;

namespace EVRentalHub.Api.Middleware;

public class ConflictException(string message) : Exception(message);

public class ForbiddenAccessException(string message) : Exception(message);

public class UnprocessableEntityException(string message) : Exception(message);

public class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;

    public GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            _logger.LogError( "Unhandled exception on {Method} {Path}", context.Request.Method, context.Request.Path);
            await HandleExceptionAsync(context, ex);
        }
    }

    private static Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        var (statusCode, title) = exception switch
        {
            Microsoft.EntityFrameworkCore.DbUpdateConcurrencyException => (HttpStatusCode.Conflict, "Refresh and retry."),
            KeyNotFoundException => (HttpStatusCode.NotFound, "Resource not found"),
            UnauthorizedAccessException => (HttpStatusCode.Unauthorized, "Unauthorized"),
            ForbiddenAccessException => (HttpStatusCode.Forbidden, "Forbidden"),
            ConflictException => (HttpStatusCode.Conflict, "Conflict"),
            UnprocessableEntityException => (HttpStatusCode.UnprocessableEntity, "Unprocessable entity"),
            ArgumentException or InvalidOperationException => (HttpStatusCode.BadRequest, "Validation or operation error"),
            _ => (HttpStatusCode.InternalServerError, "An unexpected server error occurred")
        };

        var hideInternal = statusCode == HttpStatusCode.InternalServerError ||
            exception is Microsoft.EntityFrameworkCore.DbUpdateConcurrencyException;

        var payload = new
        {
            success = false,
            statusCode = (int)statusCode,
            title,
            message = hideInternal ? title : exception.Message,
            error = hideInternal ? title : exception.Message,
            traceId = context.TraceIdentifier
        };

        context.Response.ContentType = "application/json";
        context.Response.StatusCode = (int)statusCode;
        return context.Response.WriteAsync(JsonSerializer.Serialize(payload));
    }
}
