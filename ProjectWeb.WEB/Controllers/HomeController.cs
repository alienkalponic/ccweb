using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using ProjectWeb.Application.Common.Repository.Master;
using ProjectWeb.Domain.DTO.AboutPage;
using ProjectWeb.Domain.DTO.AchievementDetails;
using ProjectWeb.Domain.DTO.ActivityDetails;
using ProjectWeb.Domain.DTO.Banner;
using ProjectWeb.Domain.DTO.ClubActivity;
using ProjectWeb.Domain.DTO.ClubDescription;
using ProjectWeb.Domain.DTO.CourseManagement;
using ProjectWeb.Domain.DTO.Gallery;
using ProjectWeb.Domain.DTO.ReportAccess;
using ProjectWeb.Domain.DTO.SettingsManagement;
using ProjectWeb.Domain.Model;
using ProjectWeb.Domain.Utility;
using ProjectWeb.WEB.Models;
using System.Diagnostics;
using System.Security.Claims;
using System.Text.RegularExpressions;

namespace ProjectWeb.WEB.Controllers
{
    public class HomeController : Controller
    {
        private readonly ILogger<HomeController> _logger;
        private readonly IUnitOfWork _unitOfWork;
        private readonly IConfiguration _configuration;

        public HomeController(ILogger<HomeController> logger, IUnitOfWork unitOfWork, IConfiguration configuration)
        {
            _unitOfWork = unitOfWork;
            _logger = logger;
            _configuration = configuration;
        }

        public async Task<IActionResult> Index()
        {
            MultipleModel mmm = new MultipleModel();
            APIResponse response =await _unitOfWork
                .ContentManagement
                .BannerGetAll<APIResponse>("10", "1", "");

            mmm.BannerDtos = JsonConvert.DeserializeObject<List<BannerDto>>(Convert.ToString(response.Response)!);

            
            APIResponse ClubDescriptionresponse = await _unitOfWork
                .ContentManagement
                .DescriptionGetAll<APIResponse>("10", "1", "");

            mmm.ClubDescriptionDtos = JsonConvert.DeserializeObject<List<GetClubDescriptionDto>>(Convert.ToString(ClubDescriptionresponse.Response)!);

            APIResponse ClubActivityResponse = await _unitOfWork.ContentManagement.ActivityGetAll<APIResponse>("100", "1", "");

            mmm.ClubActivityDtos = JsonConvert.DeserializeObject<List<GetClubActivityDto>>(Convert.ToString(ClubActivityResponse.Response)!);

            APIResponse AchievementDetailsGallery = await _unitOfWork
                .ContentManagement
                .GalleryGetAll<APIResponse>("100", "1", "");
            mmm.galleryDtos = JsonConvert.DeserializeObject<List<GalleryDto>>(Convert.ToString(AchievementDetailsGallery.Response)!);

            return View(mmm);
        }

        public async Task<IActionResult> About()
        {
            MultipleModel mmm = new MultipleModel();
            APIResponse response = await _unitOfWork
                .ContentManagement
                .AboutPageGetAll<APIResponse>("100", "1", "");

            var stringResponse = Convert.ToString(response?.Response);
            List<AboutPageDto> list = new List<AboutPageDto>();
            if (!string.IsNullOrEmpty(stringResponse))
            {
                list = JsonConvert.DeserializeObject<List<AboutPageDto>>(stringResponse) ?? new List<AboutPageDto>();
            }

            var activePage = list.FirstOrDefault(x => x.IsActive);
            if (activePage != null)
            {
                APIResponse data = await _unitOfWork
                    .ContentManagement
                    .AboutPageGet<APIResponse>(activePage.AboutPageId);

                if (data != null && data.Response != null)
                {
                    var detailsJson = Convert.ToString(data.Response);
                    if (!string.IsNullOrEmpty(detailsJson))
                    {
                        AboutPageDetails aboutPageDetails = JsonConvert.DeserializeObject<AboutPageDetails>(detailsJson) ?? new AboutPageDetails();
                        mmm.aboutPageDetails = aboutPageDetails;
                    }
                }
            }

            return View(mmm);
        }

        public IActionResult ContactUs()
        {
            return View();
        }

        public async Task<IActionResult> Gallery(int id)
        {
            MultipleModel mmm = new MultipleModel();
            APIResponse apiResponse = await _unitOfWork
                .ContentManagement
                .AchievementDetailsGalleryItemsId<APIResponse>(id);

            var responseString = Convert.ToString(apiResponse.Response) ?? string.Empty;
            AchievementDetailsGalleryDtos? parent = null;

            try
            {
                // If API returns an array, take first item; if it returns an object, deserialize directly.
                var trimmed = responseString.TrimStart();
                if (trimmed.StartsWith("["))
                {
                    var list = JsonConvert.DeserializeObject<List<AchievementDetailsGalleryDtos>>(responseString);
                    parent = list?.Count > 0 ? list[0] : null;
                }
                else
                {
                    parent = JsonConvert.DeserializeObject<AchievementDetailsGalleryDtos>(responseString);
                }
            }
            catch (JsonException ex)
            {
                _logger.LogError(ex, "Failed to deserialize parent AchievementDetailsGalleryDtos for id {Id}", id);
            }

            // Parse inner JSON (string) to strongly-typed child list
            if (parent != null && !string.IsNullOrWhiteSpace(parent.AchievementDetailsGalleryDetails))
            {
                try
                {
                    parent.AchievementDetailsGalleryDetailsList =
                        JsonConvert.DeserializeObject<List<AchievementDetailsGalleryDetailDto>>(parent.AchievementDetailsGalleryDetails);
                }
                catch (JsonException ex)
                {
                    _logger.LogError(ex, "Failed to parse AchievementDetailsGalleryDetails for GalleryItemsId {GalleryItemsId}", parent.GalleryItemsId);
                    parent.AchievementDetailsGalleryDetailsList = new List<AchievementDetailsGalleryDetailDto>();
                }
            }
            else if (parent != null)
            {
                parent.AchievementDetailsGalleryDetailsList = new List<AchievementDetailsGalleryDetailDto>();
            }

            if (parent != null)
            {
                try
                {
                    APIResponse allRes = await _unitOfWork.UIManagement.GetAllGallery<APIResponse>();
                    if (allRes?.Response != null)
                    {
                        var rawJson = Convert.ToString(allRes.Response);
                        if (!string.IsNullOrWhiteSpace(rawJson))
                        {
                            var list = JsonConvert.DeserializeObject<List<GalleryListDto>>(rawJson);
                            var matched = list?.FirstOrDefault(x => x.GalleryItemsId == id || x.AchievementDetailsId == parent.AchievementDetailsId);
                            if (matched != null)
                            {
                                ViewBag.CategoryName = matched.CategoryName;
                                ViewBag.ExpeditionYear = matched.ExpeditionYear;
                            }
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Could not fetch category name from GetAllGallery in HomeController for id {Id}", id);
                }
            }

            // Determine whether the current visitor is an logged-in Admin
            var roleName = User.Claims.FirstOrDefault(c => c.Type == ClaimTypes.Role)?.Value ?? "";
            bool isAdminUser = User.Identity?.IsAuthenticated == true &&
                               (roleName == "Developer" || roleName == "Administrator" || roleName == "2");
            ViewBag.IsAdminUser = isAdminUser;
            ViewBag.GalleryItemId = id;

            mmm.AchievementDetailsGalleryDtos = parent;
            return View(mmm);
        }

        [HttpPost]
        public async Task<IActionResult> SubmitReportAccessRequest([FromBody] CreateReportAccessRequestDto dto)
        {
            try
            {
                if (dto == null || string.IsNullOrWhiteSpace(dto.FullName) || string.IsNullOrWhiteSpace(dto.Email) || string.IsNullOrWhiteSpace(dto.PhoneNumber) || string.IsNullOrWhiteSpace(dto.Purpose))
                {
                    return Json(new { success = false, message = "Please fill in Name, Phone Number, Email ID, and Purpose." });
                }

                APIResponse response = await _unitOfWork.UIManagement.CreateReportAccessRequest<APIResponse>(dto);
                if (response != null && response.Success)
                {
                    string raw = Convert.ToString(response.Response) ?? "";
                    string accessStatus = "PENDING";
                    long requestId = 0;
                    string msg = "Your request has been submitted and is pending Admin approval.";

                    try
                    {
                        if (raw.TrimStart().StartsWith("{"))
                        {
                            JObject j = JObject.Parse(raw);
                            accessStatus = j["AccessStatus"]?.ToString() ?? "PENDING";
                            requestId = j["RequestId"] != null ? Convert.ToInt64(j["RequestId"]) : 0;
                            msg = j["Response"]?.ToString() ?? msg;
                        }
                        else if (!string.IsNullOrWhiteSpace(raw))
                        {
                            msg = raw;
                        }
                    }
                    catch { }

                    return Json(new
                    {
                        success = true,
                        accessStatus = accessStatus,
                        isApproved = accessStatus.Equals("APPROVED", StringComparison.OrdinalIgnoreCase),
                        requestId = requestId,
                        message = msg
                    });
                }

                return Json(new
                {
                    success = false,
                    message = response?.Response?.ToString() ?? "Failed to submit report access request."
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error submitting report access request");
                return Json(new { success = false, message = ex.Message });
            }
        }

        [HttpGet]
        public async Task<IActionResult> CheckReportAccessStatus(long? achievementDetailsId, long? galleryItemsId, long? requestId, string? email, string? phoneNumber)
        {
            try
            {
                var roleName = User.Claims.FirstOrDefault(c => c.Type == ClaimTypes.Role)?.Value ?? "";
                bool isAdminUser = User.Identity?.IsAuthenticated == true &&
                                   (roleName == "Developer" || roleName == "Administrator" || roleName == "2");
                if (isAdminUser)
                {
                    return Json(new { success = true, isApproved = true, accessStatus = "APPROVED", isAdmin = true });
                }

                APIResponse response = await _unitOfWork.UIManagement.CheckReportAccess<APIResponse>(achievementDetailsId, galleryItemsId, requestId, email, phoneNumber);
                if (response != null && response.Success && response.Response != null)
                {
                    var raw = Convert.ToString(response.Response) ?? "";
                    if (!string.IsNullOrWhiteSpace(raw))
                    {
                        var trimmed = raw.Trim();
                        // Unwrap if API serialized an already-stringified JSON object ("\"{...}\"")
                        while (trimmed.StartsWith("\"") && trimmed.EndsWith("\""))
                        {
                            var unwrapped = JsonConvert.DeserializeObject<string>(trimmed);
                            if (string.IsNullOrWhiteSpace(unwrapped)) break;
                            trimmed = unwrapped.Trim();
                        }

                        var dto = trimmed.StartsWith("[")
                            ? JsonConvert.DeserializeObject<List<ReportAccessRequestDto>>(trimmed)?.FirstOrDefault()
                            : JsonConvert.DeserializeObject<ReportAccessRequestDto>(trimmed);

                        if (dto != null)
                        {
                            // Strictly verify that the approved record matches THIS specific report
                            bool matchesReport = (achievementDetailsId.HasValue && achievementDetailsId.Value > 0 && dto.AchievementDetailsId == achievementDetailsId.Value) ||
                                                 (galleryItemsId.HasValue && galleryItemsId.Value > 0 && dto.GalleryItemsId == galleryItemsId.Value);

                            bool isApproved = matchesReport && (dto.IsApproved || string.Equals(dto.AccessStatus, "APPROVED", StringComparison.OrdinalIgnoreCase));
                            return Json(new
                            {
                                success = true,
                                isApproved = isApproved,
                                accessStatus = dto.AccessStatus ?? (isApproved ? "APPROVED" : "PENDING"),
                                requestId = dto.RequestId,
                                achievementDetailsId = dto.AchievementDetailsId,
                                galleryItemsId = dto.GalleryItemsId
                            });
                        }
                    }
                }

                return Json(new { success = false, isApproved = false, accessStatus = "NONE" });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error checking report access status");
                return Json(new { success = false, isApproved = false, accessStatus = "ERROR" });
            }
        }

        public async Task<IActionResult> ActivityInfoDetails(int id)
        {
            MultipleModel mmm = new MultipleModel();
            APIResponse ActivityDetailsResponse = await _unitOfWork.ContentManagement.ActivityDetailsGetByActivityId<APIResponse>(id);

            if (ActivityDetailsResponse.Success == true)
            {
                mmm.ActivityDetailsDto = JsonConvert.DeserializeObject<List<ActivityDetailsDto>>(Convert.ToString(ActivityDetailsResponse.Response)!)!.FirstOrDefault();
            }
            else
            {
                mmm.ActivityDetailsDto = null;
            }


            return View(mmm);
        }

        [HttpPost]
        public async Task<IActionResult> CreateActivityInterest([FromBody] CreateActivityInterestRegistrationDto dto)
        {
            try
            {
                APIResponse response = await _unitOfWork
                    .ContentManagement
                    .CreateActivityInterest<APIResponse>(dto);

                return Json(response);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error creating activity interest");
                return Json(new APIResponse
                {
                    Success = false,
                    ErrorMassage = new List<string> { ex.Message }
                });
            }
        }

        [ResponseCache(Duration = 0, Location = ResponseCacheLocation.None, NoStore = true)]
        public IActionResult Error()
        {
            return View(new ErrorViewModel { RequestId = Activity.Current?.Id ?? HttpContext.TraceIdentifier });
        }

        public async Task<IActionResult> OnlineRegistrationForm(int? id)
        {
            long targetId = id.HasValue && id.Value > 0 ? (long)id.Value : 12;
            try
            {
                if (targetId == 12 && (!id.HasValue || id.Value <= 0))
                {
                    APIResponse allResponse = await _unitOfWork.ContentManagement.ActivityDetailsGetAll<APIResponse>("20", "1", "");
                    if (allResponse != null && allResponse.Success == true && allResponse.Response != null)
                    {
                        var list = JsonConvert.DeserializeObject<List<ActivityDetailsDto>>(Convert.ToString(allResponse.Response)!);
                        var activeForm = list?.FirstOrDefault(x => x.FormAdd == true);
                        if (activeForm != null && activeForm.ActivityId > 0)
                        {
                            targetId = activeForm.ActivityId;
                        }
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error fetching activity details for OnlineRegistrationForm");
            }

            return Redirect($"/Home/ActivityInfoDetails/{targetId}#registration-form");
        }

        // =========================================================================
        // PUBLIC ONLINE COURSE REGISTRATION & PAYMENT ENROLLMENT ENDPOINTS
        // =========================================================================

        [HttpGet]
        public async Task<IActionResult> GetPublicCourseRegistrationMeta()
        {
            var batches = new List<CourseBatchDto>();
            var receivers = new List<CourseAccountantDto>();

            try
            {
                APIResponse batchRes = await _unitOfWork.CourseManagement.GetAllCourseBatch<APIResponse>(null, null, true, 1, 500, "");
                if (batchRes != null && batchRes.Response != null)
                {
                    var raw = batchRes.Response is string s ? s : JsonConvert.SerializeObject(batchRes.Response);
                    var parsed = JsonConvert.DeserializeObject<List<CourseBatchDto>>(raw);
                    if (parsed != null)
                    {
                        batches = parsed
                            .Where(b => b.IsActive && b.CourseId != 5 &&
                                        !(b.CourseName ?? "").Contains("OFFICIAL", StringComparison.OrdinalIgnoreCase) &&
                                        !(b.CourseName ?? "").Contains("OFFICAL", StringComparison.OrdinalIgnoreCase))
                            .ToList();
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "[GetPublicCourseRegistrationMeta] API GetAllCourseBatch failed");
            }

            try
            {
                APIResponse accRes = await _unitOfWork.SettingsManagement.GetAllCourseAccountant<APIResponse>();
                if (accRes != null && accRes.Response != null)
                {
                    var raw = accRes.Response is string s ? s : JsonConvert.SerializeObject(accRes.Response);
                    var parsed = JsonConvert.DeserializeObject<List<CourseAccountantDto>>(raw);
                    if (parsed != null)
                    {
                        receivers = parsed.Where(a => a.IsActive).ToList();
                    }
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "[GetPublicCourseRegistrationMeta] API GetAllCourseAccountant failed");
            }

            return Json(new
            {
                success = true,
                batches,
                receivers
            });
        }

        [HttpPost]
        public async Task<IActionResult> SubmitOnlineCourseEnrollment([FromBody] OnlineCourseRegistrationRequestDto req)
        {
            try
            {
                if (req == null || string.IsNullOrWhiteSpace(req.FullName) || string.IsNullOrWhiteSpace(req.Phone))
                {
                    return Json(new { success = false, message = "Candidate Name and Contact Number are required." });
                }

                // 1. Resolve CourseBatchId & Course info via API
                long courseBatchId = req.CourseBatchId;
                string resolvedCourseName = req.SelectedCourseName ?? "Basic RCC";
                int resolvedCourseYear = DateTime.Now.Year;
                decimal resolvedCourseFee = 4000m;
                string receiverDisplayName = req.PaymentReceiverName ?? req.PaymentReceiver ?? "Dipto";

                try
                {
                    APIResponse batchRes = await _unitOfWork.CourseManagement.GetAllCourseBatch<APIResponse>(null, null, true, 1, 500, "");
                    if (batchRes != null && batchRes.Response != null)
                    {
                        var raw = batchRes.Response is string s ? s : JsonConvert.SerializeObject(batchRes.Response);
                        var allBatches = JsonConvert.DeserializeObject<List<CourseBatchDto>>(raw) ?? new List<CourseBatchDto>();

                        CourseBatchDto? matchedBatch = null;
                        if (courseBatchId > 0)
                        {
                            matchedBatch = allBatches.FirstOrDefault(b => b.CourseBatchId == courseBatchId);
                        }
                        if (matchedBatch == null)
                        {
                            string searchKey = (req.SelectedCourseName ?? "").Trim().ToUpperInvariant();
                            string codeFilter = "BASIC";
                            if (searchKey.Contains("CAMP")) codeFilter = "CAMP";
                            else if (searchKey.Contains("TREK") || searchKey.Contains("SENIOR")) codeFilter = "TREK";
                            else if (searchKey.Contains("PRACTICE") || searchKey.Contains("ROPE")) codeFilter = "PRACTICE";

                            matchedBatch = allBatches.FirstOrDefault(b =>
                                b.IsActive && b.CourseId != 5 &&
                                ((b.CourseCode ?? "").Contains(codeFilter, StringComparison.OrdinalIgnoreCase) ||
                                 (b.CourseName ?? "").Contains(codeFilter, StringComparison.OrdinalIgnoreCase)));
                        }

                        if (matchedBatch != null)
                        {
                            courseBatchId = matchedBatch.CourseBatchId;
                            resolvedCourseName = !string.IsNullOrWhiteSpace(matchedBatch.CourseName) ? matchedBatch.CourseName : resolvedCourseName;
                            resolvedCourseYear = matchedBatch.CourseYear > 0 ? matchedBatch.CourseYear : resolvedCourseYear;
                            resolvedCourseFee = matchedBatch.TotalCourseFee > 0 ? matchedBatch.TotalCourseFee : resolvedCourseFee;
                        }
                    }

                    if (courseBatchId <= 0)
                    {
                        courseBatchId = 1;
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "[SubmitOnlineCourseEnrollment] Error resolving batch metadata from API");
                    if (courseBatchId <= 0) courseBatchId = 1;
                }

                // 2. Normalize Gender, FoodHabit, Height (cm), Weight (kg), Address, Remarks
                string rawGender = (req.Gender ?? "MALE").Trim().ToUpperInvariant();
                string normalizedGender = rawGender.StartsWith("F") ? "FEMALE" : (rawGender.StartsWith("O") ? "OTHER" : "MALE");

                string rawFood = (req.FoodHabit ?? "VEG").Trim().ToUpperInvariant();
                string normalizedFood = rawFood.Contains("NON") ? "NON-VEG" : "VEG";

                string? normalizedHeight = null;
                if (req.HeightFt.HasValue && req.HeightFt.Value > 0)
                {
                    double totalInches = (req.HeightFt.Value * 12.0) + (req.HeightIn ?? 0);
                    double cm = Math.Round(totalInches * 2.54, 1);
                    normalizedHeight = cm.ToString("0.#");
                }
                else if (!string.IsNullOrWhiteSpace(req.Height))
                {
                    normalizedHeight = req.Height.Trim();
                }

                string? normalizedWeight = null;
                if (!string.IsNullOrWhiteSpace(req.Weight))
                {
                    var match = Regex.Match(req.Weight, @"\d+(\.\d+)?");
                    if (match.Success)
                    {
                        normalizedWeight = match.Value;
                    }
                }

                var addrParts = new List<string>();
                if (!string.IsNullOrWhiteSpace(req.Address1)) addrParts.Add(req.Address1.Trim());
                if (!string.IsNullOrWhiteSpace(req.Address2)) addrParts.Add(req.Address2.Trim());
                if (!string.IsNullOrWhiteSpace(req.Place) && !string.Join(" ", addrParts).Contains(req.Place.Trim(), StringComparison.OrdinalIgnoreCase))
                {
                    addrParts.Add(req.Place.Trim());
                }
                string fullAddress = string.Join(", ", addrParts);

                var remarksParts = new List<string>();
                if (!string.IsNullOrWhiteSpace(req.PaymentRemarks)) remarksParts.Add(req.PaymentRemarks.Trim());
                if (!string.IsNullOrWhiteSpace(req.GuardianPhone)) remarksParts.Add($"Guardian Ph: {req.GuardianPhone.Trim()}");
                if (!string.IsNullOrWhiteSpace(req.EmergencyContactName))
                {
                    string emergStr = $"Emergency: {req.EmergencyContactName.Trim()}";
                    if (!string.IsNullOrWhiteSpace(req.EmergencyRelationship)) emergStr += $" ({req.EmergencyRelationship.Trim()})";
                    if (!string.IsNullOrWhiteSpace(req.EmergencyPhone)) emergStr += $" - {req.EmergencyPhone.Trim()}";
                    remarksParts.Add(emergStr);
                }
                if (!string.IsNullOrWhiteSpace(req.PreferableJourneyTime)) remarksParts.Add($"Journey: {req.PreferableJourneyTime.Trim()}");
                if (!string.IsNullOrWhiteSpace(req.PreviousCampingExperience)) remarksParts.Add($"Prev Exp: {req.PreviousCampingExperience.Trim()}");
                string combinedRemarks = string.Join(" | ", remarksParts);
                if (combinedRemarks.Length > 490) combinedRemarks = combinedRemarks.Substring(0, 490);

                DateTime? dob = null;
                if (!string.IsNullOrWhiteSpace(req.DateOfBirth) && DateTime.TryParse(req.DateOfBirth, out DateTime parsedDob) && parsedDob.Year >= 1900)
                {
                    dob = parsedDob;
                }

                DateTime payDate = DateTime.Now;
                if (!string.IsNullOrWhiteSpace(req.PaymentDate) && DateTime.TryParse(req.PaymentDate, out DateTime parsedPayDate) && parsedPayDate.Year >= 2000)
                {
                    payDate = parsedPayDate;
                }

                decimal paidAmount = req.PaymentAmount ?? 0m;
                if (paidAmount < 2000m)
                {
                    return Json(new
                    {
                        success = false,
                        message = "Minimum advance payment for course registration is ₹2,000/- (non-refundable). Registration is not allowed below ₹2,000."
                    });
                }
                string enrollStatus = "CONFIRMED";

                var createDto = new CreateEnrollmentDto
                {
                    CourseBatchId = courseBatchId,
                    RegistrationDate = DateTime.Now,
                    ReferencePerson = !string.IsNullOrWhiteSpace(req.ReferencePerson) ? req.ReferencePerson.Trim() : "Online Registration",
                    FormSubmitted = true,
                    EnrollmentStatus = enrollStatus,
                    Remarks = combinedRemarks,

                    Name = req.FullName.Trim(),
                    Phone = req.Phone.Trim(),
                    Email = (req.Email ?? "").Trim(),
                    Gender = normalizedGender,
                    DateOfBirth = dob,
                    FatherOrMotherName = (req.FatherMotherName ?? "").Trim(),
                    Address = fullAddress,
                    Profession = (req.Profession ?? "").Trim(),
                    MotherTongue = (req.MotherTongue ?? "").Trim(),
                    Height = normalizedHeight,
                    Weight = normalizedWeight,
                    BloodGroup = (req.BloodGroup ?? "").Trim(),
                    FoodHabit = normalizedFood,
                    PhysicalProblem = (req.PhysicalProblem ?? "").Trim(),

                    PaymentAmount = paidAmount,
                    PaymentMode = !string.IsNullOrWhiteSpace(req.PaymentMode) ? req.PaymentMode.Trim().ToUpperInvariant() : "UPI",
                    PaymentReceiver = !string.IsNullOrWhiteSpace(req.PaymentReceiver) ? req.PaymentReceiver.Trim() : "1",
                    TransactionReference = (req.TransactionReference ?? "").Trim(),
                    PaymentDate = payDate,
                    PaymentRemarks = !string.IsNullOrWhiteSpace(req.PaymentRemarks) ? req.PaymentRemarks.Trim() : "Online Registration Payment",
                    ReportingDateText = req.ReportingDateText,
                    ReturnDateText = req.ReturnDateText
                };

                // 3. Call CourseManagement.CreateEnrollment API (same flow as New Participant Enrollment)
                APIResponse enrollRes = await _unitOfWork.CourseManagement.CreateEnrollment<APIResponse>(createDto);

                if (enrollRes == null || !enrollRes.Success)
                {
                    string errText = enrollRes?.Response?.ToString()
                        ?? (enrollRes?.ErrorMassage != null && enrollRes.ErrorMassage.Count > 0 ? string.Join("; ", enrollRes.ErrorMassage) : "Could not complete enrollment.");
                    return Json(new { success = false, message = errText });
                }

                // 4. Extract newly created EnrollmentId from API response
                long newEnrollmentId = 0;
                try
                {
                    var respStr = enrollRes.Response?.ToString()?.Trim().Trim('"') ?? "";
                    if (long.TryParse(respStr, out long parsedId))
                    {
                        newEnrollmentId = parsedId;
                    }
                    else
                    {
                        var rawJson = enrollRes.Response is string s ? s : JsonConvert.SerializeObject(enrollRes.Response);
                        if (rawJson.StartsWith("\"{"))
                        {
                            rawJson = JsonConvert.DeserializeObject<string>(rawJson) ?? rawJson;
                        }
                        if (rawJson.TrimStart().StartsWith("{"))
                        {
                            var jObj = JObject.Parse(rawJson);
                            newEnrollmentId = (long?)(jObj["enrollmentid"] ?? jObj["EnrollmentId"] ?? jObj["CourseEnrollmentId"]) ?? 0;
                        }
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "[SubmitOnlineCourseEnrollment] Error parsing EnrollmentId from API response");
                }

                string regNumber = newEnrollmentId > 0 ? $"REG-#{newEnrollmentId}" : $"REG-{DateTime.Now:yyyyMMddHHmm}";

                // 5. Also save to ActivityInterest (non-blocking)
                try
                {
                    if (req.ClubActivityId > 0)
                    {
                        await _unitOfWork.ContentManagement.CreateActivityInterest<APIResponse>(new CreateActivityInterestRegistrationDto
                        {
                            FullName = createDto.Name,
                            Email = createDto.Email,
                            PhoneNumber = createDto.Phone,
                            ClubActivityId = (int)req.ClubActivityId,
                            Message = $"[{regNumber}] Course: {resolvedCourseName} ({resolvedCourseYear}) | Paid: ₹{paidAmount:N2} ({createDto.PaymentMode}, Ref: {createDto.TransactionReference}) | {combinedRemarks}"
                        });
                    }
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "[SubmitOnlineCourseEnrollment] Optional CreateActivityInterest log failed");
                }

                // Confirmation Email is automatically triggered by the API (CreateEnrollment -> EmailService.SendEmailAsync)
                bool emailSent = !string.IsNullOrWhiteSpace(createDto.Email);

                return Json(new
                {
                    success = true,
                    enrollmentId = newEnrollmentId,
                    registrationNumber = regNumber,
                    courseName = resolvedCourseName,
                    courseYear = resolvedCourseYear,
                    totalCourseFee = resolvedCourseFee,
                    paidAmount = paidAmount,
                    dueAmount = Math.Max(0, resolvedCourseFee - paidAmount),
                    status = enrollStatus,
                    emailSent = emailSent,
                    message = $"Registration successful! Your Registration No is {regNumber}."
                });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[SubmitOnlineCourseEnrollment] Unhandled exception");
                return Json(new
                {
                    success = false,
                    message = "An error occurred while submitting your registration: " + ex.Message
                });
            }
        }
    }

    public class OnlineCourseRegistrationRequestDto
    {
        public long ClubActivityId { get; set; }
        public long CourseBatchId { get; set; }
        public string? SelectedCourseName { get; set; }

        public string FullName { get; set; } = string.Empty;
        public string? FatherMotherName { get; set; }
        public string? Address1 { get; set; }
        public string? Address2 { get; set; }
        public string? Place { get; set; }
        public string Phone { get; set; } = string.Empty;
        public string? GuardianPhone { get; set; }
        public string? Gender { get; set; }
        public string? DateOfBirth { get; set; }
        public int? Age { get; set; }
        public string? BloodGroup { get; set; }
        public string? Profession { get; set; }
        public string? Email { get; set; }
        public string? MotherTongue { get; set; }
        public string? FoodHabit { get; set; }
        public string? Weight { get; set; }
        public string? Height { get; set; }
        public int? HeightFt { get; set; }
        public int? HeightIn { get; set; }
        public string? PreferableJourneyTime { get; set; }
        public string? PhysicalProblem { get; set; }
        public string? PreviousCampingExperience { get; set; }
        public string? ReferencePerson { get; set; }

        public string? EmergencyContactName { get; set; }
        public string? EmergencyRelationship { get; set; }
        public string? EmergencyPhone { get; set; }
        public string? EmergencyAddress { get; set; }

        public decimal? PaymentAmount { get; set; }
        public string? PaymentMode { get; set; }
        public string? PaymentReceiver { get; set; }
        public string? PaymentReceiverName { get; set; }
        public string? TransactionReference { get; set; }
        public string? PaymentDate { get; set; }
        public string? PaymentRemarks { get; set; }

        public string? ReportingDateText { get; set; }
        public string? ReturnDateText { get; set; }
    }
}
