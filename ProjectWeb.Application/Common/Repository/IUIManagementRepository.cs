using ProjectWeb.Domain.DTO.ReportAccess;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace ProjectWeb.Application.Common.Repository
{
    public interface IUIManagementRepository
    {
        Task<T> GetAllGallery<T>();
        Task<T> CreateReportAccessRequest<T>(CreateReportAccessRequestDto dto);
        Task<T> UpdateReportAccessStatus<T>(UpdateReportAccessStatusDto dto);
        Task<T> GetAllReportAccessRequests<T>(long pageSize, long pageNumber, string? search = null, string? accessStatus = null);
        Task<T> CheckReportAccess<T>(long? achievementDetailsId = null, long? galleryItemsId = null, long? requestId = null, string? email = null, string? phoneNumber = null);
        Task<T> DeleteReportAccessRequest<T>(long requestId);
    }
}
