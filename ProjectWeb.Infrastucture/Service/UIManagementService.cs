using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using ProjectWeb.Application.Common.Repository;
using ProjectWeb.Application.Common.Repository.Master;
using ProjectWeb.Domain.DTO.ReportAccess;
using ProjectWeb.Domain.Utility;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace ProjectWeb.Infrastucture.Service
{
    public class UIManagementService:IUIManagementRepository
    {
        private readonly IHttpClientFactory _clientFactory;
        private readonly string projectUrl;
        private readonly IBaseService _baseService;
        private readonly ILogger<UIManagementService> _logger;

        public UIManagementService(
            IHttpClientFactory clientFactory,
            IConfiguration configuration,
            IBaseService baseService,
            IHttpContextAccessor httpContextAccessor,
            ILogger<UIManagementService> logger)
        {
            _baseService = baseService;
            _clientFactory = clientFactory;
            _logger = logger;
            var envName = configuration["ASPNETCORE_ENVIRONMENT"] ?? "Production";
            var isProduction = !envName.Equals("Development", StringComparison.OrdinalIgnoreCase);

            projectUrl = isProduction
                        ? configuration.GetValue<string>("LiveServerServiceUrls:ProjectAPI")!
                        : configuration.GetValue<string>("ServiceUrls:ProjectAPI")!;

            _logger.LogInformation("[UIManagement] Resolved API URL: {Url} (Env: {Env})",
                projectUrl, envName);
        }

        public async Task<T> GetAllGallery<T>()
        {
            return await _baseService.SendAsync<T>(new APIRequest
            {
                ApiType = StaticDetails.ApiType.GET,
                Url = projectUrl.TrimEnd('/') + "/api/uimanagement/Get-gallery-page-details",
            }, withBearer: false);
        }

        public async Task<T> CreateReportAccessRequest<T>(CreateReportAccessRequestDto dto)
        {
            return await _baseService.SendAsync<T>(new APIRequest
            {
                ApiType = StaticDetails.ApiType.POST,
                Data = dto,
                Url = projectUrl.TrimEnd('/') + "/api/Home/Create-report-access-request"
            }, withBearer: false);
        }

        public async Task<T> UpdateReportAccessStatus<T>(UpdateReportAccessStatusDto dto)
        {
            return await _baseService.SendAsync<T>(new APIRequest
            {
                ApiType = StaticDetails.ApiType.POST,
                Data = dto,
                Url = projectUrl.TrimEnd('/') + "/api/Home/Update-report-access-status"
            }, withBearer: true);
        }

        public async Task<T> GetAllReportAccessRequests<T>(long pageSize, long pageNumber, string? search = null, string? accessStatus = null)
        {
            var queryList = new List<string>();
            if (!string.IsNullOrWhiteSpace(search))
                queryList.Add("Search=" + Uri.EscapeDataString(search));
            if (!string.IsNullOrWhiteSpace(accessStatus))
                queryList.Add("AccessStatus=" + Uri.EscapeDataString(accessStatus));

            string qs = queryList.Count > 0 ? "?" + string.Join("&", queryList) : "";

            return await _baseService.SendAsync<T>(new APIRequest
            {
                ApiType = StaticDetails.ApiType.GET,
                Url = $"{projectUrl.TrimEnd('/')}/api/Home/Get-all-report-access-requests/{pageSize}/{pageNumber}{qs}"
            }, withBearer: true);
        }

        public async Task<T> CheckReportAccess<T>(long? achievementDetailsId = null, long? galleryItemsId = null, long? requestId = null, string? email = null, string? phoneNumber = null)
        {
            var queryList = new List<string>();
            if (achievementDetailsId.HasValue && achievementDetailsId.Value > 0)
                queryList.Add("AchievementDetailsId=" + achievementDetailsId.Value);
            if (galleryItemsId.HasValue && galleryItemsId.Value > 0)
                queryList.Add("GalleryItemsId=" + galleryItemsId.Value);
            if (requestId.HasValue && requestId.Value > 0)
                queryList.Add("RequestId=" + requestId.Value);
            if (!string.IsNullOrWhiteSpace(email))
                queryList.Add("Email=" + Uri.EscapeDataString(email));
            if (!string.IsNullOrWhiteSpace(phoneNumber))
                queryList.Add("PhoneNumber=" + Uri.EscapeDataString(phoneNumber));

            string qs = queryList.Count > 0 ? "?" + string.Join("&", queryList) : "";

            return await _baseService.SendAsync<T>(new APIRequest
            {
                ApiType = StaticDetails.ApiType.GET,
                Url = $"{projectUrl.TrimEnd('/')}/api/Home/Check-report-access{qs}"
            }, withBearer: false);
        }

        public async Task<T> DeleteReportAccessRequest<T>(long requestId)
        {
            return await _baseService.SendAsync<T>(new APIRequest
            {
                ApiType = StaticDetails.ApiType.POST,
                Url = $"{projectUrl.TrimEnd('/')}/api/Home/Delete-report-access-request/{requestId}"
            }, withBearer: true);
        }
    }
}
