using EVRentalHub.Api.DTOs;

namespace EVRentalHub.Api.Services;

public interface IDeliveryAuthService
{
    Task<DeliveryAuthResponse> RegisterAsync(DeliveryRegisterRequest request);
    Task<DeliveryAuthResponse> LoginAsync(DeliveryLoginRequest request);
}

public interface IDeliveryProfileService
{
    Task<DeliveryProfileDto> GetProfileAsync(string riderId);
    Task<DeliveryProfileDto> UpdateProfileAsync(string riderId, DeliveryProfileUpdateRequest request);
    Task<DeliveryAvailabilityResponse> UpdateAvailabilityAsync(string riderId, DeliveryAvailabilityRequest request);
    Task<DeliveryDashboardDto> GetDashboardAsync(string riderId);
}

public interface IDeliveryOperationsService
{
    Task<List<DeliveryTaskDto>> GetAssignedRequestsAsync(string riderId, string? status = null);
    Task<DeliveryTaskDto> GetTaskDetailsAsync(string riderId, string taskId);
    Task<DeliveryBookingDetailDto> GetBookingDetailsAsync(string riderId, string bookingId);
    Task<DeliveryTaskDto> AcceptRequestAsync(string riderId, string taskId, DeliveryDecisionRequest? request);
    Task<DeliveryTaskDto> RejectRequestAsync(string riderId, string taskId, DeliveryDecisionRequest? request);
    Task<DeliveryTaskDto> UpdateDeliveryStatusAsync(string riderId, string taskId, DeliveryStatusUpdateRequest request);
    Task<List<DeliveryTaskDto>> GetDeliveryHistoryAsync(string riderId);
}
