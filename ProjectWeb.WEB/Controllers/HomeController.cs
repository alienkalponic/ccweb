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
using ProjectWeb.Domain.DTO.SettingsManagement;
using ProjectWeb.Domain.Model;
using ProjectWeb.Domain.Utility;
using ProjectWeb.WEB.Models;
using System.Diagnostics;
using System.Net;
using System.Net.Mail;
using System.Text;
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

            mmm.AchievementDetailsGalleryDtos = parent;
            return View(mmm);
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
                string enrollStatus = paidAmount > 0 ? "CONFIRMED" : "REGISTERED";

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
                    PaymentRemarks = !string.IsNullOrWhiteSpace(req.PaymentRemarks) ? req.PaymentRemarks.Trim() : "Online Registration Payment"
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

                    if (newEnrollmentId > 0 && paidAmount > 0)
                    {
                        var updateDto = new UpdateEnrollmentDto
                        {
                            CourseEnrollmentId = newEnrollmentId,
                            CourseBatchId = createDto.CourseBatchId,
                            Name = createDto.Name,
                            Phone = createDto.Phone,
                            Email = createDto.Email,
                            Gender = createDto.Gender,
                            DateOfBirth = createDto.DateOfBirth,
                            FatherOrMotherName = createDto.FatherOrMotherName,
                            Address = createDto.Address,
                            Profession = createDto.Profession,
                            MotherTongue = createDto.MotherTongue,
                            BloodGroup = createDto.BloodGroup,
                            FoodHabit = createDto.FoodHabit,
                            Height = createDto.Height,
                            Weight = createDto.Weight,
                            PhysicalProblem = createDto.PhysicalProblem,
                            EnrollmentStatus = "CONFIRMED",
                            FormSubmitted = true,
                            Remarks = createDto.Remarks,
                            ReferencePerson = createDto.ReferencePerson,
                            RegistrationDate = createDto.RegistrationDate
                        };
                        await _unitOfWork.CourseManagement.UpdateEnrollment<APIResponse>(updateDto);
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

                // 6. Send Official Confirmation Email to Participant
                bool emailSent = false;
                string emailStatusMessage = "";
                if (!string.IsNullOrWhiteSpace(createDto.Email))
                {
                    (emailSent, emailStatusMessage) = await SendRegistrationConfirmationEmailAsync(
                        req,
                        createDto,
                        regNumber,
                        resolvedCourseName,
                        resolvedCourseYear,
                        resolvedCourseFee,
                        receiverDisplayName);
                }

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
                    emailStatusMessage = emailStatusMessage,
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

        private async Task<(bool Sent, string StatusMessage)> SendRegistrationConfirmationEmailAsync(
            OnlineCourseRegistrationRequestDto req,
            CreateEnrollmentDto dto,
            string regNumber,
            string courseName,
            int courseYear,
            decimal totalCourseFee,
            string receiverDisplayName)
        {
            try
            {
                var emailSection = _configuration.GetSection("EmailSettings");
                string smtpServer = emailSection["SmtpServer"] ?? "smtp.gmail.com";
                int smtpPort = int.TryParse(emailSection["SmtpPort"], out int p) ? p : 587;
                bool enableSsl = !bool.TryParse(emailSection["EnableSsl"], out bool ssl) || ssl;
                string senderName = emailSection["SenderName"] ?? "Climbers' Circle";
                string senderEmail = emailSection["SenderEmail"] ?? "climberscircle@gmail.com";
                string officialReplyTo = emailSection["OfficialReplyTo"] ?? "support@climberscircle.org";
                string username = emailSection["Username"] ?? senderEmail;
                string password = emailSection["Password"] ?? "";

                if (string.IsNullOrWhiteSpace(password))
                {
                    _logger.LogWarning("[ConfirmationEmail] EmailSettings:Password is not configured in appsettings.json. Skipping SMTP send for {Email}.", dto.Email);
                    return (false, "SMTP password not configured in appsettings.json (EmailSettings:Password).");
                }

                string subject = $"[Climbers' Circle] Registration Confirmed ({regNumber}) - {courseName} {courseYear}";
                string htmlBody = BuildRegistrationConfirmationEmailHtml(
                    req,
                    dto,
                    regNumber,
                    courseName,
                    courseYear,
                    totalCourseFee,
                    receiverDisplayName);

                using var mail = new MailMessage
                {
                    From = new MailAddress(senderEmail, senderName),
                    Subject = subject,
                    Body = htmlBody,
                    IsBodyHtml = true,
                    BodyEncoding = Encoding.UTF8,
                    SubjectEncoding = Encoding.UTF8
                };
                mail.To.Add(new MailAddress(dto.Email, dto.Name));

                if (!string.IsNullOrWhiteSpace(officialReplyTo))
                {
                    try { mail.ReplyToList.Add(new MailAddress(officialReplyTo, senderName)); } catch { }
                }

                using var smtp = new SmtpClient(smtpServer, smtpPort)
                {
                    Credentials = new NetworkCredential(username, password),
                    EnableSsl = enableSsl,
                    DeliveryMethod = SmtpDeliveryMethod.Network,
                    Timeout = 20000
                };

                await smtp.SendMailAsync(mail);
                _logger.LogInformation("[ConfirmationEmail] Confirmation email sent successfully to {Email} for {RegNo}", dto.Email, regNumber);
                return (true, "Confirmation email sent successfully.");
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "[ConfirmationEmail] Failed to send confirmation email to {Email}", dto.Email);
                return (false, ex.Message);
            }
        }

        private string BuildRegistrationConfirmationEmailHtml(
            OnlineCourseRegistrationRequestDto req,
            CreateEnrollmentDto dto,
            string regNumber,
            string courseName,
            int courseYear,
            decimal totalCourseFee,
            string receiverDisplayName)
        {
            decimal paid = dto.PaymentAmount ?? 0m;
            decimal due = Math.Max(0m, totalCourseFee - paid);
            string statusColor = dto.EnrollmentStatus == "CONFIRMED" ? "#16a34a" : "#d97706";
            string heightDisplay = (req.HeightFt.HasValue && req.HeightFt.Value > 0)
                ? $"{req.HeightFt} ft {req.HeightIn ?? 0} in ({dto.Height} cm)"
                : (!string.IsNullOrWhiteSpace(dto.Height) ? $"{dto.Height} cm" : "N/A");
            string weightDisplay = !string.IsNullOrWhiteSpace(dto.Weight) ? $"{dto.Weight} Kg" : "N/A";
            string dobDisplay = dto.DateOfBirth.HasValue ? dto.DateOfBirth.Value.ToString("dd MMM yyyy") : "N/A";
            string payDateDisplay = (dto.PaymentDate ?? DateTime.Now).ToString("dd MMM yyyy");
            string reportingText = !string.IsNullOrWhiteSpace(req.ReportingDateText) ? req.ReportingDateText : $"27th December {courseYear}";
            string returnText = !string.IsNullOrWhiteSpace(req.ReturnDateText) ? req.ReturnDateText : $"1st January {courseYear + 1}";

            return $@"
<!DOCTYPE html>
<html>
<head>
    <meta charset=""utf-8"" />
    <meta name=""viewport"" content=""width=device-width, initial-scale=1.0"" />
    <title>Course Registration Confirmation - Climbers' Circle</title>
</head>
<body style=""margin:0; padding:0; background-color:#f1f5f9; font-family:'Segoe UI', Roboto, Arial, sans-serif; color:#1e293b;"">
    <table width=""100%"" cellpadding=""0"" cellspacing=""0"" style=""background-color:#f1f5f9; padding:28px 12px;"">
        <tr>
            <td align=""center"">
                <table width=""680"" cellpadding=""0"" cellspacing=""0"" style=""max-width:680px; width:100%; background-color:#ffffff; border-radius:14px; overflow:hidden; box-shadow:0 10px 30px rgba(0,0,0,0.08); border:1px solid #e2e8f0;"">
                    
                    <!-- HEADER -->
                    <tr>
                        <td style=""background:linear-gradient(135deg, #111318 0%, #1f2430 100%); padding:28px 32px; border-bottom:4px solid #b08b45; text-align:center;"">
                            <div style=""display:inline-block; background:rgba(176,139,69,0.18); border:1px solid #b08b45; color:#e2c178; font-size:11px; font-weight:700; letter-spacing:1.5px; text-transform:uppercase; padding:5px 14px; border-radius:20px; margin-bottom:10px;"">
                                Official Course Registration Confirmation
                            </div>
                            <h1 style=""margin:0; color:#ffffff; font-size:26px; font-weight:800; letter-spacing:0.8px; text-transform:uppercase;"">
                                CLIMBERS' CIRCLE
                            </h1>
                            <p style=""margin:6px 0 0 0; color:#cbd5e1; font-size:13px;"">
                                1923 Chattra Samity, Raja Subodh Mullick Square, Kolkata - 700013
                            </p>
                            <p style=""margin:4px 0 0 0; color:#b08b45; font-size:12.5px; font-weight:600;"">
                                support@climberscircle.org &nbsp;|&nbsp; www.climberscircle.org
                            </p>
                        </td>
                    </tr>

                    <!-- GREETING & STATUS BAR -->
                    <tr>
                        <td style=""padding:28px 32px 16px 32px;"">
                            <table width=""100%"" cellpadding=""0"" cellspacing=""0"" style=""background-color:#f8fafc; border:1px solid #e2e8f0; border-left:5px solid {statusColor}; border-radius:8px; padding:16px 20px; margin-bottom:20px;"">
                                <tr>
                                    <td>
                                        <div style=""font-size:12px; color:#64748b; text-transform:uppercase; font-weight:700; letter-spacing:0.5px;"">Registration Number</div>
                                        <div style=""font-size:20px; font-weight:800; color:#0f172a; margin-top:2px;"">{WebUtility.HtmlEncode(regNumber)}</div>
                                    </td>
                                    <td align=""right"">
                                        <span style=""display:inline-block; background-color:{statusColor}; color:#ffffff; font-size:12px; font-weight:700; padding:6px 14px; border-radius:20px; letter-spacing:0.6px; text-transform:uppercase;"">
                                            {WebUtility.HtmlEncode(dto.EnrollmentStatus)}
                                        </span>
                                        <div style=""font-size:12px; color:#64748b; margin-top:6px;"">Date: {DateTime.Now:dd MMM yyyy}</div>
                                    </td>
                                </tr>
                            </table>

                            <p style=""margin:0 0 10px 0; font-size:15px; color:#1e293b;"">
                                Dear <strong>{WebUtility.HtmlEncode(dto.Name)}</strong>,
                            </p>
                            <p style=""margin:0; font-size:14px; line-height:1.6; color:#475569;"">
                                Congratulations! Your online application for the <strong>{WebUtility.HtmlEncode(courseName)} ({courseYear})</strong> training course at <strong>Climbers' Circle</strong> has been successfully received and enrolled. Please find your official enrollment &amp; payment receipt below.
                            </p>
                        </td>
                    </tr>

                    <!-- COURSE & CANDIDATE DETAILS -->
                    <tr>
                        <td style=""padding:8px 32px 20px 32px;"">
                            <h3 style=""margin:0 0 12px 0; font-size:14px; font-weight:700; color:#a01c2b; text-transform:uppercase; letter-spacing:0.6px; border-bottom:2px solid #f1f5f9; padding-bottom:8px;"">
                                1. Candidate &amp; Course Information
                            </h3>
                            <table width=""100%"" cellpadding=""7"" cellspacing=""0"" style=""font-size:13.5px; border-collapse:collapse;"">
                                <tr style=""background-color:#f8fafc;"">
                                    <td width=""36%"" style=""color:#64748b; font-weight:600; border-bottom:1px solid #f1f5f9;"">Course Applied For</td>
                                    <td style=""color:#0f172a; font-weight:700; border-bottom:1px solid #f1f5f9;"">{WebUtility.HtmlEncode(courseName)} ({courseYear})</td>
                                </tr>
                                <tr>
                                    <td style=""color:#64748b; font-weight:600; border-bottom:1px solid #f1f5f9;"">Participant Name</td>
                                    <td style=""color:#0f172a; font-weight:700; border-bottom:1px solid #f1f5f9;"">{WebUtility.HtmlEncode(dto.Name)}</td>
                                </tr>
                                <tr style=""background-color:#f8fafc;"">
                                    <td style=""color:#64748b; font-weight:600; border-bottom:1px solid #f1f5f9;"">Father's / Mother's Name</td>
                                    <td style=""color:#0f172a; border-bottom:1px solid #f1f5f9;"">{WebUtility.HtmlEncode(dto.FatherOrMotherName)}</td>
                                </tr>
                                <tr>
                                    <td style=""color:#64748b; font-weight:600; border-bottom:1px solid #f1f5f9;"">Contact Number</td>
                                    <td style=""color:#0f172a; border-bottom:1px solid #f1f5f9;"">{WebUtility.HtmlEncode(dto.Phone)} (Guardian: {WebUtility.HtmlEncode(req.GuardianPhone ?? "N/A")})</td>
                                </tr>
                                <tr style=""background-color:#f8fafc;"">
                                    <td style=""color:#64748b; font-weight:600; border-bottom:1px solid #f1f5f9;"">Email Address</td>
                                    <td style=""color:#0f172a; border-bottom:1px solid #f1f5f9;"">{WebUtility.HtmlEncode(dto.Email)}</td>
                                </tr>
                                <tr>
                                    <td style=""color:#64748b; font-weight:600; border-bottom:1px solid #f1f5f9;"">Gender &amp; Date of Birth</td>
                                    <td style=""color:#0f172a; border-bottom:1px solid #f1f5f9;"">{WebUtility.HtmlEncode(dto.Gender)} &nbsp;|&nbsp; DOB: {dobDisplay}</td>
                                </tr>
                                <tr style=""background-color:#f8fafc;"">
                                    <td style=""color:#64748b; font-weight:600; border-bottom:1px solid #f1f5f9;"">Blood Group &amp; Food Habit</td>
                                    <td style=""color:#0f172a; border-bottom:1px solid #f1f5f9;"">Blood Group: <strong>{WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(dto.BloodGroup) ? "N/A" : dto.BloodGroup)}</strong> &nbsp;|&nbsp; Food: <strong>{WebUtility.HtmlEncode(dto.FoodHabit)}</strong></td>
                                </tr>
                                <tr>
                                    <td style=""color:#64748b; font-weight:600; border-bottom:1px solid #f1f5f9;"">Height &amp; Weight</td>
                                    <td style=""color:#0f172a; border-bottom:1px solid #f1f5f9;"">Height: {WebUtility.HtmlEncode(heightDisplay)} &nbsp;|&nbsp; Weight: {WebUtility.HtmlEncode(weightDisplay)}</td>
                                </tr>
                                <tr style=""background-color:#f8fafc;"">
                                    <td style=""color:#64748b; font-weight:600; border-bottom:1px solid #f1f5f9;"">Residential Address</td>
                                    <td style=""color:#0f172a; border-bottom:1px solid #f1f5f9;"">{WebUtility.HtmlEncode(dto.Address)}</td>
                                </tr>
                                <tr>
                                    <td style=""color:#64748b; font-weight:600; border-bottom:1px solid #f1f5f9;"">Emergency Contact</td>
                                    <td style=""color:#0f172a; border-bottom:1px solid #f1f5f9;"">{WebUtility.HtmlEncode(req.EmergencyContactName ?? "N/A")} ({WebUtility.HtmlEncode(req.EmergencyRelationship ?? "N/A")}) - {WebUtility.HtmlEncode(req.EmergencyPhone ?? "N/A")}</td>
                                </tr>
                            </table>
                        </td>
                    </tr>

                    <!-- PAYMENT RECEIPT SUMMARY -->
                    <tr>
                        <td style=""padding:0 32px 22px 32px;"">
                            <h3 style=""margin:0 0 12px 0; font-size:14px; font-weight:700; color:#16a34a; text-transform:uppercase; letter-spacing:0.6px; border-bottom:2px solid #f1f5f9; padding-bottom:8px;"">
                                2. Payment Receipt &amp; Fee Summary
                            </h3>
                            <table width=""100%"" cellpadding=""10"" cellspacing=""0"" style=""background-color:#f0fdf4; border:1px solid #bbf7d0; border-radius:10px; font-size:13.5px;"">
                                <tr>
                                    <td width=""33%"" align=""center"" style=""border-right:1px solid #bbf7d0;"">
                                        <div style=""font-size:11.5px; color:#64748b; text-transform:uppercase; font-weight:700;"">Total Course Fee</div>
                                        <div style=""font-size:18px; font-weight:800; color:#0f172a; margin-top:4px;"">₹{totalCourseFee:N2}</div>
                                    </td>
                                    <td width=""33%"" align=""center"" style=""border-right:1px solid #bbf7d0;"">
                                        <div style=""font-size:11.5px; color:#15803d; text-transform:uppercase; font-weight:700;"">Amount Paid</div>
                                        <div style=""font-size:18px; font-weight:800; color:#16a34a; margin-top:4px;"">₹{paid:N2}</div>
                                    </td>
                                    <td width=""34%"" align=""center"">
                                        <div style=""font-size:11.5px; color:#b91c1c; text-transform:uppercase; font-weight:700;"">Balance Payable</div>
                                        <div style=""font-size:18px; font-weight:800; color:#dc2626; margin-top:4px;"">₹{due:N2}</div>
                                    </td>
                                </tr>
                            </table>

                            <table width=""100%"" cellpadding=""6"" cellspacing=""0"" style=""margin-top:10px; font-size:13px; color:#334155;"">
                                <tr>
                                    <td><strong>Payment Mode:</strong> {WebUtility.HtmlEncode(dto.PaymentMode)}</td>
                                    <td><strong>Payment Receiver:</strong> {WebUtility.HtmlEncode(receiverDisplayName)}</td>
                                </tr>
                                <tr>
                                    <td><strong>Transaction Ref / UTR:</strong> <span style=""font-family:monospace; font-weight:700; color:#0f172a;"">{WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(dto.TransactionReference) ? "N/A" : dto.TransactionReference)}</span></td>
                                    <td><strong>Payment Date:</strong> {payDateDisplay}</td>
                                </tr>
                            </table>
                            <div style=""margin-top:8px; font-size:12px; color:#b91c1c; font-weight:600;"">
                                * NB: In case of cancellation, advance payment will not be refunded.
                            </div>
                        </td>
                    </tr>

                    <!-- JOINING & REPORTING SCHEDULE -->
                    <tr>
                        <td style=""padding:0 32px 24px 32px;"">
                            <h3 style=""margin:0 0 12px 0; font-size:14px; font-weight:700; color:#b08b45; text-transform:uppercase; letter-spacing:0.6px; border-bottom:2px solid #f1f5f9; padding-bottom:8px;"">
                                3. Joining, Reporting &amp; Discipline Instructions
                            </h3>
                            <div style=""background-color:#fffbeb; border:1px solid #fde68a; border-left:4px solid #d97706; border-radius:8px; padding:14px 16px; font-size:13px; line-height:1.6; color:#334155;"">
                                <p style=""margin:0 0 8px 0;"">
                                    <strong>Reporting Point &amp; Time:</strong> Participants are requested to report to Club Officials in front of the Enquiry Booth at <strong>Howrah Station (New Complex)</strong> on <strong>{WebUtility.HtmlEncode(reportingText)} at 10:00 PM</strong> along with their luggage.
                                </p>
                                <p style=""margin:0 0 8px 0;"">
                                    <strong>Contact Officials:</strong> Tanmay (<strong>9903416262</strong>) &nbsp;/&nbsp; Santosh (<strong>8337018081</strong>) &nbsp;/&nbsp; Prabir (<strong>9831002109</strong>)
                                </p>
                                <p style=""margin:0 0 8px 0;"">
                                    <strong>Expected Return:</strong> At Howrah Station on <strong>{WebUtility.HtmlEncode(returnText)} at approx. 4:30 AM</strong>.
                                </p>
                                <p style=""margin:0; color:#92400e; font-weight:600;"">
                                    <strong>Strict Discipline Policy:</strong> Our training course is a serious outdoor training program. Mobile phones will not be allowed from 5:30 AM till 9:30 PM during the course.
                                </p>
                            </div>
                        </td>
                    </tr>

                    <!-- FOOTER -->
                    <tr>
                        <td style=""background-color:#0f172a; padding:20px 32px; text-align:center; color:#94a3b8; font-size:12px;"">
                            <p style=""margin:0 0 4px 0; color:#e2e8f0; font-weight:600;"">Climbers' Circle &bull; Built on Rock, Proven in the Mountains</p>
                            <p style=""margin:0;"">1923 Chattra Samity, Raja Subodh Mullick Square, Kolkata-700013 &bull; support@climberscircle.org</p>
                        </td>
                    </tr>

                </table>
            </td>
        </tr>
    </table>
</body>
</html>";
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
