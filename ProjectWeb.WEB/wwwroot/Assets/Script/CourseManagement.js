/**
 * Course Management Module JavaScript
 * Climbers Circle Admin Panel
 */

$(document).ready(function () {
    var _BaseURL = window.location.origin;
    var projectApiInput = document.getElementById("hdnProjectAPI");
    if (typeof window._ProjectAPI === "undefined" || !window._ProjectAPI) {
        window._ProjectAPI = projectApiInput ? projectApiInput.value : "";
    }
    var _ProjectAPI = window._ProjectAPI;
    var action_name = !$.isNull($.getactionname()) ? $.getactionname().toLowerCase() : "";
    var controller_name = !$.isNull($.getcontrollername()) ? $.getcontrollername().toLowerCase() : "";

    // Global flatpickr initialization with Year Dropdown
    if (typeof flatpickr !== "undefined") {
        $(".flatpickr-date").flatpickr({
            dateFormat: "Y-m-d",
            allowInput: true,
            onReady: window.initFlatpickrYearDropdown ? [window.initFlatpickrYearDropdown] : undefined,
            onOpen: window.syncFlatpickrYearDropdown ? [window.syncFlatpickrYearDropdown] : undefined,
            onMonthChange: window.syncFlatpickrYearDropdown ? [window.syncFlatpickrYearDropdown] : undefined,
            onYearChange: window.syncFlatpickrYearDropdown ? [window.syncFlatpickrYearDropdown] : undefined,
            onValueUpdate: window.syncFlatpickrYearDropdown ? [window.syncFlatpickrYearDropdown] : undefined
        });
    }

    // Helper: Currency formatting
    function formatMoney(amount) {
        const num = parseFloat(amount);
        if (amount === null || amount === undefined || isNaN(num)) return '0.00';
        const formatted = num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
        return '' + formatted;
    }

    // Helper: Date formatting
    function formatDateDisplay(dateStr) {
        if (!dateStr) return "";
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
        } catch (e) {
            return dateStr;
        }
    }

    // Helper: Calculate age in years from DateOfBirth or explicit age value
    function calculateAge(dobVal, explicitAge) {
        const parsedExplicit = parseInt(explicitAge, 10);
        if (!isNaN(parsedExplicit) && parsedExplicit > 0 && parsedExplicit < 120) {
            return parsedExplicit;
        }
        if (!dobVal) return "";
        const raw = dobVal.toString().trim();
        if (!raw || raw.startsWith("0001")) return "";
        const dObj = new Date(raw);
        if (isNaN(dObj.getTime()) || dObj.getFullYear() < 1900) return "";
        const today = new Date();
        let age = today.getFullYear() - dObj.getFullYear();
        const mDiff = today.getMonth() - dObj.getMonth();
        if (mDiff < 0 || (mDiff === 0 && today.getDate() < dObj.getDate())) age--;
        return (age > 0 && age < 120) ? age : "";
    }

    // Helper: Dynamic Course Accountant / Payment Receiver System
    let PAYMENT_RECEIVERS = {
        "1": "Dipto",
        "2": "Bank",
        "3": "Prabir"
    };
    let cachedCourseAccountants = [];
    let isAccountantsLoaded = false;

    function escapeHtml(str) {
        if (!str) return '';
        return $('<div>').text(str).html();
    }

    function getReceiverName(idOrValue) {
        if (!idOrValue) return '-';
        const key = String(idOrValue).trim();
        if (PAYMENT_RECEIVERS[key]) return PAYMENT_RECEIVERS[key];
        if (cachedCourseAccountants && cachedCourseAccountants.length > 0) {
            const found = cachedCourseAccountants.find(a =>
                String(a.courseAccountantId ?? a.CourseAccountantId ?? a.id ?? "").trim() === key ||
                String(a.name ?? a.Name ?? "").trim().toLowerCase() === key.toLowerCase()
            );
            if (found) return found.name || found.Name;
        }
        return idOrValue; // fallback: stored value দেখাবে যদি ID match না হয়
    }

    // Helper: Non-refundable retention amount and refund calculator
    function calculateRetentionAndRefund(totalPaid, batchRetentionAmount) {
        const paid = parseFloat(totalPaid) || 0;
        const batchRetention = (batchRetentionAmount !== undefined && batchRetentionAmount !== null && batchRetentionAmount !== '')
            ? (parseFloat(batchRetentionAmount) || 0)
            : 2000;
        
        const retentionAmount = Math.min(paid, batchRetention);
        const refundAmount = Math.max(0, paid - retentionAmount);
        
        return {
            totalPaid: paid,
            retentionAmount: retentionAmount,
            refundAmount: refundAmount
        };
    }

    // Helper: Participant Active & Segment Match Checkers
    function getParticipantCourseName(e) {
        if (!e) return '';
        return (e.CourseName || e.Course?.CourseName || e.BatchName || e.CourseBatch?.CourseName || e.CourseBatch?.Course?.CourseName || e.CourseCode || e.Course?.CourseCode || '').toString().trim();
    }

    function isParticipantActive(e) {
        if (!e) return false;
        const st = (e.EnrollmentStatus || e.Status || e.enrollmentStatus || e.status || '').toString().toUpperCase().trim();
        if (st === "CANCELLED" || st === "CANCELED") return false;
        return true;
    }

    function isParticipantCancelled(e) {
        if (!e) return false;
        const st = (e.EnrollmentStatus || e.Status || e.enrollmentStatus || e.status || '').toString().toUpperCase().trim();
        return st === "CANCELLED" || st === "CANCELED";
    }

    // Helper: Course Expense Filtering & Segment Attribution
    function filterExpensesByCriteria(expenses, courseId, courseName, year, dateFrom, dateTo) {
        const list = Array.isArray(expenses) ? expenses : [];
        return list.filter(exp => {
            if (year) {
                let expYear = parseInt(exp.CourseYear || exp.Year || exp.BatchYear || 0, 10);
                if (!expYear && exp.ExpenseDate) {
                    expYear = parseInt(String(exp.ExpenseDate).substring(0, 4), 10) || 0;
                }
                if (expYear > 0 && expYear !== parseInt(year, 10)) return false;
            }
            const expDateStr = exp.ExpenseDate ? String(exp.ExpenseDate).substring(0, 10) : "";
            if (dateFrom && expDateStr && expDateStr < dateFrom) return false;
            if (dateTo && expDateStr && expDateStr > dateTo) return false;
            if (courseId) {
                const expCId = parseInt(exp.CourseId || exp.Course?.CourseId || exp.CourseBatch?.CourseId || 0, 10);
                if (expCId > 0) {
                    if (expCId !== parseInt(courseId, 10)) return false;
                } else if (courseName) {
                    const targetUpper = courseName.toString().toUpperCase().trim();
                    const expNameUpper = (exp.CourseName || exp.Course?.CourseName || "").toString().toUpperCase().trim();
                    const targetOff = targetUpper.includes("OFFICIAL") || targetUpper.includes("OFFICAL");
                    const expOff = expNameUpper.includes("OFFICIAL") || expNameUpper.includes("OFFICAL");
                    if (targetOff || expOff) {
                        if (!(targetOff && expOff)) return false;
                    } else if (!expNameUpper || (!expNameUpper.includes(targetUpper) && !targetUpper.includes(expNameUpper))) {
                        return false;
                    }
                }
            }
            return true;
        });
    }

    function isExpenseMatchCourse(exp, cId, cName) {
        if (!exp) return false;
        const expCId = parseInt(exp.CourseId || exp.Course?.CourseId || exp.CourseBatch?.CourseId || 0, 10);
        if (cId > 0 && expCId > 0) {
            return expCId === parseInt(cId, 10);
        }
        const expName = (exp.CourseName || exp.Course?.CourseName || exp.BatchName || "").toString().toUpperCase().trim();
        const targetName = (cName || "").toString().toUpperCase().trim();
        if (!expName || !targetName) return false;
        const expOff = expName.includes("OFFICIAL") || expName.includes("OFFICAL");
        const targetOff = targetName.includes("OFFICIAL") || targetName.includes("OFFICAL");
        if (expOff || targetOff) return expOff && targetOff;
        return expName.includes(targetName) || targetName.includes(expName);
    }

    function sumExpenseForCourse(expenseList, cId, cName) {
        if (!Array.isArray(expenseList) || expenseList.length === 0) return 0;
        return expenseList.reduce((sum, exp) => {
            const amt = parseFloat(exp.Amount ?? exp.amount ?? 0) || 0;
            if (amt <= 0) return sum;
            return isExpenseMatchCourse(exp, cId, cName) ? (sum + amt) : sum;
        }, 0);
    }

    function buildSegmentRowsHtml(regularSegs, enrollList, hasEnrollData, emptyMsg, expenseList, useFilteredEnrollTotals) {
        const list = Array.isArray(regularSegs) ? regularSegs : [];
        if (list.length === 0) {
            return `<tr><td colspan="9" class="text-center py-4 text-muted">${emptyMsg}</td></tr>`;
        }

        const activeParticipants = (enrollList || []).filter(isParticipantActive);
        const cancelledParticipants = (enrollList || []).filter(isParticipantCancelled);
        const useEnrollCounts = hasEnrollData || (Array.isArray(enrollList) && enrollList.length > 0);
        const hasExpenseOverride = Array.isArray(expenseList);
        let html = '';

        list.forEach(seg => {
            const cName = seg.CourseName || seg.courseName || seg.Name || seg.name || 'Segment';
            const cId = seg.CourseId || seg.courseId || 0;

            let pCount = seg.ParticipantCount ?? seg.participantCount ?? seg.TotalParticipants ?? seg.totalParticipants ?? 0;
            let cancelCount = seg.CancelledCount ?? seg.cancelledCount ?? 0;
            let collected = seg.TotalCollected ?? seg.totalCollected ?? seg.TotalCollection ?? seg.totalCollection ?? seg.TotalPaid ?? seg.totalPaid ?? 0;
            const expectedIncome = seg.ExpectedIncome ?? seg.expectedIncome ?? seg.TotalFee ?? seg.totalFee ?? seg.TotalCourseFee ?? seg.totalCourseFee ?? 0;
            let due = seg.TotalDue ?? seg.totalDue ?? 0;
            if (expectedIncome > 0) {
                due = Math.max(0, expectedIncome - collected);
            }

            let refund = seg.TotalRefund ?? seg.totalRefund ?? 0;

            if (useEnrollCounts) {
                const segActiveList = activeParticipants.filter(e => isParticipantMatchSegment(e, cId, cName));
                const segCancelledList = cancelledParticipants.filter(e => isParticipantMatchSegment(e, cId, cName));
                pCount = segActiveList.length;
                cancelCount = segCancelledList.length;

                let calcDue = 0;
                let calcPaid = 0;
                let calcCancelledPaid = 0;
                let calcCancelledRefund = 0;

                segActiveList.forEach(e => {
                    const fee = isSpecialConsideration(e) ? 0 : (parseFloat(e.TotalCourseFee ?? e.CourseFee ?? e.TotalFee ?? 4000) || 0);
                    let paid = parseFloat(e.TotalPaid ?? e.PaidAmount ?? e.Paid ?? 0) || 0;
                    if (paid <= 0 && Array.isArray(e.Payments) && e.Payments.length > 0) {
                        paid = e.Payments.reduce((s, p) => s + (parseFloat(p.Amount) || 0), 0);
                    }
                    calcPaid += paid;
                    calcDue += Math.max(0, fee - paid);
                });

                segCancelledList.forEach(e => {
                    let paid = parseFloat(e.TotalPaid ?? e.PaidAmount ?? e.Paid ?? 0) || 0;
                    if (paid <= 0 && Array.isArray(e.Payments) && e.Payments.length > 0) {
                        paid = e.Payments.reduce((s, p) => s + (parseFloat(p.Amount) || 0), 0);
                    }
                    calcCancelledPaid += paid;
                    const explicitRef = parseFloat(e.TotalRefund ?? e.totalRefund ?? e.RefundAmount ?? 0) || 0;
                    if (explicitRef > 0) {
                        calcCancelledRefund += explicitRef;
                    } else if (paid > 0) {
                        const retention = e.CancellationRetentionAmount ?? e.CourseBatch?.CancellationRetentionAmount ?? 2000;
                        calcCancelledRefund += calculateRetentionAndRefund(paid, retention).refundAmount;
                    }
                });

                due = calcDue;
                if (useFilteredEnrollTotals || !collected || collected <= 0) {
                    collected = calcPaid + calcCancelledPaid;
                }
                if (useFilteredEnrollTotals) {
                    refund = calcCancelledRefund;
                }
            }

            const expense = hasExpenseOverride ? sumExpenseForCourse(expenseList, cId, cName) : (seg.TotalExpense ?? seg.totalExpense ?? 0);
            const officialPaid = seg.TotalOfficialPaid ?? seg.totalOfficialPaid ?? seg.OfficialPaid ?? 0;
            let netInc = (hasExpenseOverride || useFilteredEnrollTotals)
                ? (collected - refund - expense - officialPaid)
                : (seg.NetIncome ?? seg.netIncome ?? seg.NetCollection ?? seg.netCollection ?? seg.NetCourseIncome ?? seg.netCourseIncome);
            if (netInc === undefined || netInc === null || isNaN(netInc)) {
                netInc = collected - refund - expense - officialPaid;
            }

            html += `
                <tr>
                    <td class="font-weight-bold text-primary">${cName}</td>
                    <td class="text-center font-weight-bold">${pCount}</td>
                    <td class="text-center font-weight-bold ${cancelCount > 0 ? 'text-danger' : 'text-muted'}">${cancelCount}</td>
                    <td class="text-end text-success font-weight-bold">${formatMoney(collected)}</td>
                    <td class="text-end text-warning">${formatMoney(due)}</td>
                    <td class="text-end text-danger">${formatMoney(refund)}</td>
                    <td class="text-end text-secondary">${formatMoney(expense)}</td>
                    <td class="text-end text-info">${formatMoney(officialPaid)}</td>
                    <td class="text-end font-weight-bold ${netInc >= 0 ? 'text-success' : 'text-danger'}">${formatMoney(netInc)}</td>
                </tr>
            `;
        });
        return html;
    }

    function isSpecialConsideration(itemOrStatus) {
        const st = (typeof itemOrStatus === "string"
            ? itemOrStatus
            : (itemOrStatus?.EnrollmentStatus || itemOrStatus?.Status || itemOrStatus?.enrollmentStatus || itemOrStatus?.status || ""))
            .toString().trim().toUpperCase();
        return st === "SPECIAL_CONSIDERATION" || st === "SPECIAL CONSIDERATION";
    }

    function isParticipantMatchSegment(e, cId, cName) {
        if (!e) return false;
        const eCId = e.CourseId || e.Course?.CourseId || e.CourseBatch?.CourseId || 0;
        if (cId > 0 && eCId > 0) {
            if (parseInt(eCId) === parseInt(cId)) return true;
        }
        const eCName = getParticipantCourseName(e).toUpperCase();
        const targetName = (cName || '').toString().toUpperCase().trim();
        if (!eCName || !targetName) return false;
        return eCName.includes(targetName) || targetName.includes(eCName);
    }

    // Helper: Group & Render Course Officials Table
    function renderOfficialsTable(res, tbodySelector, sectionSelector, expenseList) {
        const officials = extractList(res);
        if (!officials || officials.length === 0) {
            if (sectionSelector) $(sectionSelector).hide();
            return;
        }

        const groups = {};
        officials.forEach(item => {
            const cName = (item.CourseName || item.courseName || item.Name || item.name || item.Course?.CourseName || 'Course Official').toString().trim();
            const cId = parseInt(item.CourseId || item.Course?.CourseId || item.CourseBatch?.CourseId || 5, 10) || 5;
            const st = (item.EnrollmentStatus || item.Status || item.enrollmentStatus || item.status || '').toString().toUpperCase().trim();
            const isCancelled = st === "CANCELLED" || st === "CANCELED";

            if (!groups[cName]) {
                groups[cName] = {
                    courseId: cId,
                    courseName: cName,
                    officialsCount: 0,
                    totalCollected: 0,
                    totalDue: 0,
                    totalRefund: 0,
                    totalExpense: 0,
                    totalOfficialPaid: 0
                };
            }

            const fee = isSpecialConsideration(st) ? 0 : (parseFloat(item.TotalCourseFee ?? item.CourseFee ?? item.TotalFee ?? item.CourseBatch?.Fee ?? 0) || 0);
            let paid = parseFloat(item.TotalPaid ?? item.PaidAmount ?? item.Paid ?? item.TotalCollected ?? item.totalCollected ?? 0) || 0;
            if (paid <= 0 && Array.isArray(item.Payments) && item.Payments.length > 0) {
                paid = item.Payments.reduce((s, p) => s + (parseFloat(p.Amount) || 0), 0);
            }

            const refund = parseFloat(item.TotalRefund ?? item.totalRefund ?? item.RefundAmount ?? 0) || 0;
            const expense = parseFloat(item.TotalExpense ?? item.totalExpense ?? 0) || 0;
            const officialPaid = parseFloat(item.TotalOfficialPaid ?? item.totalOfficialPaid ?? item.OfficialPaid ?? 0) || 0;

            groups[cName].totalCollected += paid;
            if (!isCancelled) {
                groups[cName].officialsCount += 1;
                groups[cName].totalDue += Math.max(0, fee - paid);
            } else {
                groups[cName].totalRefund += refund;
            }

            groups[cName].totalExpense += expense;
            groups[cName].totalOfficialPaid += officialPaid;
        });

        const keys = Object.keys(groups);
        if (keys.length === 0) {
            if (sectionSelector) $(sectionSelector).hide();
            return;
        }

        const hasExpenseOverride = Array.isArray(expenseList);
        let html = '';
        keys.forEach(k => {
            const g = groups[k];
            if (hasExpenseOverride) {
                g.totalExpense = sumExpenseForCourse(expenseList, g.courseId, g.courseName);
            }
            const netInc = g.totalCollected - g.totalRefund - g.totalExpense - g.totalOfficialPaid;
            html += `
                <tr>
                    <td class="font-weight-bold text-primary">${g.courseName}</td>
                    <td class="text-center font-weight-bold">${g.officialsCount}</td>
                    <td class="text-end text-success font-weight-bold">${formatMoney(g.totalCollected)}</td>
                    <td class="text-end text-warning">${formatMoney(g.totalDue)}</td>
                    <td class="text-end text-danger">${formatMoney(g.totalRefund)}</td>
                    <td class="text-end text-secondary">${formatMoney(g.totalExpense)}</td>
                    <td class="text-end text-info">${formatMoney(g.totalOfficialPaid)}</td>
                    <td class="text-end font-weight-bold ${netInc >= 0 ? 'text-success' : 'text-danger'}">${formatMoney(netInc)}</td>
                </tr>
            `;
        });
        $(tbodySelector).html(html);
        if (sectionSelector) $(sectionSelector).show();
    }

    // Helper: Extract detailed error message from APIResponse
    function getApiErrorMessage(res, fallbackMsg) {
        const defaultText = fallbackMsg || "Operation failed.";
        if (!res) return defaultText;
        if (typeof res === "string") return res;

        const parts = [];
        const respText = res.Response || res.response || res.Message || res.message;
        if (respText && typeof respText === "string" && respText.trim() !== "") {
            parts.push(respText.trim());
        }

        const errList = res.ErrorMassage || res.errorMassage || res.Errors || res.errors;
        if (Array.isArray(errList) && errList.length > 0) {
            errList.forEach(item => {
                if (item && typeof item === "string") {
                    const clean = item.trim();
                    // Skip raw HTML pages (e.g. IIS/ModSecurity full HTML page), keep concise text
                    if (clean && !clean.startsWith("<!DOCTYPE") && !clean.startsWith("<html") && !parts.includes(clean)) {
                        parts.push(clean.length > 300 ? clean.substring(0, 300) + "..." : clean);
                    }
                }
            });
        } else if (typeof errList === "string" && errList.trim() !== "" && !parts.includes(errList.trim())) {
            parts.push(errList.trim());
        }

        const statusCode = res.StatusCode || res.statusCode;
        if (parts.length > 0) {
            const msg = parts.join(" | ");
            return (statusCode && !msg.includes(String(statusCode))) ? `[Status ${statusCode}] ${msg}` : msg;
        }
        if (statusCode) {
            return `${defaultText} (HTTP Status: ${statusCode})`;
        }
        return defaultText;
    }

    // Common AJAX Error Handler
    function handleAjaxError(xhr, status, error) {
        hideLoader();
        let errorMessage = "";
        if (xhr.responseText) {
            try {
                const res = JSON.parse(xhr.responseText);
                if (res.Response || res.response) {
                    errorMessage = res.Response || res.response;
                } else if (res.ErrorMassage && res.ErrorMassage.length > 0) {
                    errorMessage = res.ErrorMassage.join("<br/>");
                } else if (res.errorMassage && res.errorMassage.length > 0) {
                    errorMessage = res.errorMassage.join("<br/>");
                }
            } catch (e) {
                if (xhr.responseText && xhr.responseText.length < 250 && !xhr.responseText.includes("<!DOCTYPE")) {
                    errorMessage = xhr.responseText;
                }
            }
        }
        if (!errorMessage) {
            if (xhr.status === 0) {
                errorMessage = "Network error: Unable to connect to server.";
            } else if (xhr.status === 404) {
                errorMessage = "API endpoint not found (404).";
            } else if (xhr.status === 401) {
                errorMessage = "Unauthorized access. Please login again.";
            } else if (xhr.status === 500) {
                errorMessage = "Internal server error (500). Please check server logs.";
            } else {
                errorMessage = "An error occurred while processing your request.";
            }
        }
        toastr.error(errorMessage, "Error");
        console.error("AJAX Error:", { xhr, status, error });
    }

    // Helper: Common pagination renderer
    function renderPaginationLocal(containerSelector, currentPage, totalRecords, pageSize, onPageClick) {
        const $container = $(containerSelector);
        $container.empty();

        if (!totalRecords || totalRecords <= 0 || !pageSize || pageSize <= 0) return;

        const totalPages = Math.ceil(totalRecords / pageSize);
        if (totalPages <= 1) return;

        const prevDisabled = currentPage === 1 ? "disabled" : "";
        let html = `<li class="page-item ${prevDisabled}"><a class="page-link prev-page" href="#" data-page="${currentPage - 1}"><i class="fa fa-angle-left"></i> Previous</a></li>`;

        const maxPagesToShow = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxPagesToShow / 2));
        let endPage = startPage + maxPagesToShow - 1;

        if (endPage > totalPages) {
            endPage = totalPages;
            startPage = Math.max(1, endPage - maxPagesToShow + 1);
        }

        for (let i = startPage; i <= endPage; i++) {
            const activeClass = i === currentPage ? "active" : "";
            html += `<li class="page-item ${activeClass}"><a class="page-link page-number" href="#" data-page="${i}">${i}</a></li>`;
        }

        const nextDisabled = currentPage === totalPages ? "disabled" : "";
        html += `<li class="page-item ${nextDisabled}"><a class="page-link next-page" href="#" data-page="${currentPage + 1}">Next <i class="fa fa-angle-right"></i></a></li>`;

        $container.html(html);

        $container.off("click", "a.page-link").on("click", "a.page-link", function (e) {
            e.preventDefault();
            const $parent = $(this).parent();
            if ($parent.hasClass("disabled") || $parent.hasClass("active")) return;
            const targetPage = parseInt($(this).data("page"));
            if (targetPage >= 1 && targetPage <= totalPages) {
                onPageClick(targetPage);
            }
        });
    }

    // ==========================================
    // ROBUST API DATA EXTRACTION HELPERS
    // ==========================================
    function extractList(res) {
        if (!res) return [];
        if (Array.isArray(res)) return res;
        
        let target = res.Response !== undefined ? res.Response : (res.data !== undefined ? res.data : res);
        
        if (typeof target === "string") {
            try { target = JSON.parse(target); } catch (e) { return []; }
        }
        if (Array.isArray(target)) return target;
        if (target && Array.isArray(target.data)) return target.data;
        if (target && Array.isArray(target.items)) return target.items;
        return [];
    }

    function extractObject(res) {
        if (!res) return null;
        if (typeof res === "object" && !Array.isArray(res) && res.Response === undefined && res.data === undefined) {
            return res;
        }
        let target = res.Response !== undefined ? res.Response : (res.data !== undefined ? res.data : res);
        if (typeof target === "string") {
            try { target = JSON.parse(target); } catch (e) { return null; }
        }
        if (Array.isArray(target)) return target[0] || null;
        return target;
    }

    function isSuccessResponse(res) {
        if (!res) return false;
        if (Array.isArray(res)) return true;
        if (res.Success !== undefined) return res.Success === true || res.Success === "true" || res.Success === 1;
        if (res.StatusCode !== undefined) return res.StatusCode === 200 || res.StatusCode === "OK";
        if (res.Response !== undefined && res.Response !== null) return true;
        return true;
    }

    // Helper: Fetch all pages automatically when backend SP caps pageSize (e.g. 100)
    function fetchAllPaginated(url, onSuccess, onError) {
        function replaceOrAppendParam(u, key, val) {
            const re = new RegExp(`([?&])${key}=[^&]*`, "i");
            if (re.test(u)) return u.replace(re, `$1${key}=${encodeURIComponent(val)}`);
            return u + (u.includes("?") ? "&" : "?") + `${key}=${encodeURIComponent(val)}`;
        }

        const firstUrl = replaceOrAppendParam(url, "pageNumber", 1);
        $.ajax({
            url: firstUrl,
            type: "GET",
            dataType: "json",
            success: function (firstRes) {
                let allItems = extractList(firstRes) || [];
                const totalItems = parseInt(firstRes?.TotalItem ?? firstRes?.totalItem ?? firstRes?.totalitems ?? 0, 10) || 0;
                const itemsPerPage = parseInt(firstRes?.ItemsPerPage ?? firstRes?.itemsPerPage ?? firstRes?.itemsperpage ?? allItems.length, 10) || allItems.length;
                const totalPagesApi = parseInt(firstRes?.TotalPageCount ?? firstRes?.totalPageCount ?? firstRes?.totalpagecount ?? 1, 10) || 1;
                const pagesNeeded = (allItems.length > 0 && itemsPerPage > 0)
                    ? Math.max(totalPagesApi, totalItems > allItems.length ? Math.ceil(totalItems / itemsPerPage) : 1)
                    : 1;

                if (pagesNeeded <= 1) {
                    onSuccess(allItems, firstRes);
                    return;
                }

                const pageReqs = [];
                for (let p = 2; p <= pagesNeeded; p++) {
                    let nextUrl = replaceOrAppendParam(url, "pageNumber", p);
                    nextUrl = replaceOrAppendParam(nextUrl, "pageSize", itemsPerPage);
                    pageReqs.push($.ajax({ url: nextUrl, type: "GET", dataType: "json" }));
                }

                $.when.apply($, pageReqs).done(function () {
                    const args = pageReqs.length === 1 ? [arguments] : Array.prototype.slice.call(arguments);
                    args.forEach(arg => {
                        const pageRes = arg[0];
                        const pageList = extractList(pageRes) || [];
                        allItems = allItems.concat(pageList);
                    });
                    onSuccess(allItems, firstRes);
                }).fail(function () {
                    onSuccess(allItems, firstRes);
                });
            },
            error: function (xhr, status, err) {
                if (typeof onError === "function") onError(xhr, status, err);
            }
        });
    }

    // Helper: Populate Course Dropdowns
    function loadCourseDropdowns(selectors, callback) {
        $.ajax({
            url: _BaseURL + "/CourseManagement/GetAllCourse?pageNumber=1&pageSize=500&isActive=true",
            type: "GET",
            dataType: "json",
            success: function (res) {
                let list = extractList(res);
                if (action_name === "participants") {
                    list = list.filter(c => {
                        const name = (c.CourseName || c.Name || c.CourseCode || '').toString().toUpperCase();
                        const cId = parseInt(c.CourseId || c.Id || c.id || 0);
                        return cId !== 5 && !name.includes("OFFICIAL") && !name.includes("OFFICAL");
                    });
                } else if (action_name === "officials") {
                    list = list.filter(c => {
                        const name = (c.CourseName || c.Name || c.CourseCode || '').toString().toUpperCase();
                        const cId = parseInt(c.CourseId || c.Id || c.id || 0);
                        return cId === 5 || name.includes("OFFICIAL") || name.includes("OFFICAL");
                    });
                }
                selectors.forEach(selector => {
                    const $el = $(selector);
                    const currentVal = $el.val();
                    $el.empty().append('<option value="">-- Select Course --</option>');
                    list.forEach(c => {
                        const cId = c.CourseId || c.Id || c.id;
                        const cName = c.CourseName || c.Name || 'Course';
                        const cCode = c.CourseCode || c.Code || '';
                        $el.append(`<option value="${cId}">${cName} ${cCode ? '(' + cCode + ')' : ''}</option>`);
                    });
                    if (currentVal) $el.val(currentVal);
                });
                if (callback) callback(list);
            }
        });
    }

    // Helper: Populate Batch Dropdowns
    function loadBatchDropdowns(selectors, courseId, callback) {
        let url = _BaseURL + "/CourseManagement/GetAllCourseBatch?pageNumber=1&pageSize=500&isActive=true";
        if (courseId) url += "&courseId=" + courseId;

        $.ajax({
            url: url,
            type: "GET",
            dataType: "json",
            success: function (res) {
                let list = extractList(res);
                if (action_name === "participants") {
                    list = list.filter(b => {
                        const name = (b.CourseName || b.Course?.CourseName || b.Name || '').toString().toUpperCase();
                        const cId = parseInt(b.CourseId || b.Course?.CourseId || 0);
                        return cId !== 5 && !name.includes("OFFICIAL") && !name.includes("OFFICAL");
                    });
                } else if (action_name === "officials") {
                    list = list.filter(b => {
                        const name = (b.CourseName || b.Course?.CourseName || b.Name || '').toString().toUpperCase();
                        const cId = parseInt(b.CourseId || b.Course?.CourseId || 0);
                        return cId === 5 || name.includes("OFFICIAL") || name.includes("OFFICAL");
                    });
                }
                selectors.forEach(selector => {
                    const $el = $(selector);
                    $el.empty().append('<option value="">-- Select Course Batch --</option>');
                    list.forEach(b => {
                        const bId = b.CourseBatchId || b.BatchId || b.Id || b.id;
                        const courseTitle = b.CourseName || b.Course?.CourseName || b.Name || 'Batch';
                        const year = b.CourseYear || b.Year || '';
                        const name = `${courseTitle} ${year ? '(' + year + ')' : ''}`;
                        $el.append(`<option value="${bId}">${name}</option>`);
                    });
                });
                if (callback) callback(list);
            }
        });
    }

    // Helper: Dynamic Course Accountants / Payment Receivers API Loader
    function loadPaymentReceivers(callback) {
        $.ajax({
            url: _BaseURL + "/CourseManagement/GetAllCourseAccountantWise",
            type: "GET",
            dataType: "json",
            success: function (res) {
                let list = extractList(res);
                if (Array.isArray(list) && list.length > 0) {
                    const activeList = list.filter(item => item.isActive !== false && item.IsActive !== false);
                    cachedCourseAccountants = activeList.length > 0 ? activeList : list;

                    // Update PAYMENT_RECEIVERS lookup map
                    cachedCourseAccountants.forEach(acc => {
                        const id = String(acc.courseAccountantId ?? acc.CourseAccountantId ?? acc.id ?? "").trim();
                        const name = acc.name || acc.Name || "";
                        if (id && name) {
                            PAYMENT_RECEIVERS[id] = name;
                        }
                    });
                    isAccountantsLoaded = true;
                    populateAllReceiverDropdowns();
                }
                if (callback) callback(cachedCourseAccountants);
            },
            error: function (xhr, status, error) {
                console.warn("Could not load dynamic course accountants, fallback to defaults:", error);
                if (callback) callback(cachedCourseAccountants);
            }
        });
    }

    function populateReceiverDropdown(selector, placeholder, defaultVal) {
        const $el = $(selector);
        if ($el.length === 0) return;
        const currentVal = (defaultVal !== undefined && defaultVal !== null && defaultVal !== "") ? defaultVal : ($el.val() || "");
        $el.empty();
        if (placeholder !== null && placeholder !== undefined) {
            $el.append(`<option value="">${placeholder}</option>`);
        }

        const accountants = (cachedCourseAccountants && cachedCourseAccountants.length > 0)
            ? cachedCourseAccountants
            : Object.keys(PAYMENT_RECEIVERS).map(k => ({ courseAccountantId: k, name: PAYMENT_RECEIVERS[k] }));

        accountants.forEach(acc => {
            const id = String(acc.courseAccountantId ?? acc.CourseAccountantId ?? acc.id ?? "").trim();
            const name = acc.name || acc.Name || "";
            if (id && name) {
                $el.append(`<option value="${id}">${name}</option>`);
            }
        });

        if (currentVal) {
            const valStr = String(currentVal).trim();
            if ($el.find(`option[value="${valStr}"]`).length > 0) {
                $el.val(valStr);
            } else {
                const matched = accountants.find(a => String(a.name || a.Name || "").trim().toLowerCase() === valStr.toLowerCase());
                if (matched) {
                    const mId = String(matched.courseAccountantId ?? matched.CourseAccountantId ?? matched.id ?? "").trim();
                    $el.val(mId);
                } else {
                    $el.append(`<option value="${valStr}">${valStr}</option>`);
                    $el.val(valStr);
                }
            }
        }
    }

    function populateAllReceiverDropdowns() {
        populateReceiverDropdown("#txt_InitialPaymentReceiver", "-- Select Receiver --");
        populateReceiverDropdown("#pay_PaymentReceiver", "-- Select Receiver --");
        populateReceiverDropdown("#editpay_PaymentReceiver", "-- Select Receiver --");
        populateReceiverDropdown("#txt_PaidBy", "-- Select Paid By --");
        populateReceiverDropdown("#rep_ReceiverFilter", "All Receivers");
    }

    // Always pre-load receivers on script ready
    loadPaymentReceivers();

    // Helper: Dynamic Course Expense Categories API Loader
    let cachedExpenseCategories = [];
    let isExpenseCategoriesLoaded = false;

    function loadExpenseCategoriesWise(callback) {
        if (isExpenseCategoriesLoaded && cachedExpenseCategories && cachedExpenseCategories.length > 0) {
            if (callback) callback(cachedExpenseCategories);
            return;
        }

        function handleCategoryResult(list) {
            if (Array.isArray(list) && list.length > 0) {
                const activeList = list.filter(item => item.isActive !== false && item.IsActive !== false);
                cachedExpenseCategories = activeList.length > 0 ? activeList : list;
                isExpenseCategoriesLoaded = true;
                populateAllExpenseCategoryDropdowns();
            }
            if (callback) callback(cachedExpenseCategories);
        }

        // 1. Try CourseManagement proxy endpoint first
        $.ajax({
            url: _BaseURL + "/CourseManagement/GetAllCourseExpenseCategoryWise?isActive=true",
            type: "GET",
            dataType: "json",
            success: function (res) {
                let list = extractList(res);
                if (Array.isArray(list) && list.length > 0) {
                    handleCategoryResult(list);
                } else {
                    fallbackSettingsManagementEndpoint();
                }
            },
            error: function () {
                fallbackSettingsManagementEndpoint();
            }
        });

        function fallbackSettingsManagementEndpoint() {
            // 2. Try SettingsManagement proxy endpoint
            $.ajax({
                url: _BaseURL + "/SettingsManagement/GetAllCourseExpenseCategories?isActive=true",
                type: "GET",
                dataType: "json",
                success: function (res2) {
                    let list2 = extractList(res2);
                    if (Array.isArray(list2) && list2.length > 0) {
                        handleCategoryResult(list2);
                    } else {
                        fallbackDirectAPI();
                    }
                },
                error: function () {
                    fallbackDirectAPI();
                }
            });
        }

        function fallbackDirectAPI() {
            // 3. Try direct ProjectAPI if defined
            const directUrl = (typeof _ProjectAPI !== "undefined" && _ProjectAPI) ? _ProjectAPI : "";
            if (directUrl) {
                $.ajax({
                    url: directUrl.replace(/\/+$/, "") + "/api/CourseManagement/get-all-course-expense-category?isActive=true",
                    type: "GET",
                    dataType: "json",
                    success: function (res3) {
                        let list3 = extractList(res3);
                        handleCategoryResult(list3);
                    },
                    error: function () {
                        if (callback) callback(cachedExpenseCategories);
                    }
                });
            } else {
                if (callback) callback(cachedExpenseCategories);
            }
        }
    }

    function populateAllExpenseCategoryDropdowns() {
        populateExpenseCategoryDropdown("#expense_FilterCategory", "All Categories");
        populateExpenseCategoryDropdown("#ddl_ExpenseCategory", "-- Select Expense Category --");
    }

    function populateExpenseCategoryDropdown(selector, placeholder, defaultVal) {
        const $el = $(selector);
        if ($el.length === 0) return;
        const currentVal = defaultVal !== undefined && defaultVal !== null ? String(defaultVal).trim() : ($el.val() || "").trim();
        $el.empty();
        if (placeholder) {
            $el.append(`<option value="">${placeholder}</option>`);
        }

        if (cachedExpenseCategories && cachedExpenseCategories.length > 0) {
            cachedExpenseCategories.forEach(cat => {
                const name = cat.name || cat.Name || "";
                if (name) {
                    $el.append(`<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`);
                }
            });
        } else {
            // If not yet loaded, trigger load and populate upon resolution
            loadExpenseCategoriesWise(function() {
                if (cachedExpenseCategories && cachedExpenseCategories.length > 0) {
                    populateExpenseCategoryDropdown(selector, placeholder, currentVal);
                }
            });
        }

        if (currentVal) {
            if ($el.find(`option[value="${currentVal}"]`).length > 0) {
                $el.val(currentVal);
            } else {
                $el.append(`<option value="${escapeHtml(currentVal)}">${escapeHtml(currentVal)}</option>`);
                $el.val(currentVal);
            }
        }
    }

    // Always pre-load expense categories on script ready
    loadExpenseCategoriesWise();

    // ==========================================
    // 1. DASHBOARD SUMMARY PAGE (index)
    // ==========================================
    if (controller_name === "coursemanagement" && (action_name === "index" || action_name === "")) {
        loadDashboardData();

        function loadDashboardData() {
            showLoader();

            fetchAllPaginated(_BaseURL + "/CourseManagement/GetAllEnrollment?pageNumber=1&pageSize=10000", function (enrollList) {
                const activeParticipants = enrollList.filter(isParticipantActive);

                $.ajax({
                    url: _BaseURL + "/CourseManagement/GetAllCourseExpense?pageNumber=1&pageSize=10000",
                    type: "GET",
                    dataType: "json",
                    success: function (expRes) {
                        renderDashboardWithData(extractList(expRes) || []);
                    },
                    error: function () {
                        renderDashboardWithData([]);
                    }
                });

                function renderDashboardWithData(expenseList) {
                    // 1. Dashboard summary counters
                    $.ajax({
                        url: _BaseURL + "/CourseManagement/GetCourseDashboard",
                        type: "GET",
                        dataType: "json",
                        success: function (res) {
                            hideLoader();
                            const data = extractObject(res) || {};

                            const totalCourses = data.TotalCourses ?? data.totalCourses ?? 0;
                            const totalBatches = data.TotalBatches ?? data.totalBatches ?? 0;

                            const activeParticipantsCount = enrollList.length > 0 ? activeParticipants.length : (data.TotalParticipants ?? 0);

                            const totalCollection = data.TotalCollected ?? data.totalCollected ?? data.TotalPaid ?? 0;
                            const totalRefund = data.TotalRefund ?? data.totalRefund ?? 0;
                            const totalExpense = data.TotalExpense ?? data.totalExpense ?? 0;
                            const officialPaid = data.TotalOfficialPaid ?? data.totalOfficialPaid ?? 0;

                            let activeDueTotal = 0;
                            if (enrollList.length > 0) {
                                activeParticipants.forEach(e => {
                                    const fee = isSpecialConsideration(e) ? 0 : (e.TotalCourseFee ?? e.CourseFee ?? e.TotalFee ?? 0);
                                    let paid = e.TotalPaid ?? e.PaidAmount ?? e.Paid ?? 0;
                                    if ((paid === 0 || paid === undefined || paid === null) && Array.isArray(e.Payments) && e.Payments.length > 0) {
                                        paid = e.Payments.reduce((s, p) => s + (p.Amount || 0), 0);
                                    }
                                    activeDueTotal += Math.max(0, fee - paid);
                                });
                            } else {
                                activeDueTotal = data.TotalDue ?? 0;
                            }

                            let netIncome = data.NetBalance ?? data.NetCourseIncome ?? (totalCollection - totalRefund - totalExpense - officialPaid);

                            $("#dash_TotalCourses").text(totalCourses);
                            $("#dash_TotalBatches").text(totalBatches);
                            $("#dash_TotalParticipants").text(activeParticipantsCount);
                            $("#dash_TotalCollection").text(formatMoney(totalCollection));
                            $("#dash_TotalDue").text(formatMoney(activeDueTotal));
                            $("#dash_TotalRefund").text(formatMoney(totalRefund));
                            $("#dash_TotalExpense").text(formatMoney(totalExpense));
                            $("#dash_NetCourseIncome").text(formatMoney(netIncome));
                        },
                        error: handleAjaxError
                    });

                    // 2. Segment Summary Table
                    $.ajax({
                        url: _BaseURL + "/CourseManagement/GetCourseSummaryBySegment",
                        type: "GET",
                        dataType: "json",
                        success: function (res) {
                            const list = extractList(res);
                            const regularList = list.filter(item => {
                                const cName = item.CourseName || item.courseName || item.Name || item.name || '';
                                return !cName.toUpperCase().includes('OFFICIAL') && !cName.toUpperCase().includes('OFFICAL');
                            });

                            const html = buildSegmentRowsHtml(regularList, enrollList, enrollList.length > 0, "No segment data recorded yet.", expenseList, false);
                            $("#dash_SegmentTable tbody").html(html);
                        }
                    });

                    // 3. Load Officials from CourseOfficial table
                    fetchAllPaginated(_BaseURL + "/CourseManagement/GetAllCourseOfficial?pageNumber=1&pageSize=10000", function (offList) {
                        renderOfficialsTable(offList, "#dash_OfficialsTable tbody", "#dash_OfficialsSection", expenseList);
                    }, function () {
                        $("#dash_OfficialsSection").hide();
                    });
                }
            }, handleAjaxError);
        }
    }

    // ==========================================
    // 2. COURSES PAGE
    // ==========================================
    if (controller_name === "coursemanagement" && action_name === "courses") {
        let currentPage = 1;
        const pageSize = 10;

        loadCourses(currentPage);

        $("#btnAddNewCourse").on("click", function () {
            resetCourseModal();
            $("#courseModal").modal("show");
        });

        $("#btnFilterCourse").on("click", function () {
            currentPage = 1;
            loadCourses(currentPage);
        });

        $("#btnResetCourse").on("click", function () {
            $("#course_Search").val("");
            $("#course_StatusFilter").val("");
            currentPage = 1;
            loadCourses(currentPage);
        });

        $("#btnSaveCourse").on("click", function () {
            saveCourse();
        });

        function loadCourses(page) {
            showLoader();
            const search = $("#course_Search").val();
            const isActive = $("#course_StatusFilter").val();
            let url = `${_BaseURL}/CourseManagement/GetAllCourse?pageNumber=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}`;
            if (isActive !== "") url += `&isActive=${isActive}`;

            $.ajax({
                url: url,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const list = extractList(res);
                    const totalRecords = res.TotalItem || res.TotalRecords || res.totalRecords || list.length;
                    bindCourseTable(list, page, totalRecords);
                },
                error: handleAjaxError
            });
        }

        function bindCourseTable(list, page, totalRecords) {
            const $tbody = $("#tbl_Courses tbody");
            $tbody.empty();

            if (list.length === 0) {
                $tbody.html('<tr><td colspan="6" class="text-center py-4 text-muted">No courses found.</td></tr>');
                $("#courseRecordInfo").text("Showing 0 records");
                $("#coursePagination").empty();
                return;
            }

            let html = "";
            const startIndex = (page - 1) * pageSize;

            list.forEach((item, index) => {
                const statusBadge = item.IsActive
                    ? '<span class="badge bg-success">Active</span>'
                    : '<span class="badge bg-secondary">Inactive</span>';

                html += `
                    <tr>
                        <td>${startIndex + index + 1}</td>
                        <td><span class="badge bg-light text-dark border font-monospace">${item.CourseCode}</span></td>
                        <td class="font-weight-bold text-dark">${item.CourseName}</td>
                        <td class="text-muted small">${item.Description || '-'}</td>
                        <td class="text-center">${statusBadge}</td>
                        <td class="text-center">
                            <button type="button" class="btn btn-sm btn-outline-primary btnEditCourse me-1" data-id="${item.CourseId}" title="Edit Course">
                                <i class="fa fa-pencil"></i>
                            </button>
                            <button type="button" class="btn btn-sm ${item.IsActive ? 'btn-outline-danger' : 'btn-outline-success'} btnToggleCourse" data-id="${item.CourseId}" data-active="${item.IsActive}" title="${item.IsActive ? 'Deactivate' : 'Activate'}">
                                <i class="fa ${item.IsActive ? 'fa-ban' : 'fa-check'}"></i>
                            </button>
                        </td>
                    </tr>
                `;
            });

            $tbody.html(html);
            $("#courseRecordInfo").text(`Showing ${startIndex + 1} to ${Math.min(startIndex + pageSize, totalRecords)} of ${totalRecords} entries`);

            renderPaginationLocal("#coursePagination", page, totalRecords, pageSize, function (newPage) {
                currentPage = newPage;
                loadCourses(currentPage);
            });

            $(".btnEditCourse").off("click").on("click", function () {
                const id = $(this).data("id");
                editCourse(id);
            });

            $(".btnToggleCourse").off("click").on("click", function () {
                const id = $(this).data("id");
                const currentActive = $(this).data("active");
                toggleCourseStatus(id, !currentActive);
            });
        }

        function resetCourseModal() {
            $("#hdn_CourseId").val("0");
            $("#txt_CourseCode").val("");
            $("#txt_CourseName").val("");
            $("#txt_CourseDescription").val("");
            $("#chk_CourseIsActive").prop("checked", true);
            $("#courseModalTitle").html('<i class="fa fa-plus-circle"></i> Add Course');
        }

        function editCourse(id) {
            showLoader();
            $.ajax({
                url: `${_BaseURL}/CourseManagement/GetCourseById?id=${id}`,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const c = extractObject(res);
                    if (c) {
                        $("#hdn_CourseId").val(c.CourseId);
                        $("#txt_CourseCode").val(c.CourseCode);
                        $("#txt_CourseName").val(c.CourseName);
                        $("#txt_CourseDescription").val(c.Description);
                        $("#chk_CourseIsActive").prop("checked", c.IsActive === true);
                        $("#courseModalTitle").html('<i class="fa fa-pencil"></i> Edit Course');
                        $("#courseModal").modal("show");
                    } else {
                        toastr.warning("Could not load course details.", "Warning");
                    }
                },
                error: handleAjaxError
            });
        }

        function saveCourse() {
            const courseId = parseInt($("#hdn_CourseId").val()) || 0;
            const code = $("#txt_CourseCode").val().trim();
            const name = $("#txt_CourseName").val().trim();
            const desc = $("#txt_CourseDescription").val().trim();
            const isActive = $("#chk_CourseIsActive").is(":checked");

            if (!code || !name) {
                toastr.warning("Course Code and Course Name are required.", "Validation Error");
                return;
            }

            const dto = {
                CourseId: courseId,
                CourseCode: code,
                CourseName: name,
                Description: desc,
                IsActive: isActive
            };

            const isEdit = courseId > 0;
            const endpoint = isEdit ? "/CourseManagement/UpdateCourse" : "/CourseManagement/CreateCourse";

            showLoader();
            $.ajax({
                url: _BaseURL + endpoint,
                type: "POST",
                contentType: "application/json",
                data: JSON.stringify(dto),
                success: function (res) {
                    hideLoader();
                    if (isSuccessResponse(res)) {
                        toastr.success(isEdit ? "Course updated successfully!" : "Course created successfully!", "Success");
                        $("#courseModal").modal("hide");
                        loadCourses(currentPage);
                    } else {
                        toastr.error(getApiErrorMessage(res, "Operation failed."), "Error");
                    }
                },
                error: handleAjaxError
            });
        }

        function toggleCourseStatus(id, newStatus) {
            Swal.fire({
                title: "Are you sure?",
                text: `You want to ${newStatus ? 'activate' : 'deactivate'} this course?`,
                icon: "warning",
                showCancelButton: true,
                confirmButtonColor: newStatus ? "#28a745" : "#dc3545",
                confirmButtonText: `Yes, ${newStatus ? 'Activate' : 'Deactivate'}`
            }).then((result) => {
                if (result.isConfirmed) {
                    showLoader();
                    $.ajax({
                        url: `${_BaseURL}/CourseManagement/GetCourseById?id=${id}`,
                        type: "GET",
                        dataType: "json",
                        success: function (res) {
                            const dto = extractObject(res);
                            if (dto) {
                                dto.IsActive = newStatus;
                                $.ajax({
                                    url: _BaseURL + "/CourseManagement/UpdateCourse",
                                    type: "POST",
                                    contentType: "application/json",
                                    data: JSON.stringify(dto),
                                    success: function (updateRes) {
                                        hideLoader();
                                        if (isSuccessResponse(updateRes)) {
                                            toastr.success(`Course ${newStatus ? 'activated' : 'deactivated'} successfully!`, "Updated");
                                            loadCourses(currentPage);
                                        }
                                    },
                                    error: handleAjaxError
                                });
                            }
                        }
                    });
                }
            });
        }
    }

    // ==========================================
    // 3. COURSE BATCHES PAGE
    // ==========================================
    if (controller_name === "coursemanagement" && action_name === "coursebatches") {
        let currentPage = 1;
        const pageSize = 10;

        loadCourseDropdowns(["#batch_FilterCourse", "#ddl_BatchCourse"]);
        loadBatches(currentPage);

        $("#btnAddNewBatch").on("click", function () {
            resetBatchModal();
            $("#batchModal").modal("show");
        });

        $("#btnFilterBatch").on("click", function () {
            currentPage = 1;
            loadBatches(currentPage);
        });

        $("#btnResetBatch").on("click", function () {
            $("#batch_FilterCourse").val("");
            $("#batch_FilterYear").val("");
            $("#batch_FilterStatus").val("");
            $("#batch_Search").val("");
            currentPage = 1;
            loadBatches(currentPage);
        });

        $("#btnSaveBatch").on("click", function () {
            saveBatch();
        });

        function loadBatches(page) {
            showLoader();
            const courseId = $("#batch_FilterCourse").val();
            const year = $("#batch_FilterYear").val();
            const isActive = $("#batch_FilterStatus").val();
            const search = $("#batch_Search").val();

            let url = `${_BaseURL}/CourseManagement/GetAllCourseBatch?pageNumber=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}`;
            if (courseId) url += `&courseId=${courseId}`;
            if (year) url += `&year=${year}`;
            if (isActive !== "") url += `&isActive=${isActive}`;

            $.ajax({
                url: url,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const list = extractList(res);
                    const totalRecords = res.TotalItem || res.TotalRecords || res.totalRecords || list.length;
                    bindBatchTable(list, page, totalRecords);
                },
                error: handleAjaxError
            });
        }

        function bindBatchTable(list, page, totalRecords) {
            const $tbody = $("#tbl_CourseBatches tbody");
            $tbody.empty();

            if (list.length === 0) {
                $tbody.html('<tr><td colspan="10" class="text-center py-4 text-muted">No course batches found.</td></tr>');
                $("#batchRecordInfo").text("Showing 0 records");
                $("#batchPagination").empty();
                return;
            }

            let html = "";
            const startIndex = (page - 1) * pageSize;

            list.forEach((item, index) => {
                const statusBadge = item.IsActive
                    ? '<span class="badge bg-success">Active</span>'
                    : '<span class="badge bg-secondary">Inactive</span>';

                html += `
                    <tr>
                        <td>${startIndex + index + 1}</td>
                        <td class="font-weight-bold text-dark">${item.CourseName || 'N/A'}</td>
                        <td><span class="badge bg-primary">${item.CourseYear}</span></td>
                        <td>${formatDateDisplay(item.CourseStartDate)}</td>
                        <td>${formatDateDisplay(item.CourseEndDate)}</td>
                        <td class="text-end font-weight-bold text-success">${formatMoney(item.TotalCourseFee)}</td>
                        <td class="text-end text-info">${formatMoney(item.AdvanceAmount)}</td>
                        <td class="text-end text-warning">${formatMoney(item.CancellationRetentionAmount)}</td>
                        <td class="text-center">${statusBadge}</td>
                        <td class="text-center">
                            <button type="button" class="btn btn-sm btn-outline-primary btnEditBatch" data-id="${item.CourseBatchId}" title="Edit Batch">
                                <i class="fa fa-pencil"></i>
                            </button>
                        </td>
                    </tr>
                `;
            });

            $tbody.html(html);
            $("#batchRecordInfo").text(`Showing ${startIndex + 1} to ${Math.min(startIndex + pageSize, totalRecords)} of ${totalRecords} entries`);

            renderPaginationLocal("#batchPagination", page, totalRecords, pageSize, function (newPage) {
                currentPage = newPage;
                loadBatches(currentPage);
            });

            $(".btnEditBatch").off("click").on("click", function () {
                const id = $(this).data("id");
                editBatch(id);
            });
        }

        function resetBatchModal() {
            $("#hdn_CourseBatchId").val("0");
            $("#ddl_BatchCourse").val("");
            $("#txt_BatchYear").val(new Date().getFullYear());
            $("#txt_BatchStartDate").val("");
            $("#txt_BatchEndDate").val("");
            $("#txt_TotalCourseFee").val("");
            $("#txt_AdvanceAmount").val("");
            $("#txt_CancellationRetention").val("");
            $("#chk_BatchIsActive").prop("checked", true);
            $("#batchModalTitle").html('<i class="fa fa-plus-circle"></i> Add Course Batch');
        }

        function editBatch(id) {
            showLoader();
            $.ajax({
                url: `${_BaseURL}/CourseManagement/GetCourseBatchById?id=${id}`,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const b = extractObject(res);
                    if (b) {
                        $("#hdn_CourseBatchId").val(b.CourseBatchId);
                        $("#ddl_BatchCourse").val(b.CourseId);
                        $("#txt_BatchYear").val(b.CourseYear);
                        $("#txt_BatchStartDate").val(b.CourseStartDate ? b.CourseStartDate.substring(0, 10) : "");
                        $("#txt_BatchEndDate").val(b.CourseEndDate ? b.CourseEndDate.substring(0, 10) : "");
                        $("#txt_TotalCourseFee").val(b.TotalCourseFee);
                        $("#txt_AdvanceAmount").val(b.AdvanceAmount);
                        $("#txt_CancellationRetention").val(b.CancellationRetentionAmount);
                        $("#chk_BatchIsActive").prop("checked", b.IsActive === true);
                        $("#batchModalTitle").html('<i class="fa fa-pencil"></i> Edit Course Batch');
                        $("#batchModal").modal("show");
                    } else {
                        toastr.warning("Could not load batch details.", "Warning");
                    }
                },
                error: handleAjaxError
            });
        }

        function saveBatch() {
            const batchId = parseInt($("#hdn_CourseBatchId").val()) || 0;
            const courseId = parseInt($("#ddl_BatchCourse").val()) || 0;
            const year = parseInt($("#txt_BatchYear").val()) || 0;
            const startDate = $("#txt_BatchStartDate").val();
            const endDate = $("#txt_BatchEndDate").val();
            const totalFee = parseFloat($("#txt_TotalCourseFee").val()) || 0;
            const advance = parseFloat($("#txt_AdvanceAmount").val()) || 0;
            const retention = parseFloat($("#txt_CancellationRetention").val()) || 0;
            const isActive = $("#chk_BatchIsActive").is(":checked");

            if (!courseId || !year || !startDate || !endDate || totalFee <= 0) {
                toastr.warning("Please fill in all required batch details with valid fee amount.", "Validation Error");
                return;
            }

            const dto = {
                CourseBatchId: batchId,
                CourseId: courseId,
                CourseYear: year,
                CourseStartDate: startDate,
                CourseEndDate: endDate,
                TotalCourseFee: totalFee,
                AdvanceAmount: advance,
                CancellationRetentionAmount: retention,
                IsActive: isActive
            };

            const isEdit = batchId > 0;
            const endpoint = isEdit ? "/CourseManagement/UpdateCourseBatch" : "/CourseManagement/CreateCourseBatch";

            showLoader();
            $.ajax({
                url: _BaseURL + endpoint,
                type: "POST",
                contentType: "application/json",
                data: JSON.stringify(dto),
                success: function (res) {
                    hideLoader();
                    if (isSuccessResponse(res)) {
                        toastr.success(isEdit ? "Batch updated successfully!" : "Batch created successfully!", "Success");
                        $("#batchModal").modal("hide");
                        loadBatches(currentPage);
                    } else {
                        toastr.error(getApiErrorMessage(res, "Operation failed."), "Error");
                    }
                },
                error: handleAjaxError
            });
        }
    }

    // ==========================================
    // 4. PARTICIPANTS / ENROLLMENT PAGE & OFFICIALS PAGE
    // ==========================================
    if (controller_name === "coursemanagement" && (action_name === "participants" || action_name === "officials")) {
        let currentPage = 1;
        const pageSize = 10;
        let currentParticipantsFilteredList = [];

        function updateExportExcelButtonState() {
            const $btn = $("#btnExportParticipantsExcel");
            if ($btn.length === 0) return;
            const hasCourse = !!($("#enroll_FilterCourse").val() || "").toString().trim();
            $btn.prop("disabled", !hasCourse);
            $btn.attr("title", hasCourse ? "Download filtered participants Excel" : "Select a course in filter to download Excel");
        }

        function buildEnrollmentRowData(item) {
            const rawStatus = (item.EnrollmentStatus || item.Status || "REGISTERED").toString().trim().toUpperCase();
            const isCancelled = rawStatus === "CANCELLED" || rawStatus === "CANCELED";
            const isSpecial = isSpecialConsideration(rawStatus);
            const normalizedStatus = isSpecial ? "SPECIAL_CONSIDERATION" : rawStatus;
            const regNo = item.RegistrationNumber || ('REG-#' + (item.CourseEnrollmentId || item.EnrollmentId));
            const participantName = item.ParticipantName || item.FullName || item.Name || item.Person?.FullName || item.Person?.Name || item.Person?.ParticipantName || item.person?.FullName || item.person?.Name || '-';
            const dobVal = item.DateOfBirth || item.dateOfBirth || item.Person?.DateOfBirth || item.person?.DateOfBirth || '';
            const explicitAge = item.Age ?? item.age ?? item.Person?.Age ?? item.person?.Age;
            const ageYears = calculateAge(dobVal, explicitAge);
            const ageSortVal = (ageYears !== "" && !isNaN(Number(ageYears))) ? Number(ageYears) : Number.MAX_SAFE_INTEGER;
            let dobTime = null;
            if (dobVal) {
                const rawDob = dobVal.toString().trim();
                if (rawDob && !rawDob.startsWith("0001")) {
                    const dt = new Date(rawDob);
                    if (!isNaN(dt.getTime()) && dt.getFullYear() >= 1900) {
                        dobTime = dt.getTime();
                    }
                }
            }
            const ageText = ageYears !== "" ? `${ageYears} yrs` : '-';
            const rawGender = (item.Gender || item.gender || item.Person?.Gender || item.person?.Gender || "").toString().trim().toUpperCase();
            const genderDisplay = (rawGender === "M" || rawGender === "MALE") ? "Male"
                : (rawGender === "F" || rawGender === "FEMALE") ? "Female"
                : (rawGender === "O" || rawGender === "OTHER") ? "Other"
                : (rawGender || "-");
            const phone = item.Phone || item.PhoneNumber || item.Person?.Phone || item.Person?.PhoneNumber || item.person?.Phone || item.person?.PhoneNumber || '-';
            const email = item.Email || item.Person?.Email || item.person?.Email || '';
            const courseName = item.CourseName || item.Course?.CourseName || item.BatchName || '-';
            const courseYear = item.CourseYear || item.Year || item.BatchYear || '-';

            const rawCourseFee = parseFloat(item.TotalCourseFee ?? item.CourseFee ?? item.TotalFee ?? item.Course?.TotalCourseFee ?? item.CourseBatch?.Fee ?? 0) || 0;
            const totalCourseFee = isSpecial ? 0 : rawCourseFee;
            let totalPaid = parseFloat(item.TotalPaid ?? item.PaidAmount ?? item.Paid ?? 0) || 0;
            if (totalPaid === 0 && Array.isArray(item.Payments) && item.Payments.length > 0) {
                totalPaid = item.Payments.reduce((sum, p) => sum + (parseFloat(p.Amount) || 0), 0);
            }
            const totalDue = (isCancelled || isSpecial)
                ? 0
                : (item.TotalDue !== undefined && item.TotalDue !== null ? (parseFloat(item.TotalDue) || 0) : Math.max(0, totalCourseFee - totalPaid));

            let computedPaymentStatus = (item.PaymentStatus || item.paymentStatus || "").toString().toUpperCase();
            if (isCancelled) {
                computedPaymentStatus = "CANCELLED";
            } else if (isSpecial) {
                computedPaymentStatus = "FREE";
            } else if (!computedPaymentStatus || computedPaymentStatus === "PENDING") {
                if (totalCourseFee > 0 && totalDue <= 0 && totalPaid >= totalCourseFee) {
                    computedPaymentStatus = "COMPLETED";
                } else if (totalPaid > 0 && totalDue > 0) {
                    computedPaymentStatus = "PARTIAL";
                } else {
                    computedPaymentStatus = "PENDING";
                }
            } else if (totalCourseFee > 0 && totalDue <= 0 && totalPaid >= totalCourseFee) {
                computedPaymentStatus = "COMPLETED";
            }

            return {
                isCancelled,
                isSpecial,
                normalizedStatus,
                computedPaymentStatus,
                regNo,
                participantName,
                ageSortVal,
                dobTime,
                ageText,
                genderDisplay,
                phone,
                email,
                courseName,
                courseYear,
                totalCourseFee,
                totalPaid,
                totalDue
            };
        }

        loadCourseDropdowns(["#enroll_FilterCourse"], function (courseList) {
            if (action_name === "officials") {
                if (courseList && courseList.length > 0) {
                    const firstId = courseList[0].CourseId || courseList[0].Id || courseList[0].id || 5;
                    $("#enroll_FilterCourse").val(firstId);
                } else {
                    $("#enroll_FilterCourse").val("5");
                }
            }
            updateExportExcelButtonState();
            loadEnrollments(currentPage);
        });
        loadBatchDropdowns(["#ddl_EnrollBatch"]);
        populateAllReceiverDropdowns();

        $("#btnAddNewEnrollment").on("click", function () {
            resetEnrollmentModal();
            $("#enrollModal").modal("show");
        });

        $("#btnFilterEnrollment").on("click", function () {
            currentPage = 1;
            loadEnrollments(currentPage);
        });

        $("#enroll_FilterCourse, #enroll_FilterYear, #enroll_FilterStatus, #enroll_FilterPaymentStatus, #enroll_FilterGender, #enroll_FilterFoodHabit, #enroll_FilterFormSubmitted").on("change", function () {
            updateExportExcelButtonState();
            currentPage = 1;
            loadEnrollments(currentPage);
        });

        $("#btnExportParticipantsExcel").off("click").on("click", function () {
            const selectedCourseId = ($("#enroll_FilterCourse").val() || "").toString().trim();
            if (!selectedCourseId) {
                toastr.warning("Please select a course from the filter first to download Excel.", "Course Required");
                return;
            }
            if (!currentParticipantsFilteredList || currentParticipantsFilteredList.length === 0) {
                toastr.warning("No participant records found to export for the selected filters.", "No Data");
                return;
            }

            const selectedCourseName = ($("#enroll_FilterCourse option:selected").text() || "Course").trim();
            const year = ($("#enroll_FilterYear").val() || "").toString().trim();

            const rows = currentParticipantsFilteredList
                .map(item => buildEnrollmentRowData(item))
                .sort((a, b) => {
                    if (a.ageSortVal !== b.ageSortVal) {
                        return a.ageSortVal - b.ageSortVal;
                    }
                    if (a.dobTime !== null && b.dobTime !== null && a.dobTime !== b.dobTime) {
                        return b.dobTime - a.dobTime;
                    }
                    return (a.participantName || "").localeCompare(b.participantName || "");
                })
                .map(d => {
                    const phoneEmail = (d.phone && d.phone !== "-")
                        ? (d.email ? `${d.phone} / ${d.email}` : d.phone)
                        : (d.email || "-");
                    const courseDisplay = (d.courseYear && d.courseYear !== "-")
                        ? `${d.courseName} (${d.courseYear})`
                        : d.courseName;
                    return {
                        RegNo: d.regNo,
                        ParticipantName: d.participantName,
                        AgeGender: `${d.ageText} / ${d.genderDisplay}`,
                        PhoneEmail: phoneEmail,
                        Course: courseDisplay,
                        Fee: d.totalCourseFee,
                        Paid: d.totalPaid,
                        Due: d.totalDue,
                        IsCancelled: d.isCancelled,
                        Status: d.normalizedStatus
                    };
                });

            const $btn = $(this);
            const origHtml = $btn.html();
            $btn.prop("disabled", true).html('<i class="fa fa-spinner fa-spin me-1"></i> Exporting...');

            fetch(_BaseURL + "/CourseManagement/ExportParticipantsExcel", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    CourseName: selectedCourseName,
                    Year: year || null,
                    Rows: rows
                })
            })
            .then(function (res) {
                if (!res.ok) throw new Error("Failed to export Excel (Status " + res.status + ")");
                const disp = res.headers.get("Content-Disposition") || "";
                const match = disp.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/i);
                const downloadName = match && match[1]
                    ? match[1].replace(/['"]/g, "").trim()
                    : `Participants_${selectedCourseName.replace(/[^a-zA-Z0-9]+/g, "_")}.xlsx`;
                return res.blob().then(blob => ({ blob, downloadName }));
            })
            .then(function ({ blob, downloadName }) {
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = downloadName;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
                toastr.success("Participants Excel downloaded!", "Success");
            })
            .catch(function (err) {
                toastr.error(err.message || "Failed to download Excel.", "Export Error");
            })
            .finally(function () {
                updateExportExcelButtonState();
                $btn.html(origHtml);
            });
        });

        $("#enroll_Search").on("keypress", function (e) {
            if (e.which === 13) {
                e.preventDefault();
                currentPage = 1;
                loadEnrollments(currentPage);
            }
        });

        $("#btnResetEnrollment").on("click", function () {
            if (action_name === "officials") {
                const optVal = $("#enroll_FilterCourse option:not([value='']):first").val() || "5";
                $("#enroll_FilterCourse").val(optVal);
            } else {
                $("#enroll_FilterCourse").val("");
            }
            $("#enroll_FilterYear").val("");
            $("#enroll_FilterStatus").val("");
            $("#enroll_FilterPaymentStatus").val("");
            $("#enroll_FilterGender").val("");
            $("#enroll_FilterFoodHabit").val("");
            $("#enroll_Search").val("");
            $("#enroll_DateFrom").val("");
            $("#enroll_DateTo").val("");
            $("#enroll_FilterFormSubmitted").val("");
            updateExportExcelButtonState();
            currentPage = 1;
            loadEnrollments(currentPage);
        });

        $("#btnSaveEnrollment").on("click", function () {
            saveEnrollment();
        });

        $("#ddl_EnrollStatus").on("change", function () {
            const val = $(this).val();
            const existingPaymentId = parseInt($("#hdn_PaymentId").val()) || 0;
            if (isSpecialConsideration(val)) {
                if (existingPaymentId === 0) {
                    $("#txt_InitialPaymentAmount").val("");
                    $(".paymentUpdatediv").find("input, select, textarea, button").prop("disabled", true);
                }
            } else if (existingPaymentId === 0) {
                $(".paymentUpdatediv").find("input, select, textarea, button").prop("disabled", false);
            }
        });

        $("#txt_InitialPaymentAmount").on("input change", function () {
            const raw = $(this).val();
            const amt = raw !== null && raw !== undefined && raw !== "" 
                ? parseFloat(raw.toString().replace(/,/g, '').trim()) || 0 
                : 0;
            const currentStatus = ($("#ddl_EnrollStatus").val() || "").toUpperCase();
            if (isSpecialConsideration(currentStatus)) {
                return;
            }
            const enrollId = parseInt($("#hdn_EnrollmentId").val()) || 0;

            if (amt > 0) {
                if (currentStatus === "REGISTERED" || enrollId === 0) {
                    $("#ddl_EnrollStatus").val("CONFIRMED");
                }
            } else {
                if (currentStatus === "CONFIRMED" && (enrollId === 0 || $("#hdn_OriginalEnrollStatus").val() === "REGISTERED")) {
                    $("#ddl_EnrollStatus").val("REGISTERED");
                }
            }
        });

        $("#btnSubmitPayment").on("click", function () {
            submitPayment();
        });

        function loadEnrollments(page) {
            showLoader();
            let courseId = $("#enroll_FilterCourse").val();
            const year = $("#enroll_FilterYear").val();
            const status = $("#enroll_FilterStatus").val();
            const paymentStatus = $("#enroll_FilterPaymentStatus").val();
            const search = $("#enroll_Search").val();
            const dateFrom = $("#enroll_DateFrom").val();
            const dateTo = $("#enroll_DateTo").val();
            const formSubmitted = $("#enroll_FilterFormSubmitted").val();

            if (action_name === "officials" && !courseId) {
                const optVal = $("#enroll_FilterCourse option:not([value='']):first").val();
                courseId = optVal || 5;
            }

            const fetchPageNum = (action_name === "participants" || action_name === "officials") ? 1 : page;
            const fetchPageSize = (action_name === "participants" || action_name === "officials") ? 10000 : pageSize;
            let url = `${_BaseURL}/CourseManagement/GetAllEnrollment?pageNumber=${fetchPageNum}&pageSize=${fetchPageSize}&search=${encodeURIComponent(search)}`;
            if (courseId) url += `&courseId=${courseId}`;
            if (year) url += `&year=${year}`;
            if (status) url += `&status=${encodeURIComponent(status)}`;
            if (paymentStatus) url += `&paymentStatus=${encodeURIComponent(paymentStatus)}`;
            if (formSubmitted !== "") url += `&formSubmitted=${formSubmitted}`;
            if (dateFrom) url += `&dateFrom=${dateFrom}`;
            if (dateTo) url += `&dateTo=${dateTo}`;

            if (action_name === "participants" || action_name === "officials") {
                fetchAllPaginated(url, function (list) {
                    hideLoader();
                    bindEnrollmentTable(list, page, list.length);
                }, handleAjaxError);
            } else {
                $.ajax({
                    url: url,
                    type: "GET",
                    dataType: "json",
                    success: function (res) {
                        hideLoader();
                        const list = extractList(res);
                        const totalRecords = res.TotalItem || res.TotalRecords || res.totalRecords || list.length;
                        bindEnrollmentTable(list, page, totalRecords);
                    },
                    error: handleAjaxError
                });
            }
        }

        function isOfficialCourseItem(item) {
            if (!item) return false;
            const cId = parseInt(item.CourseId || item.Course?.CourseId || item.CourseBatch?.CourseId || 0);
            if (cId === 5) return true;
            const name = (item.CourseName || item.Course?.CourseName || item.BatchName || item.CourseBatch?.CourseName || item.CourseBatch?.Course?.CourseName || item.CourseCode || item.Course?.CourseCode || '').toString().toUpperCase();
            return name.includes("OFFICIAL") || name.includes("OFFICAL");
        }

        function bindEnrollmentTable(list, page, totalRecords) {
            const $tbody = $("#tbl_Enrollments tbody");
            $tbody.empty();

            let filteredList = list;
            if (action_name === "participants") {
                filteredList = list.filter(item => !isOfficialCourseItem(item));
            } else if (action_name === "officials") {
                filteredList = list.filter(item => isOfficialCourseItem(item));
                if (filteredList.length === 0 && list.length > 0) {
                    filteredList = list;
                }
            }

            const filterYear = ($("#enroll_FilterYear").val() || "").toString().trim();
            const filterStatus = ($("#enroll_FilterStatus").val() || "").toString().trim().toUpperCase();
            const filterPaymentStatus = ($("#enroll_FilterPaymentStatus").val() || "").toString().trim().toUpperCase();
            const filterGender = ($("#enroll_FilterGender").val() || "").toString().trim().toUpperCase();
            const filterFoodHabit = ($("#enroll_FilterFoodHabit").val() || "").toString().trim().toUpperCase();

            if (filterYear) {
                filteredList = filteredList.filter(item => {
                    const itemYear = (item.CourseYear || item.Year || item.BatchYear || "").toString().trim();
                    return itemYear === filterYear;
                });
            }

            if (filterStatus) {
                filteredList = filteredList.filter(item => {
                    return buildEnrollmentRowData(item).normalizedStatus === filterStatus;
                });
            }

            if (filterPaymentStatus) {
                filteredList = filteredList.filter(item => {
                    return buildEnrollmentRowData(item).computedPaymentStatus === filterPaymentStatus;
                });
            }

            if (filterGender) {
                filteredList = filteredList.filter(item => {
                    const rawG = (item.Gender || item.gender || item.Person?.Gender || item.person?.Gender || "").toString().trim().toUpperCase();
                    const normG = (rawG === "M" || rawG === "MALE") ? "MALE"
                                : (rawG === "F" || rawG === "FEMALE") ? "FEMALE"
                                : (rawG === "O" || rawG === "OTHER") ? "OTHER"
                                : rawG;
                    return normG === filterGender;
                });
            }

            if (filterFoodHabit) {
                filteredList = filteredList.filter(item => {
                    const rawF = (item.FoodHabit || item.foodHabit || item.Person?.FoodHabit || item.person?.FoodHabit || "").toString().trim().toUpperCase().replace(/[\s_]+/g, "-");
                    const normF = (rawF === "NON-VEG" || rawF === "NONVEG") ? "NON-VEG"
                                : (rawF === "VEG" || rawF === "VEGETARIAN") ? "VEG"
                                : rawF;
                    return normF === filterFoodHabit;
                });
            }

            currentParticipantsFilteredList = filteredList;
            const isParticipantsPage = action_name === "participants";
            if (filteredList.length === 0) {
                $tbody.html(`<tr><td colspan="${isParticipantsPage ? 12 : 11}" class="text-center py-4 text-muted">No enrollments found.</td></tr>`);
                $("#enrollRecordInfo").text("Showing 0 records");
                $("#enrollPagination").empty();
                return;
            }

            const effectiveTotalRecords = (action_name === "participants" || action_name === "officials") ? filteredList.length : totalRecords;
            const startIndex = (page - 1) * pageSize;
            const pageItems = (action_name === "participants" || action_name === "officials") ? filteredList.slice(startIndex, startIndex + pageSize) : filteredList;

            let html = "";

            pageItems.forEach((item) => {
                const rowData = buildEnrollmentRowData(item);
                const isCancelled = rowData.isCancelled;
                const isSpecial = rowData.isSpecial;
                const participantName = rowData.participantName;
                const ageText = rowData.ageText;
                const genderDisplay = rowData.genderDisplay;
                const phone = rowData.phone;
                const email = rowData.email;
                const courseName = rowData.courseName;
                const courseYear = rowData.courseYear;

                const totalCourseFee = rowData.totalCourseFee;
                const totalPaid = rowData.totalPaid;
                const totalDue = rowData.totalDue;
                const computedPaymentStatus = rowData.computedPaymentStatus;

                let statusClass = "bg-primary";
                let statusBadgeStyle = "";
                let statusDisplayText = rowData.normalizedStatus;
                if (rowData.normalizedStatus === "CONFIRMED") statusClass = "bg-success";
                else if (isCancelled) statusClass = "bg-danger";
                else if (rowData.normalizedStatus === "WAITING") statusClass = "bg-warning text-dark";
                else if (isSpecial) {
                    statusClass = "";
                    statusBadgeStyle = 'background-color: #7c3aed; color: #ffffff;';
                    statusDisplayText = "SPECIAL CONSIDERATION";
                }

                let payClass = "bg-secondary";
                if (computedPaymentStatus === "COMPLETED") payClass = "bg-success";
                else if (computedPaymentStatus === "FREE") payClass = "bg-info text-dark";
                else if (computedPaymentStatus === "PARTIAL") payClass = "bg-warning text-dark";
                else if (computedPaymentStatus === "CANCELLED") payClass = "bg-danger";

                const rowClass = isCancelled ? "cancelled-row" : "";
                const rowStyle = isCancelled ? "background-color: #fef2f2 !important;" : "";

                html += `
                    <tr class="${rowClass}" style="${rowStyle}">
                        <td><span class="badge bg-light text-dark border font-monospace">${item.RegistrationNumber || 'REG-#' + (item.CourseEnrollmentId || item.EnrollmentId)}</span></td>
                        <td class="font-weight-bold text-dark">${participantName}</td>
                        ${isParticipantsPage ? `<td class="small text-center">${ageText}<br/><span class="text-muted">${genderDisplay}</span></td>` : ''}
                        <td class="small">${phone}<br/><span class="text-muted">${email}</span></td>
                        <td>${courseName}<br/><span class="badge bg-light text-muted border">${courseYear}</span></td>
                        <td>${formatDateDisplay(item.RegistrationDate)}</td>
                        <td class="text-end font-weight-bold">${formatMoney(totalCourseFee)}</td>
                        <td class="text-end text-success font-weight-bold">${formatMoney(totalPaid)}</td>
                        <td class="text-end text-danger font-weight-bold">${formatMoney(totalDue)}</td>
                        <td class="text-center"><span class="badge ${payClass}">${computedPaymentStatus}</span></td>
                        <td class="text-center"><span class="badge ${statusClass}" style="${statusBadgeStyle}">${statusDisplayText}</span></td>
                        <td class="text-center">
                            <div class="btn-group btn-group-sm">
                                <button type="button" class="btn btn-outline-info btnViewEnrollment" data-id="${item.CourseEnrollmentId || item.EnrollmentId}" title="View Profile">
                                    <i class="fa fa-eye"></i>
                                </button>
                                <button type="button" class="btn btn-outline-primary btnEditEnrollment" data-id="${item.CourseEnrollmentId || item.EnrollmentId}" title="Edit Enrollment">
                                    <i class="fa fa-pencil"></i>
                                </button>
                                <button type="button" class="btn btn-outline-dark btnDownloadEnrollmentFormPdf" data-id="${item.CourseEnrollmentId || item.EnrollmentId}" title="Download / Print Registration Form as PDF">
                                    <i class="fa fa-file-pdf-o text-danger"></i>
                                </button>
                                ${!isCancelled && email && email.toString().trim() !== "" && email.toString().trim() !== "-" ? `
                                <button type="button" class="btn btn-outline-warning btnResendEnrollmentEmail" data-id="${item.CourseEnrollmentId || item.EnrollmentId}" data-name="${escapeHtml(participantName)}" data-email="${escapeHtml(email.toString().trim())}" title="Resend Registration Confirmation Email">
                                    <i class="fa fa-envelope"></i>
                                </button>` : ''}
                                ${isCancelled ? `
                                <button type="button" class="btn btn-outline-success btnReconfirmEnrollment" data-id="${item.CourseEnrollmentId || item.EnrollmentId}" data-name="${participantName}" data-refund="${item.TotalRefund ?? 0}" data-fee="${totalCourseFee}" data-paid="${totalPaid}" title="Re-Confirm / Activate Enrollment">
                                    <i class="fa fa-check-circle"></i>
                                </button>` : ''}
                                ${!isCancelled && !isSpecial && totalDue > 0 ? `
                                <button type="button" class="btn btn-outline-success btnAddPaymentModal" data-id="${item.CourseEnrollmentId || item.EnrollmentId}" data-name="${participantName}" data-fee="${totalCourseFee}" data-paid="${totalPaid}" data-due="${totalDue}" title="Add Payment">
                                    <i class="fa fa-money"></i>
                                </button>` : ''}
                                ${!isCancelled ? `
                                <button type="button" class="btn btn-outline-danger btnCancelEnrollment" data-id="${item.CourseEnrollmentId || item.EnrollmentId}" data-name="${participantName}" title="Cancel Enrollment">
                                    <i class="fa fa-times-circle"></i>
                                </button>` : ''}
                            </div>
                        </td>
                    </tr>
                `;
            });

            $tbody.html(html);
            $("#enrollRecordInfo").text(`Showing ${pageItems.length > 0 ? (startIndex + 1) : 0} to ${startIndex + pageItems.length} of ${effectiveTotalRecords} entries`);

            renderPaginationLocal("#enrollPagination", page, effectiveTotalRecords, pageSize, function (newPage) {
                currentPage = newPage;
                loadEnrollments(currentPage);
            });

            $(".btnViewEnrollment").off("click").on("click", function () {
                const id = $(this).data("id");
                viewEnrollmentDetails(id);
            });

            $(".btnEditEnrollment").off("click").on("click", function () {
                const id = $(this).data("id");
                editEnrollment(id);
            });

            $(".btnAddPaymentModal").off("click").on("click", function () {
                const id = $(this).data("id");
                const name = $(this).data("name");
                const fee = $(this).data("fee");
                const paid = $(this).data("paid");
                const due = $(this).data("due");
                openAddPaymentModal(id, name, fee, paid, due);
            });

            $(".btnCancelEnrollment").off("click").on("click", function () {
                const id = $(this).data("id");
                const name = $(this).data("name");
                confirmCancelEnrollment(id, name);
            });

            $(".btnReconfirmEnrollment").off("click").on("click", function () {
                const id = $(this).data("id");
                const name = $(this).data("name");
                const refund = parseFloat($(this).data("refund")) || 0;
                const fee = parseFloat($(this).data("fee")) || 0;
                const paid = parseFloat($(this).data("paid")) || 0;
                quickReconfirmEnrollment(id, name, refund, fee, paid);
            });

            let isResendingEnrollmentEmail = false;
            $(".btnResendEnrollmentEmail").off("click").on("click", function () {
                if (isResendingEnrollmentEmail) return;
                const id = $(this).data("id");
                const name = $(this).data("name") || "Participant";
                const email = ($(this).data("email") || "").toString().trim();

                if (!email) {
                    toastr.warning(`No email address found for ${name}. Please edit the participant profile and add an email address first.`, "Email Missing");
                    return;
                }

                Swal.fire({
                    title: "Resend Confirmation Email?",
                    html: `Do you want to resend the official registration confirmation email to <b>${escapeHtml(name)}</b> (<span class="text-primary">${escapeHtml(email)}</span>)?`,
                    icon: "question",
                    showCancelButton: true,
                    confirmButtonColor: "#0d6efd",
                    cancelButtonColor: "#6c757d",
                    confirmButtonText: '<i class="fa fa-paper-plane"></i> Yes, Resend Mail'
                }).then((result) => {
                    if (result.isConfirmed && !isResendingEnrollmentEmail) {
                        isResendingEnrollmentEmail = true;
                        showLoader();
                        $.ajax({
                            url: `${_BaseURL}/CourseManagement/ResendEnrollmentEmail?id=${id}`,
                            type: "POST",
                            dataType: "json",
                            success: function (res) {
                                hideLoader();
                                if (isSuccessResponse(res)) {
                                    toastr.success(res.Response || `Confirmation email resent to ${email}!`, "Email Sent");
                                } else {
                                    toastr.error(getApiErrorMessage(res, "Failed to resend confirmation email."), "Email Error");
                                }
                            },
                            error: handleAjaxError,
                            complete: function () {
                                isResendingEnrollmentEmail = false;
                            }
                        });
                    }
                });
            });

            $(".btnDownloadEnrollmentFormPdf").off("click").on("click", function () {
                const id = $(this).data("id");
                downloadEnrollmentFormPdf(id);
            });
        }

        function getDaySuffixLocal(day) {
            if (day >= 11 && day <= 13) return day + "th";
            switch (day % 10) {
                case 1: return day + "st";
                case 2: return day + "nd";
                case 3: return day + "rd";
                default: return day + "th";
            }
        }

        function formatOrdinalDate(dateVal, dayOffset, fallbackText) {
            if (!dateVal) return fallbackText;
            const d = new Date(dateVal);
            if (isNaN(d.getTime()) || d.getFullYear() < 2000) return fallbackText;
            if (dayOffset) {
                d.setDate(d.getDate() + dayOffset);
            }
            const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
            return `${getDaySuffixLocal(d.getDate())} ${months[d.getMonth()]} ${d.getFullYear()}`;
        }

        function downloadEnrollmentFormPdf(id) {
            showLoader();
            $.ajax({
                url: `${_BaseURL}/CourseManagement/GetEnrollmentDetails?id=${id}`,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const data = extractObject(res);
                    if (!data) {
                        toastr.warning("Could not load participant details for PDF generation.", "Not Found");
                        return;
                    }

                    const e = data.Enrollment || data.enrollment || data;
                    const p = data.Person || data.person || e.Person || e.person || data;
                    const b = data.Batch || data.batch || e.Batch || e.batch || data.Course || data.course || {};
                    const payments = extractList(data.Payments || e.Payments) || [];

                    const fullName = (p.FullName || p.Name || p.ParticipantName || e.FullName || e.Name || e.ParticipantName || "").toString().trim();
                    const parentName = (p.FatherMotherName || p.FatherOrMotherName || e.FatherMotherName || e.FatherOrMotherName || "").toString().trim();
                    const fullAddr = (p.Address || e.Address || "").toString().trim();
                    let addr1 = fullAddr;
                    let addr2 = "";
                    if (fullAddr.length > 58) {
                        const splitIdx = fullAddr.lastIndexOf(",", 58) > 15 ? fullAddr.lastIndexOf(",", 58) + 1 : 58;
                        addr1 = fullAddr.substring(0, splitIdx).trim();
                        addr2 = fullAddr.substring(splitIdx).trim();
                    }

                    const phone = (p.PhoneNumber || p.Phone || e.PhoneNumber || e.Phone || "").toString().trim();
                    const guardianPhone = (p.GuardianPhone || p.EmergencyPhone || e.GuardianPhone || e.EmergencyPhone || "").toString().trim();
                    const genderRaw = (p.Gender || e.Gender || "MALE").toString().toUpperCase().trim();
                    const gender = genderRaw.startsWith("F") ? "FEMALE" : (genderRaw.startsWith("O") ? "OTHER" : "MALE");

                    const rawDob = (p.DateOfBirth || e.DateOfBirth || "").toString();
                    let dobDisplay = "";
                    const calcAge = calculateAge(rawDob, p.Age || e.Age);
                    if (rawDob && !rawDob.startsWith("0001")) {
                        const dObj = new Date(rawDob);
                        if (!isNaN(dObj.getTime()) && dObj.getFullYear() >= 1900) {
                            const dd = String(dObj.getDate()).padStart(2, '0');
                            const mm = String(dObj.getMonth() + 1).padStart(2, '0');
                            const yyyy = dObj.getFullYear();
                            dobDisplay = `${dd}/${mm}/${yyyy}`;
                        }
                    }

                    const bloodGroup = (p.BloodGroup || e.BloodGroup || "").toString().trim();
                    const profession = (p.Profession || e.Profession || "").toString().trim();
                    const email = (p.Email || e.Email || "").toString().trim();
                    const motherTongue = (p.MotherTongue || e.MotherTongue || "Bengali").toString().trim();
                    const foodRaw = (p.FoodHabit || e.FoodHabit || "VEG").toString().toUpperCase();
                    const isNonVeg = foodRaw.includes("NON");
                    const weight = (p.Weight !== null && p.Weight !== undefined && p.Weight !== "") ? p.Weight.toString().replace(/kg/i, '').trim() : ((e.Weight !== null && e.Weight !== undefined) ? e.Weight.toString().replace(/kg/i, '').trim() : "");

                    // Parse height (stored in cm or ft)
                    let heightFt = p.HeightFt || e.HeightFt || "";
                    let heightIn = p.HeightIn || e.HeightIn || "";
                    const rawHeight = p.Height ?? e.Height;
                    if (!heightFt && rawHeight) {
                        const hNum = parseFloat(rawHeight);
                        if (!isNaN(hNum) && hNum > 30) {
                            const totalInches = Math.round(hNum / 2.54);
                            heightFt = Math.floor(totalInches / 12);
                            heightIn = totalInches % 12;
                        } else if (!isNaN(hNum) && hNum > 0) {
                            heightFt = Math.floor(hNum);
                        }
                    }

                    const physicalProblem = (p.PhysicalProblem || e.PhysicalProblem || "Not Applicable").toString().trim();
                    const prevExpRaw = (p.PreviousCampingExperience || e.PreviousCampingExperience || "No").toString().toUpperCase();
                    const hasPrevExp = prevExpRaw === "YES" || prevExpRaw === "TRUE" || prevExpRaw === "1";

                    // Parse Emergency details (stored in fields or inside Remarks)
                    const remarksStr = (e.Remarks || "").toString();
                    let emergName = (p.EmergencyContactName || e.EmergencyContactName || "").toString().trim();
                    let emergRel = (p.EmergencyRelationship || e.EmergencyRelationship || "").toString().trim();
                    let emergPhone = (p.EmergencyPhone || e.EmergencyPhone || guardianPhone || "").toString().trim();
                    let emergAddr = (p.EmergencyAddress || e.EmergencyAddress || fullAddr || "").toString().trim();

                    if (!emergName && remarksStr.includes("Emergency:")) {
                        const emMatch = remarksStr.match(/Emergency:\s*([^|]+)/i);
                        if (emMatch && emMatch[1]) {
                            const emPart = emMatch[1].trim();
                            const nameRelMatch = emPart.match(/^([^(,-]+)(?:\(([^)]+)\))?(?:\s*-\s*([^\s,]+))?/);
                            if (nameRelMatch) {
                                emergName = (nameRelMatch[1] || "").trim();
                                if (nameRelMatch[2]) emergRel = nameRelMatch[2].trim();
                                if (nameRelMatch[3]) emergPhone = nameRelMatch[3].trim();
                            }
                        }
                    }

                    const courseNameRaw = (e.CourseName || b.CourseName || e.CourseCode || b.CourseCode || "Basic Rock Climbing").toString().toUpperCase();
                    const isCamping = courseNameRaw.includes("CAMP");
                    const isTrekking = courseNameRaw.includes("TREK") || courseNameRaw.includes("SENIOR");
                    const isPractice = courseNameRaw.includes("PRACTICE") || courseNameRaw.includes("ROPE");
                    const isBasicRcc = !isCamping && !isTrekking && !isPractice;

                    const courseYear = e.CourseYear || b.CourseYear || new Date().getFullYear();
                    const regNo = e.RegistrationNumber || `REG-#${id}`;
                    const regDateFormatted = e.RegistrationDate ? formatDateDisplay(e.RegistrationDate) : formatDateDisplay(new Date().toISOString());

                    const isSpecialPdf = isSpecialConsideration(e);
                    const totalFee = isSpecialPdf ? 0 : (parseFloat(e.TotalCourseFee ?? b.TotalCourseFee ?? 4000) || 4000);
                    let paidAmt = parseFloat(e.TotalPaid ?? e.PaidAmount ?? 0) || 0;
                    if (paidAmt <= 0 && payments.length > 0) {
                        paidAmt = payments.reduce((sum, py) => sum + (parseFloat(py.Amount) || 0), 0);
                    }
                    const balanceDue = isSpecialPdf ? 0 : Math.max(0, totalFee - paidAmt);

                    // Exact same calculation as ActivityInfoDetails.cshtml:
                    // reportingDate = startDate.AddDays(-1)
                    // returnDate = endDate.AddDays(1)
                    const reportingDateText = formatOrdinalDate(b.CourseStartDate || e.CourseStartDate, -1, `27th December ${courseYear}`);
                    const returnDateText = formatOrdinalDate(b.CourseEndDate || e.CourseEndDate, 1, `1st January ${parseInt(courseYear) + 1}`);

                    const printWin = window.open("", "_blank", "width=950,height=900");
                    if (!printWin) {
                        toastr.warning("Pop-up blocked! Please allow pop-ups for this site to download/print the PDF form.", "Pop-up Blocked");
                        return;
                    }

                    const docTitle = `${regNo}_${fullName.replace(/\s+/g, '_') || 'Participant'}_Registration_Form`;

                    const htmlContent = `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <title>${escapeHtml(docTitle)}</title>
    <style>
        @page { size: A4 portrait; margin: 0; }
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        body, html { margin: 0; padding: 0; background: #525659; font-family: "Times New Roman", Times, Georgia, serif; color: #000000; line-height: 1.3; }
        .top-toolbar { position: sticky; top: 0; z-index: 9999; background: #1e293b; color: #fff; padding: 10px 24px; display: flex; justify-content: space-between; align-items: center; font-family: 'Segoe UI', Arial, sans-serif; box-shadow: 0 2px 10px rgba(0,0,0,0.4); }
        .top-toolbar .btn-print { background: #b08b45; color: #111; border: none; padding: 8px 18px; border-radius: 6px; font-weight: 700; font-size: 14px; cursor: pointer; }
        .top-toolbar .btn-close-win { background: transparent; color: #cbd5e1; border: 1px solid #64748b; padding: 7px 14px; border-radius: 6px; font-weight: 600; font-size: 13px; cursor: pointer; margin-left: 8px; }
        .page-container { width: 210mm; min-height: 297mm; margin: 16px auto; background: #ffffff; padding: 12mm 15mm; position: relative; box-shadow: 0 4px 20px rgba(0,0,0,0.35); }
        .page-break { page-break-before: always !important; break-before: page !important; }
        .form-header { display: flex; align-items: flex-start; gap: 18px; margin-bottom: 12px; }
        .header-logo-wrap { flex-shrink: 0; width: 82px; text-align: center; }
        .header-logo-wrap img { width: 82px; height: 82px; object-fit: contain; display: block; }
        .header-details-wrap { flex-grow: 1; }
        .org-name { font-size: 34px; font-weight: bold; margin: 0 0 2px 0; color: #000; line-height: 1.1; }
        .org-address, .org-contact { font-size: 14.5px; margin: 0 0 2px 0; color: #111; }
        .org-contact { margin-bottom: 8px; }
        .doc-title-row { display: flex; justify-content: space-between; align-items: center; }
        .doc-title { font-size: 24px; font-weight: bold; margin: 0; color: #000; line-height: 1.2; }
        .reg-badge { font-family: Arial, sans-serif; font-size: 13px; font-weight: bold; background: #eaeffa; border: 1.5px solid #1a1a1a; padding: 3px 10px; border-radius: 3px; }
        .minor-notice { font-size: 13.5px; color: #111; margin: 8px 0 12px 0; }
        .form-row { display: flex; align-items: center; margin-bottom: 8px; font-size: 15px; }
        .field-label { font-size: 15px; font-weight: 500; color: #000; white-space: nowrap; margin-right: 6px; }
        .sub-desc { font-size: 12px; font-weight: normal; }
        .form-box { background-color: #eaeffa !important; border: 1.5px solid #1a1a1a !important; height: 27px; padding: 2px 6px; font-size: 14px; font-family: Arial, sans-serif; color: #000 !important; outline: none; border-radius: 2px; }
        .flex-fill { flex: 1 1 auto; width: 100%; }
        .text-center { text-align: center; }
        .font-bold { font-weight: bold; }
        .toggle-box { background-color: #eaeffa !important; border: 1.5px solid #1a1a1a !important; height: 27px; line-height: 24px; text-align: center; font-family: Arial, sans-serif; font-size: 13px; font-weight: 500; color: #111; border-radius: 2px; display: inline-block; }
        .toggle-box.selected { background-color: #0d6efd !important; color: #ffffff !important; border-color: #0d6efd !important; font-weight: bold; }
        .course-grid { display: grid; grid-template-columns: 1fr 1fr; row-gap: 6px; column-gap: 20px; flex-grow: 1; }
        .course-option { display: flex; align-items: center; gap: 8px; font-size: 15px; }
        .course-check-box { width: 38px; height: 26px; background-color: #eaeffa !important; border: 1.5px solid #1a1a1a !important; border-radius: 2px; display: flex; align-items: center; justify-content: center; font-family: Arial, sans-serif; font-size: 16px; font-weight: bold; color: #000; flex-shrink: 0; }
        .sig-container { display: flex; flex-direction: column; align-items: center; width: 250px; margin-left: auto; text-align: center; }
        .sig-line { width: 100%; border-top: 1px solid #000; margin-bottom: 3px; }
        .sig-desc { font-size: 12px; color: #111; line-height: 1.2; }
        .blue-rule { border: none; border-top: 2px solid #007bff; margin: 12px 0 10px 0; }
        .reg-confirmation-title { font-size: 14.5px; font-weight: bold; letter-spacing: 0.5px; margin-bottom: 4px; }
        .fees-label { font-size: 15px; margin-bottom: 8px; }
        .nb-notice { font-size: 15px; font-weight: bold; margin-top: 10px; }
        .declaration-title { text-align: center; font-size: 22px; font-weight: bold; margin: 20px 0 15px 0; text-decoration: underline; }
        .declaration-text { font-size: 14px; text-align: justify; line-height: 1.5; margin-bottom: 16px; font-style: italic; }
        .dotted-line { border-bottom: 1px dotted #000; flex-grow: 1; height: 18px; margin: 0 4px; display: inline-block; }
        .items-list { columns: 2; -webkit-columns: 2; column-gap: 30px; margin: 8px 0; padding-left: 18px; font-size: 13.5px; line-height: 1.4; }
        .items-list li { margin-bottom: 4px; }
        .online-payment-box { display: flex; align-items: center; justify-content: space-between; background-color: #e0f7fa !important; border: 1.5px solid #80deea !important; border-radius: 6px; padding: 10px 18px; margin: 12px 0; }
        .info-highlight { padding: 8px 12px; margin: 10px 0; font-size: 13.5px; border-radius: 3px; line-height: 1.4; }
        .info-highlight.yellow { background-color: #fff9c4 !important; border: 1px solid #fff176 !important; }
        @media print {
            body, html { background: #ffffff !important; }
            .top-toolbar { display: none !important; }
            .page-container { margin: 0 auto !important; box-shadow: none !important; width: 100% !important; min-height: 0 !important; padding: 10mm 15mm !important; }
        }
    </style>
</head>
<body>
    <div class="top-toolbar">
        <div>
            <strong>${escapeHtml(fullName)}</strong> &bull; <span style="color:#fde047;">${escapeHtml(regNo)}</span>
            <span style="font-size:12px; color:#cbd5e1; margin-left:10px;">(Select "Save as PDF" in the print destination to download PDF)</span>
        </div>
        <div>
            <button type="button" class="btn-print" onclick="window.print()">Download / Save as PDF</button>
            <button type="button" class="btn-close-win" onclick="window.close()">Close</button>
        </div>
    </div>

    <!-- PAGE 1 -->
    <div class="page-container">
        <div class="form-header">
            <div class="header-logo-wrap">
                <img src="${_BaseURL}/Assets/images/logo.jpeg" onerror="this.src='${_BaseURL}/Assets/images/CCLogo1.png';" alt="Logo" />
            </div>
            <div class="header-details-wrap">
                <h1 class="org-name">Climbers' Circle</h1>
                <p class="org-address">1923 Chattra Samity, Raja Subodh Mullick Square, Kolkata-700013</p>
                <p class="org-contact">climberscircle@gmail.com &nbsp;I&nbsp; www.climberscircle.com</p>
                <div class="doc-title-row">
                    <h2 class="doc-title">Course Registration Form ${escapeHtml(String(courseYear))}</h2>
                    <span class="reg-badge">Reg No: ${escapeHtml(regNo)}</span>
                </div>
            </div>
        </div>

        <p class="minor-notice">
            Parents or guardian of minors must fill up and sign the form. (Please return to us as soon as possible.)
        </p>

        <div class="form-row">
            <span class="field-label" style="min-width: 190px;">Name <span class="sub-desc">(in BLOCK Letters)</span></span>
            <input type="text" class="form-box flex-fill" value="${escapeHtml(fullName.toUpperCase())}" readonly />
        </div>

        <div class="form-row">
            <span class="field-label" style="min-width: 275px;">Father’s/ Mother’s Name <span class="sub-desc">(in BLOCK Letters)</span></span>
            <input type="text" class="form-box flex-fill" value="${escapeHtml(parentName.toUpperCase())}" readonly />
        </div>

        <div class="form-row">
            <span class="field-label" style="min-width: 70px;">Address</span>
            <input type="text" class="form-box flex-fill" value="${escapeHtml(addr1)}" readonly />
        </div>

        <div class="form-row">
            <span class="field-label" style="min-width: 70px;"></span>
            <input type="text" class="form-box flex-fill" value="${escapeHtml(addr2)}" readonly />
        </div>

        <div class="form-row">
            <span class="field-label">Candidate’s Contact No.</span>
            <input type="text" class="form-box" style="width: 180px;" value="${escapeHtml(phone)}" readonly />
            <span class="field-label" style="margin-left: 12px;">Guardian’s Contact No.</span>
            <input type="text" class="form-box flex-fill" value="${escapeHtml(guardianPhone)}" readonly />
        </div>

        <div class="form-row">
            <span class="field-label">Gender</span>
            <input type="text" class="form-box" style="width: 75px;" value="${escapeHtml(gender)}" readonly />
            <span class="field-label" style="margin-left: 10px;">Date of Birth</span>
            <input type="text" class="form-box text-center" style="width: 115px;" value="${escapeHtml(dobDisplay)}" readonly />
            <span class="field-label" style="margin-left: 10px;">Age</span>
            <input type="text" class="form-box text-center" style="width: 55px;" value="${escapeHtml(String(calcAge))}" readonly />
            <span class="field-label" style="margin-left: 10px;">Blood Group</span>
            <input type="text" class="form-box flex-fill text-center" style="max-width: 90px;" value="${escapeHtml(bloodGroup)}" readonly />
        </div>

        <div class="form-row">
            <span class="field-label">Profession</span>
            <input type="text" class="form-box" style="width: 240px;" value="${escapeHtml(profession)}" readonly />
            <span class="field-label" style="margin-left: 15px;">Email</span>
            <input type="text" class="form-box flex-fill" value="${escapeHtml(email)}" readonly />
        </div>

        <div class="form-row">
            <span class="field-label">Mother Tongue</span>
            <input type="text" class="form-box" style="width: 95px;" value="${escapeHtml(motherTongue)}" readonly />
            <span class="field-label" style="margin-left: 15px;">Food Habit</span>
            <div class="toggle-box ${!isNonVeg ? 'selected' : ''}" style="width: 65px;">Veg</div>
            <div class="toggle-box ${isNonVeg ? 'selected' : ''}" style="width: 75px; margin-left: 6px;">Non-Veg</div>
            <span class="field-label" style="margin-left: 15px;">Weight</span>
            <input type="text" class="form-box text-center" style="width: 110px;" value="${escapeHtml(weight)}" readonly />
            <span class="field-label" style="margin-left: 4px;">Kg.</span>
        </div>

        <div class="form-row">
            <span class="field-label">Height</span>
            <input type="text" class="form-box text-center" style="width: 75px;" value="${escapeHtml(String(heightFt))}" readonly />
            <span class="field-label" style="margin-left: 4px; margin-right: 8px;">ft</span>
            <input type="text" class="form-box text-center" style="width: 75px;" value="${escapeHtml(String(heightIn))}" readonly />
            <span class="field-label" style="margin-left: 4px;">inch</span>
        </div>

        <div class="form-row">
            <span class="field-label">Physical Problem (if any)</span>
            <input type="text" class="form-box flex-fill text-center" style="font-weight: bold; color: #333; font-size: 13px;" value="${escapeHtml(physicalProblem)}" readonly />
        </div>

        <div class="form-row">
            <span class="field-label flex-fill">Previous Experience in Camping/ Rock Climbing/ Mountaineering/ Trekking</span>
            <div class="toggle-box ${hasPrevExp ? 'selected' : ''}" style="width: 48px;">Yes</div>
            <div class="toggle-box ${!hasPrevExp ? 'selected' : ''}" style="width: 48px; margin-left: 6px;">No</div>
        </div>

        <div class="form-row" style="align-items: flex-start; margin-top: 6px;">
            <span class="field-label" style="min-width: 145px; padding-top: 4px;">Course applied For</span>
            <div class="course-grid">
                <div class="course-option">
                    <div class="course-check-box">${isCamping ? '&#10003;' : ''}</div>
                    <span>Adventure Camping</span>
                </div>
                <div class="course-option">
                    <div class="course-check-box">${isBasicRcc ? '&#10003;' : ''}</div>
                    <span>Basic Rock Climbing</span>
                </div>
                <div class="course-option">
                    <div class="course-check-box">${isTrekking ? '&#10003;' : ''}</div>
                    <span>Trekking for Seniors</span>
                </div>
                <div class="course-option">
                    <div class="course-check-box">${isPractice ? '&#10003;' : ''}</div>
                    <span>Practice Rope</span>
                </div>
            </div>
        </div>

        <div class="sig-container" style="margin-top: 14px; margin-bottom: 8px;">
            <div class="sig-line"></div>
            <div class="sig-desc">Signature of Participant and or Guardian<br>in case of a minor</div>
        </div>

        <hr class="blue-rule" />

        <div class="reg-confirmation-title">REGISTRATION CONFIRMATION</div>
        <div class="fees-label">Registration Fees | Rs. ${totalFee}</div>

        <div class="form-row" style="margin-top: 6px;">
            <span class="field-label">Minimum Advance Received</span>
            <input type="text" class="form-box text-center font-bold" value="${paidAmt}/-" style="width: 200px; font-size: 15px;" readonly />
            <span class="field-label" style="margin-left: 25px;">Balance Payable</span>
            <input type="text" class="form-box text-center font-bold" style="width: 110px;" value="${balanceDue}/-" readonly />
        </div>

        <div class="nb-notice">NB: In case of cancellation advance payment will not be refunded.</div>

        <div class="sig-container" style="margin-top: 26px;">
            <div class="sig-line" style="width: 260px;"></div>
            <div class="sig-desc">Signature of Club Official</div>
        </div>
    </div>

    <!-- PAGE 2 -->
    <div class="page-container page-break">
        <div class="declaration-title">DECLARATION FORM</div>
        <p class="declaration-text">
            I agree to follow the discipline, rules, and instructions of the organizing authorities. Incommensurate with the inherent risks, hazards, and dangers associated with outdoor activities in which I will engage, I confirm that I am physically and mentally capable of participating in such activity. My participation is voluntary and I will assume responsibility for personal injury, accidents, illness, and damage to or loss of personal property as the result of any incident or accident that case may be. I will not hold the organizers responsible for any injury or accident beyond their control.
        </p>

        <div class="form-row" style="margin: 14px 0; font-style: italic;">
            <span>I,</span>
            <div class="dotted-line" style="font-weight: bold; text-align: center; color: #000; font-style: normal;">${escapeHtml(fullName.toUpperCase())}</div>
            <span>(full name in capital letter)</span>
        </div>
        <p style="font-style: italic; margin-top: 6px;">hereby declare that I have read the above form carefully and understood the same.</p>

        <div class="sig-container" style="margin-top: 20px;">
            <div class="sig-line" style="width: 240px;"></div>
            <div class="sig-desc" style="font-style: italic;">Participant’s Signature</div>
        </div>

        <div class="form-row" style="margin-top: 15px; width: 45%; font-style: italic;">
            <span>Date:</span>
            <div class="dotted-line" style="padding-left: 10px;">${escapeHtml(regDateFormatted)}</div>
        </div>
        <div class="form-row" style="margin-top: 8px; width: 45%; font-style: italic;">
            <span>Place:</span>
            <div class="dotted-line" style="padding-left: 10px;">Kolkata</div>
        </div>

        <div style="font-size: 15px; font-weight: bold; line-height: 1.5; margin-top: 20px; border-left: 3px solid #000; padding-left: 10px;">
            NB: We are very strict in maintaining discipline. Our Rock climbing course is a serious rock climbing training program. There will be no personal free time. No scope for leisure or amusement. Mobile phones will not be allowed from 5:30 am till 9:30 pm during the course.
        </div>

        <h3 style="font-size: 18px; margin: 24px 0 10px 0; text-decoration: underline;">In Case of Emergency</h3>
        <div class="form-row">
            <span class="field-label" style="min-width: 140px;">Contact Name:</span>
            <div class="dotted-line" style="padding-left: 10px; font-weight: bold;">${escapeHtml(emergName)}</div>
        </div>
        <div class="form-row">
            <span class="field-label" style="min-width: 220px;">Relationship with participant:</span>
            <div class="dotted-line" style="padding-left: 10px;">${escapeHtml(emergRel)}</div>
        </div>
        <div class="form-row">
            <span class="field-label" style="min-width: 140px;">Contact Number:</span>
            <div class="dotted-line" style="padding-left: 10px; font-weight: bold;">${escapeHtml(emergPhone)}</div>
        </div>
        <div class="form-row">
            <span class="field-label" style="min-width: 140px;">Contact Address:</span>
            <div class="dotted-line" style="padding-left: 10px;">${escapeHtml(emergAddr)}</div>
        </div>
    </div>

    <!-- PAGE 3 -->
    <div class="page-container page-break">
        <h3 style="font-size: 18px; margin: 12px 0 6px 0; text-decoration: underline;">Important Details</h3>
        <p style="font-size: 14px; margin-bottom: 6px;">List of items that you need to bring along with you:</p>

        <ul class="items-list">
            <li>One Rucksack / Bag</li>
            <li>One Knapsack / Day-bag</li>
            <li>Polythene sheet (2.5 m. long) <i>(only for Adventure Camping)</i></li>
            <li>Foam mattress</li>
            <li>Sleeping bag or single blanket</li>
            <li>Two cotton shirts or ‘T’ shirts (Full sleeve)</li>
            <li>Two cotton trousers / Track Pants</li>
            <li>Undergarments</li>
            <li>One full sleeve sweater</li>
            <li>Windproof jacket / cheater</li>
            <li>Woollen cap</li>
            <li>Three pairs of cotton socks</li>
            <li>Walking / Running shoes &amp; Slippers</li>
            <li>One rice plate / mess tin</li>
            <li>Spoon, Plastic Mug / Cup, water bottle</li>
            <li>Toothpaste, brush, Soap &amp; Cold cream</li>
            <li>Torch (with extra cell)</li>
            <li>One exercise book or lightweight Diary &amp; Pen</li>
            <li>Basic personal medicines</li>
            <li>Safety pin, needle and thread</li>
            <li>Mosquito repellent cream</li>
        </ul>

        <h3 style="font-size: 18px; margin: 20px 0 8px 0; text-decoration: underline;">Joining Details</h3>
        <p style="font-size: 14px; line-height: 1.5; margin: 0 0 6px 0;">
            Participants are requested to report to the Club officials in front of the Enquiry booth at <b>Howrah Station (New Complex)</b> &mdash; Contact Person: <b>Tanmay (9903416262) / Santosh (8337018081) / Prabir (9831002109)</b> on <b>${escapeHtml(reportingDateText)} at 10.00 PM</b> along with their luggage.
        </p>
        <p style="font-size: 14px; line-height: 1.5; margin: 0 0 6px 0;">
            <b>Note:</b> No dinner will be provided on <b>${escapeHtml(reportingDateText)} (night)</b> by the Club.
        </p>
        <p style="font-size: 14px; line-height: 1.5; margin: 0 0 10px 0;">
            <b>Date of return:</b> At Howrah Station on <b>${escapeHtml(returnDateText)} at approx. 4:30 AM</b>.
        </p>

        <div class="online-payment-box">
            <div>
                <div style="font-size: 15px; font-weight: bold; color: #006064; margin-bottom: 4px;">
                    Online Payment (GPay / PhonePe / Any UPI)
                </div>
                <div style="font-size: 14.5px; font-weight: 600; color: #111;">Name: Dipta Bhandary</div>
                <div style="font-size: 13.5px; color: #333; margin-top: 2px;">Number: <b>8420480075</b></div>
                <div style="font-size: 13px; color: #444; margin-top: 2px;">UPI ID: <b>bhandarydipta-2@okicici</b></div>
            </div>
            <div style="text-align: center;">
                <img src="${_BaseURL}/Assets/images/dipta_qr.jpg" alt="Dipta QR Code" style="width: 140px; height: 140px; object-fit: contain; border-radius: 6px; border: 1.5px solid #006064; background: #ffffff; padding: 4px; display: block;" />
                <span style="font-size: 11px; color: #111; font-weight: bold; display: block; margin-top: 4px;">Scan &amp; Pay</span>
            </div>
        </div>
        <div class="info-highlight yellow">
            <b>Bank Transfer:</b> CLIMBERS CIRCLE &bull; PUNJAB NATIONAL BANK &bull; NEW MARKET BRANCH &bull; IFSC: <b>PUNB0009300</b> &bull; A/C NO: <b>0093000109098326</b>
        </div>
        <div class="info-highlight" style="margin-top:6px; border:1.5px solid #15803d; background:#f0fdf4; color:#14532d; padding:8px 12px; border-radius:6px; font-size:13px; line-height:1.45;">
            <b>IMPORTANT (WhatsApp Payment Screenshot):</b> For <b>Adventure Camping</b> candidates, please send your payment screenshot on WhatsApp to <b>Prabir (9831002109)</b>. For <b>All Other Courses</b>, please send your payment screenshot on WhatsApp to <b>Dipta Bhandary (8420480075)</b>.
        </div>
    </div>

    <script>
        window.onload = function () {
            setTimeout(function () { window.print(); }, 400);
        };
    <\/script>
</body>
</html>`;

                    printWin.document.open();
                    printWin.document.write(htmlContent);
                    printWin.document.close();
                },
                error: function (xhr, status, error) {
                    hideLoader();
                    handleAjaxError(xhr, status, error);
                }
            });
        }

        function resetEnrollmentModal() {
            $("#hdn_EnrollmentId").val("0");
            $("#hdn_PersonId").val("0");
            $("#hdn_PaymentId").val("0");
            $("#hdn_OriginalEnrollStatus").val("");
            $("#alert_ExistingPaymentInfo").addClass("d-none");
            $("#lbl_ExistingPaymentId").text("0");

            $("#txt_PersonName").val("");
            $("#txt_PersonPhone").val("");
            $("#txt_PersonEmail").val("");
            $("#ddl_PersonGender").val("MALE");
            $("#txt_PersonDOB").val("");
            $("#txt_FatherMotherName").val("");
            $("#txt_Profession").val("");
            $("#txt_Address").val("");
            $("#ddl_BloodGroup").val("");
            $("#ddl_FoodHabit").val("VEG");
            $("#txt_Height").val("");
            $("#txt_Weight").val("");
            $("#txt_PhysicalProblem").val("");

            $("#ddl_EnrollBatch").val("").trigger("change");
            const _today = new Date(); const _todayStr = _today.getFullYear() + '-' + String(_today.getMonth() + 1).padStart(2, '0') + '-' + String(_today.getDate()).padStart(2, '0'); $("#txt_RegistrationDate").val(_todayStr);
            $("#ddl_EnrollStatus").val("REGISTERED");
            $("#txt_ReferencePerson").val("");
            $("#chk_FormSubmitted").prop("checked", false);
            $("#txt_EnrollRemarks").val("");

            $("#txt_InitialPaymentAmount").val("");
            $("#ddl_InitialPaymentMode").val("CASH");
            populateReceiverDropdown("#txt_InitialPaymentReceiver", "-- Select Receiver --");
            $("#txt_InitialPaymentReceiver").val("");
            $("#txt_InitialTxnRef").val("");

            $(".paymentUpdatediv").find("input, select, textarea, button").prop("disabled", false);
            if (action_name === "officials") {
                $("#enrollModalTitle").html('<i class="fa fa-user-secret"></i> New Official Enrollment');
            } else {
                $("#enrollModalTitle").html('<i class="fa fa-user-plus"></i> New Participant Enrollment');
            }
        }

        function editEnrollment(id) {
            showLoader();
            $.ajax({
                url: `${_BaseURL}/CourseManagement/GetEnrollmentById?id=${id}`,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const data = extractObject(res);
                    if (data) {
                        const e = data.Enrollment || data.enrollment || data;
                        const p = data.Person || data.person || e.Person || e.person || data;

                        const actualEnrollmentId = parseInt(e.CourseEnrollmentId || e.EnrollmentId || e.Id || data.CourseEnrollmentId || data.EnrollmentId || id) || id;
                        const actualPersonId = parseInt(p.PersonId || e.PersonId || data.PersonId || 0) || 0;

                        $("#hdn_EnrollmentId").val(actualEnrollmentId);
                        $("#hdn_PersonId").val(actualPersonId);
                        const originalStatus = (e.EnrollmentStatus || e.Status || "REGISTERED").toString().toUpperCase().trim();
                        $("#hdn_OriginalEnrollStatus").val(originalStatus);

                        $("#txt_PersonName").val(p.FullName || p.Name || p.ParticipantName || e.FullName || e.Name || e.ParticipantName || "");
                        $("#txt_PersonPhone").val(p.PhoneNumber || p.Phone || e.PhoneNumber || e.Phone || "");
                        $("#txt_PersonEmail").val(p.Email || e.Email || "");

                        // Gender normalization
                        const genderVal = (p.Gender || e.Gender || "MALE").toString().toUpperCase();
                        if (genderVal.includes("FEMALE") || genderVal === "F") $("#ddl_PersonGender").val("FEMALE");
                        else if (genderVal.includes("OTHER") || genderVal === "O") $("#ddl_PersonGender").val("OTHER");
                        else $("#ddl_PersonGender").val("MALE");

                        const rawDob = (p.DateOfBirth || p.dateOfBirth || e.DateOfBirth || e.dateOfBirth || "");
                        const dobStr = rawDob ? rawDob.toString().substring(0, 10) : "";
                        $("#txt_PersonDOB").val(dobStr.startsWith("0001") ? "" : dobStr);
                        $("#txt_FatherMotherName").val(p.FatherMotherName || p.fatherMotherName || p.FatherOrMotherName || p.fatherOrMotherName || e.FatherMotherName || e.fatherMotherName || "");
                        $("#txt_Profession").val(p.Profession || e.Profession || "");
                        $("#txt_Address").val(p.Address || e.Address || "");
                        $("#ddl_BloodGroup").val(p.BloodGroup || e.BloodGroup || "");

                        // Food habit normalization
                        const foodVal = (p.FoodHabit || e.FoodHabit || "VEG").toString().toUpperCase();
                        if (foodVal.includes("NON")) $("#ddl_FoodHabit").val("NON-VEG");
                        else $("#ddl_FoodHabit").val("VEG");

                        $("#txt_Height").val(p.Height !== null && p.Height !== undefined ? p.Height : (e.Height !== null && e.Height !== undefined ? e.Height : ""));
                        $("#txt_Weight").val(p.Weight !== null && p.Weight !== undefined ? p.Weight : (e.Weight !== null && e.Weight !== undefined ? e.Weight : ""));
                        $("#txt_PhysicalProblem").val(p.PhysicalProblem || e.PhysicalProblem || "");

                        // Populate Batch Dropdown & set value with select2 trigger
                        const batchId = e.CourseBatchId || e.BatchId || (e.Course && (e.Course.CourseBatchId || e.Course.BatchId || e.Course.Id)) || (e.Batch && (e.Batch.CourseBatchId || e.Batch.Id)) || (data.Course && (data.Course.CourseBatchId || data.Course.BatchId)) || "";
                        loadBatchDropdowns(["#ddl_EnrollBatch"], null, function () {
                            if (batchId) {
                                $("#ddl_EnrollBatch").val(batchId.toString()).trigger("change");
                            }
                        });

                        $("#txt_RegistrationDate").val(e.RegistrationDate ? e.RegistrationDate.substring(0, 10) : "");
                        const normalizedEditStatus = isSpecialConsideration(originalStatus) ? "SPECIAL_CONSIDERATION" : originalStatus;
                        $("#ddl_EnrollStatus").val(normalizedEditStatus);
                        $("#txt_ReferencePerson").val(e.ReferencePerson || "");
                        $("#chk_FormSubmitted").prop("checked", e.FormSubmitted === true || e.FormSubmitted === "true" || e.IsFormSubmitted === true);
                        $("#txt_EnrollRemarks").val(e.Remarks || "");

                        // Bind Payment details if present in Payments array
                        const payList = e.Payments || e.payments || data.Payments || data.payments || [];
                        if (payList && payList.length > 0) {
                            const pay = payList[0];
                            const payId = pay.CoursePaymentId || pay.PaymentId || pay.paymentId || pay.id || 0;
                            const payAmt = pay.Amount !== undefined && pay.Amount !== null ? pay.Amount : (pay.PaymentAmount !== undefined ? pay.PaymentAmount : "");
                            const payMode = (pay.PaymentMode || pay.Mode || "CASH").toString().toUpperCase();
                            const payReceiver = pay.PaymentReceiver || pay.Receiver || "";
                            const payRef = pay.TransactionReference || pay.TxnRef || pay.RefNo || "";

                            $("#hdn_PaymentId").val(payId);
                            $("#lbl_ExistingPaymentId").text(payId);
                            $("#alert_ExistingPaymentInfo").removeClass("d-none");

                            $("#txt_InitialPaymentAmount").val(payAmt);
                            $("#ddl_InitialPaymentMode").val(payMode);
                            populateReceiverDropdown("#txt_InitialPaymentReceiver", "-- Select Receiver --", payReceiver);
                            $("#txt_InitialTxnRef").val(payRef);

                            // Disable initial payment inputs in Edit mode since payment ID is already generated
                            $(".paymentUpdatediv").find("input, select, textarea, button").prop("disabled", true);
                        } else {
                            $("#hdn_PaymentId").val("0");
                            $("#lbl_ExistingPaymentId").text("0");
                            $("#alert_ExistingPaymentInfo").addClass("d-none");

                            $("#txt_InitialPaymentAmount").val("");
                            $("#ddl_InitialPaymentMode").val("CASH");
                            $("#txt_InitialPaymentReceiver").val("");
                            $("#txt_InitialTxnRef").val("");
                            $(".paymentUpdatediv").find("input, select, textarea, button").prop("disabled", isSpecialConsideration(normalizedEditStatus));
                        }

                        if (action_name === "officials") {
                            $("#enrollModalTitle").html('<i class="fa fa-pencil"></i> Edit Official Enrollment');
                        } else {
                            $("#enrollModalTitle").html('<i class="fa fa-pencil"></i> Edit Participant Enrollment');
                        }
                        $("#enrollModal").modal("show");
                    } else {
                        toastr.warning("Could not load enrollment details.", "Warning");
                    }
                },
                error: handleAjaxError
            });
        }

        let isSavingEnrollment = false;
        function saveEnrollment() {
            if (isSavingEnrollment) return;
            const enrollId = parseInt($("#hdn_EnrollmentId").val()) || 0;
            const personId = parseInt($("#hdn_PersonId").val()) || 0;
            const existingPaymentId = parseInt($("#hdn_PaymentId").val()) || 0;

            const name = $("#txt_PersonName").val().trim();
            const phone = $("#txt_PersonPhone").val().trim();
            const batchId = parseInt($("#ddl_EnrollBatch").val()) || 0;

            const isOfficial = action_name === "officials";
            if (!name || !phone || !batchId) {
                toastr.warning(`${isOfficial ? "Official" : "Participant"} Name, Phone and Course Batch are required.`, "Validation Error");
                return;
            }

            const rawAmount = $("#txt_InitialPaymentAmount").val();
            const initialAmount = rawAmount !== null && rawAmount !== undefined && rawAmount !== "" 
                ? parseFloat(rawAmount.toString().replace(/,/g, '').trim()) || 0 
                : 0;

            const isEdit = enrollId > 0;
            let finalStatus = $("#ddl_EnrollStatus").val() || "REGISTERED";
            let effectiveInitialAmount = initialAmount;
            if (isSpecialConsideration(finalStatus)) {
                finalStatus = "SPECIAL_CONSIDERATION";
                effectiveInitialAmount = 0;
            } else if (effectiveInitialAmount > 0) {
                if (!isEdit || finalStatus === "REGISTERED") {
                    finalStatus = "CONFIRMED";
                    $("#ddl_EnrollStatus").val("CONFIRMED");
                }
            } else if (!isEdit) {
                finalStatus = "REGISTERED";
                $("#ddl_EnrollStatus").val("REGISTERED");
            }

            const dto = {
                CourseEnrollmentId: enrollId,
                EnrollmentId: enrollId,
                Id: enrollId,
                PersonId: personId > 0 ? personId : null,
                CourseBatchId: batchId,
                RegistrationDate: $("#txt_RegistrationDate").val(),
                ReferencePerson: $("#txt_ReferencePerson").val().trim(),
                FormSubmitted: $("#chk_FormSubmitted").is(":checked"),
                EnrollmentStatus: finalStatus,
                Remarks: $("#txt_EnrollRemarks").val().trim(),

                Name: name,
                FullName: name,
                Phone: phone,
                PhoneNumber: phone,
                Email: $("#txt_PersonEmail").val().trim(),
                Gender: $("#ddl_PersonGender").val(),
                DateOfBirth: ($("#txt_PersonDOB").val() && $("#txt_PersonDOB").val().length >= 10 && parseInt($("#txt_PersonDOB").val().substring(0, 4)) >= 1900) ? $("#txt_PersonDOB").val() : null,
                FatherOrMotherName: $("#txt_FatherMotherName").val().trim(),
                FatherMotherName: $("#txt_FatherMotherName").val().trim(),
                Address: $("#txt_Address").val().trim(),
                Profession: $("#txt_Profession").val().trim(),
                BloodGroup: $("#ddl_BloodGroup").val(),
                FoodHabit: $("#ddl_FoodHabit").val(),
                Height: $("#txt_Height").val() ? $("#txt_Height").val().toString().trim() : null,
                Weight: $("#txt_Weight").val() ? $("#txt_Weight").val().toString().trim() : null,
                PhysicalProblem: $("#txt_PhysicalProblem").val().trim()
            };

            // If an existing payment ID was previously generated in DB
            if (existingPaymentId > 0) {
                dto.PaymentId = existingPaymentId;
                const payMode = $("#ddl_InitialPaymentMode").val() || "CASH";
                const payReceiver = $("#txt_InitialPaymentReceiver").val().trim();
                const txnRef = $("#txt_InitialTxnRef").val().trim();
                const regDate = $("#txt_RegistrationDate").val() || new Date().toISOString().substring(0, 10);
                const payRemarks = $("#txt_EnrollRemarks").val().trim() || "Initial payment";

                dto.Payment = {
                    PaymentId: existingPaymentId,
                    PaymentDate: regDate,
                    Amount: initialAmount,
                    PaymentMode: payMode,
                    PaymentReceiver: payReceiver,
                    TransactionReference: txnRef,
                    Remarks: payRemarks
                };

                dto.PaymentAmount = initialAmount;
                dto.Amount = initialAmount;
                dto.InitialAmount = initialAmount;
                dto.InitialPaymentAmount = initialAmount;
                dto.PaidAmount = initialAmount;
                dto.TotalPaid = initialAmount;
                dto.AdvanceAmount = initialAmount;
                dto.PaymentMode = payMode;
                dto.InitialPaymentMode = payMode;
                dto.PaymentReceiver = payReceiver;
                dto.InitialPaymentReceiver = payReceiver;
                dto.TransactionReference = txnRef;
                dto.InitialTxnRef = txnRef;
                dto.TxnRef = txnRef;
                dto.PaymentDate = regDate;
                dto.PaymentRemarks = payRemarks;
            } else if (effectiveInitialAmount > 0) {
                dto.PaymentAmount = initialAmount;
                dto.Amount = initialAmount;
                dto.InitialAmount = initialAmount;
                dto.InitialPaymentAmount = initialAmount;
                dto.PaidAmount = initialAmount;
                dto.TotalPaid = initialAmount;
                dto.AdvanceAmount = initialAmount;

                const payMode = $("#ddl_InitialPaymentMode").val() || "CASH";
                dto.PaymentMode = payMode;
                dto.InitialPaymentMode = payMode;

                const payReceiver = $("#txt_InitialPaymentReceiver").val().trim();
                dto.PaymentReceiver = payReceiver;
                dto.InitialPaymentReceiver = payReceiver;

                const txnRef = $("#txt_InitialTxnRef").val().trim();
                dto.TransactionReference = txnRef;
                dto.InitialTxnRef = txnRef;
                dto.TxnRef = txnRef;

                const regDate = $("#txt_RegistrationDate").val() || new Date().toISOString().substring(0, 10);
                dto.PaymentDate = regDate;
                dto.PaymentRemarks = "Initial payment during enrollment";
            }

            const originalStatus = ($("#hdn_OriginalEnrollStatus").val() || "").toUpperCase().trim();

            // Only prompt cancellation flow if changing from an active status to CANCELLED for the first time
            if (isEdit && originalStatus !== "CANCELLED" && dto.EnrollmentStatus === "CANCELLED") {
                $("#enrollModal").modal("hide");
                confirmCancelEnrollment(enrollId, name);
                return;
            }

            const endpoint = isEdit ? "/CourseManagement/UpdateEnrollment" : "/CourseManagement/CreateEnrollment";

            isSavingEnrollment = true;
            const $saveBtn = $("#btnSaveEnrollment");
            $saveBtn.prop("disabled", true);
            showLoader();
            $.ajax({
                url: _BaseURL + endpoint,
                type: "POST",
                contentType: "application/json",
                data: JSON.stringify(dto),
                success: function (res) {
                    if (isSuccessResponse(res)) {
                        const afterSaveDone = function () {
                            hideLoader();
                            let successMsg = isEdit ? "Enrollment updated!" : (isOfficial ? "Official enrolled successfully!" : "Participant enrolled successfully!");
                            if (isEdit && originalStatus === "CANCELLED" && dto.EnrollmentStatus === "CONFIRMED") {
                                successMsg = `Candidate ${name} re-confirmed and updated successfully!`;
                            } else if (!isEdit && isSpecialConsideration(finalStatus)) {
                                successMsg = `Candidate ${name} enrolled under Special Consideration (Free)!`;
                            } else if (!isEdit && effectiveInitialAmount > 0) {
                                successMsg = `Candidate ${name} enrolled and confirmed!`;
                            }
                            toastr.success(successMsg, "Success");
                            $("#enrollModal").modal("hide");
                            loadEnrollments(currentPage);
                        };

                        afterSaveDone();
                    } else {
                        hideLoader();
                        toastr.error(getApiErrorMessage(res, "Operation failed."), "Error");
                    }
                },
                error: handleAjaxError,
                complete: function () {
                    isSavingEnrollment = false;
                    $saveBtn.prop("disabled", false);
                }
            });
        }

        function viewEnrollmentDetails(id) {
            showLoader();
            $.ajax({
                url: `${_BaseURL}/CourseManagement/GetEnrollmentDetails?id=${id}`,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const data = extractObject(res);
                    if (data) {
                        const e = data.Enrollment || data.enrollment || data;
                        const p = data.Person || data.person || e.Person || e.person || e;
                        const b = data.Batch || data.batch || e.Batch || e.batch || {};

                        const fullName = p.FullName || p.Name || p.ParticipantName || e.FullName || e.Name || e.ParticipantName || '-';
                        const phone = p.PhoneNumber || p.Phone || e.PhoneNumber || e.Phone || '-';
                        const email = p.Email || e.Email || '-';
                        const gender = p.Gender || e.Gender || '-';
                        const dob = p.DateOfBirth || e.DateOfBirth;
                        const viewAge = calculateAge(dob, p.Age || e.Age);
                        const guardian = p.FatherMotherName || p.FatherOrMotherName || e.FatherMotherName || e.FatherOrMotherName || '-';
                        const address = p.Address || e.Address || '-';
                        const profession = p.Profession || e.Profession || '-';
                        const motherTongue = p.MotherTongue || e.MotherTongue || '-';
                        const height = (p.Height !== null && p.Height !== undefined) ? p.Height : (e.Height !== null && e.Height !== undefined ? e.Height : null);
                        const weight = (p.Weight !== null && p.Weight !== undefined) ? p.Weight : (e.Weight !== null && e.Weight !== undefined ? e.Weight : null);
                        const bloodGroup = p.BloodGroup || e.BloodGroup || '-';
                        const foodHabit = p.FoodHabit || e.FoodHabit || '-';
                        const physicalProb = p.PhysicalProblem || e.PhysicalProblem || 'None';

                        // Tab 1: Person
                        $("#view_PersonContent").html(`
                            <div class="col-md-4"><strong>Full Name:</strong> ${fullName}</div>
                            <div class="col-md-4"><strong>Phone:</strong> ${phone}</div>
                            <div class="col-md-4"><strong>Email:</strong> ${email}</div>
                            <div class="col-md-4"><strong>Gender:</strong> ${gender}</div>
                            <div class="col-md-4"><strong>Date of Birth:</strong> ${formatDateDisplay(dob) || '-'}${viewAge !== "" ? ` (${viewAge} yrs)` : ''}</div>
                            <div class="col-md-4"><strong>Guardian Name:</strong> ${guardian}</div>
                            <div class="col-md-6"><strong>Address:</strong> ${address}</div>
                            <div class="col-md-3"><strong>Profession:</strong> ${profession}</div>
                            <div class="col-md-3"><strong>Mother Tongue:</strong> ${motherTongue}</div>
                            <div class="col-md-3"><strong>Height:</strong> ${height ? height + ' cm' : '-'}</div>
                            <div class="col-md-3"><strong>Weight:</strong> ${weight ? weight + ' kg' : '-'}</div>
                            <div class="col-md-3"><strong>Blood Group:</strong> ${bloodGroup}</div>
                            <div class="col-md-3"><strong>Food Habit:</strong> ${foodHabit}</div>
                            <div class="col-md-12"><strong>Physical Problems / Allergies:</strong> ${physicalProb}</div>
                        `);

                        // Tab 2: Course
                        const viewIsSpecial = isSpecialConsideration(e);
                        const viewStatusRaw = (e.EnrollmentStatus || e.Status || 'REGISTERED').toString().toUpperCase().trim();
                        const viewStatusBadge = viewIsSpecial
                            ? '<span class="badge" style="background-color:#7c3aed; color:#fff;">SPECIAL CONSIDERATION (FREE)</span>'
                            : `<span class="badge bg-primary">${viewStatusRaw}</span>`;
                        const viewTotalFee = viewIsSpecial ? 0 : (e.TotalCourseFee ?? 0);
                        const viewTotalDue = viewIsSpecial ? 0 : (e.TotalDue ?? 0);

                        $("#view_CourseContent").html(`
                            <div class="col-md-4"><strong>Course Name:</strong> ${e.CourseName || b.CourseName || '-'}</div>
                            <div class="col-md-4"><strong>Batch Year:</strong> ${e.CourseYear || b.CourseYear || '-'}</div>
                            <div class="col-md-4"><strong>Reg Number:</strong> ${e.RegistrationNumber || '-'}</div>
                            <div class="col-md-4"><strong>Registration Date:</strong> ${formatDateDisplay(e.RegistrationDate)}</div>
                            <div class="col-md-4"><strong>Reference Person:</strong> ${e.ReferencePerson || 'Direct'}</div>
                            <div class="col-md-4"><strong>Form Submitted:</strong> ${e.FormSubmitted ? '<span class="badge bg-success">Yes</span>' : '<span class="badge bg-warning text-dark">No</span>'}</div>
                            <div class="col-md-4"><strong>Enrollment Status:</strong> ${viewStatusBadge}</div>
                            <div class="col-md-12"><strong>Remarks:</strong> ${e.Remarks || 'None'}</div>
                        `);

                        // Tab 3: Financial
                        $("#view_FinancialContent").html(`
                            <div class="col-md-3"><div class="border rounded p-3 text-center"><small class="text-muted d-block">Total Course Fee</small><span class="h5 font-weight-bold">${formatMoney(viewTotalFee)}</span></div></div>
                            <div class="col-md-3"><div class="border rounded p-3 text-center bg-light"><small class="text-muted d-block">Total Paid</small><span class="h5 font-weight-bold text-success">${formatMoney(e.TotalPaid)}</span></div></div>
                            <div class="col-md-3"><div class="border rounded p-3 text-center bg-light"><small class="text-muted d-block">Total Remaining Due</small><span class="h5 font-weight-bold text-danger">${formatMoney(viewTotalDue)}</span></div></div>
                            <div class="col-md-3"><div class="border rounded p-3 text-center bg-light"><small class="text-muted d-block">Total Refund</small><span class="h5 font-weight-bold text-warning">${formatMoney(e.TotalRefund)}</span></div></div>
                        `);

                        // Tab 4: Payments & Refunds
                        const payments = extractList(data.Payments || e.Payments);
                        let payHtml = "";
                        if (payments.length === 0) payHtml = '<tr><td colspan="6" class="text-center py-2 text-muted">No payments recorded.</td></tr>';
                        else {
                            payments.forEach(py => {
                                payHtml += `<tr><td>${formatDateDisplay(py.PaymentDate)}</td><td class="text-success font-weight-bold">${formatMoney(py.Amount)}</td><td>${py.PaymentMode}</td><td>${getReceiverName(py.PaymentReceiver || py.Receiver)}</td><td>${py.TransactionReference || '-'}</td><td>${py.Remarks || '-'}</td></tr>`;
                            });
                        }
                        $("#tbl_ViewPayments tbody").html(payHtml);

                        const refunds = extractList(data.Refunds || e.Refunds);
                        let refHtml = "";
                        if (refunds.length === 0) refHtml = '<tr><td colspan="6" class="text-center py-2 text-muted">No refunds.</td></tr>';
                        else {
                            refunds.forEach(rf => {
                                refHtml += `<tr><td>${formatDateDisplay(rf.RefundDate)}</td><td class="text-danger font-weight-bold">${formatMoney(rf.RefundAmount)}</td><td class="text-warning">${formatMoney(rf.RetentionAmount)}</td><td>${rf.RefundMode}</td><td>${rf.Reason || '-'}</td><td>${rf.TransactionReference || '-'}</td></tr>`;
                            });
                        }
                        $("#tbl_ViewRefunds tbody").html(refHtml);

                        $("#enrollDetailsModal").modal("show");
                    }
                },
                error: handleAjaxError
            });
        }

        function openAddPaymentModal(enrollmentId, name, totalFee, totalPaid, totalDue) {
            const numDue = parseFloat(totalDue) || 0;
            $("#pay_EnrollmentId").val(enrollmentId);
            $("#pay_MaxDueAmount").val(numDue);
            $("#pay_ParticipantName").text(name);
            $("#pay_CourseFee").text(parseFloat(totalFee).toFixed(2));
            $("#pay_TotalPaid").text(parseFloat(totalPaid).toFixed(2));
            $("#pay_RemainingDue").text(numDue.toFixed(2));

            $("#pay_Amount")
                .val(numDue.toFixed(2))
                .attr("max", numDue)
                .removeClass("is-invalid");
            $("#pay_Amount_Validation").addClass("d-none");

            const _payToday = new Date();
            const _payTodayStr = _payToday.getFullYear() + '-' + String(_payToday.getMonth() + 1).padStart(2, '0') + '-' + String(_payToday.getDate()).padStart(2, '0');
            $("#pay_PaymentDate").val(_payTodayStr);
            populateReceiverDropdown("#pay_PaymentReceiver", "-- Select Receiver --");
            $("#pay_PaymentReceiver").val("");
            $("#pay_TransactionReference").val("");
            $("#pay_Remarks").val("");
            $("#addPaymentModal").modal("show");
        }

        // Live validation on payment amount input
        $("#pay_Amount").off("input change").on("input change", function () {
            const entered = parseFloat($(this).val()) || 0;
            const maxDue = parseFloat($("#pay_MaxDueAmount").val()) || parseFloat($("#pay_RemainingDue").text().replace(/[^0-9.]/g, '')) || 0;

            if (maxDue > 0 && entered > maxDue) {
                $(this).addClass("is-invalid");
                $("#pay_Amount_Validation")
                    .text(`Payment amount (₹${entered.toFixed(2)}) cannot exceed due amount (₹${maxDue.toFixed(2)}).`)
                    .removeClass("d-none");
            } else {
                $(this).removeClass("is-invalid");
                $("#pay_Amount_Validation").addClass("d-none");
            }
        });

        function submitPayment() {
            const enrollmentId = parseInt($("#pay_EnrollmentId").val()) || 0;
            const amount = parseFloat($("#pay_Amount").val()) || 0;
            const maxDue = parseFloat($("#pay_MaxDueAmount").val()) || parseFloat($("#pay_RemainingDue").text().replace(/[^0-9.]/g, '')) || 0;

            const paymentDate = $("#pay_PaymentDate").val();
            const paymentMode = $("#pay_PaymentMode").val();
            const receiver = $("#pay_PaymentReceiver").val().trim();
            const txnRef = $("#pay_TransactionReference").val().trim();
            const remarks = $("#pay_Remarks").val().trim();

            if (amount <= 0 || !paymentDate) {
                toastr.warning("Payment amount must be greater than 0.", "Validation Error");
                return;
            }

            if (maxDue > 0 && amount > maxDue) {
                $("#pay_Amount").addClass("is-invalid");
                $("#pay_Amount_Validation")
                    .text(`Payment amount (₹${amount.toFixed(2)}) cannot exceed due amount (₹${maxDue.toFixed(2)}).`)
                    .removeClass("d-none");
                toastr.warning(`Payment amount (₹${amount.toFixed(2)}) cannot exceed due amount (₹${maxDue.toFixed(2)}).`, "Validation Error");
                return;
            }

            const dto = {
                EnrollmentId: enrollmentId,
                PaymentDate: paymentDate,
                Amount: amount,
                PaymentMode: paymentMode,
                PaymentReceiver: receiver,
                TransactionReference: txnRef,
                Remarks: remarks
            };

            showLoader();
            $.ajax({
                url: _BaseURL + "/CourseManagement/AddPayment",
                type: "POST",
                contentType: "application/json",
                data: JSON.stringify(dto),
                success: function (res) {
                    hideLoader();
                    if (isSuccessResponse(res)) {
                        toastr.success("Payment recorded successfully!", "Success");
                        if (res && res.StatusAutoConfirmed) {
                            setTimeout(function () {
                                toastr.success("Payment complete! Enrollment status has been automatically set to <strong>CONFIRMED</strong>.", "Status Updated", { timeOut: 5000, extendedTimeOut: 2000, enableHtml: true });
                            }, 500);
                        }
                        $("#addPaymentModal").modal("hide");
                        loadEnrollments(currentPage);
                    } else {
                        const errMsg = res.Response || (res.ErrorMassage ? res.ErrorMassage.join("<br/>") : "Payment validation failed.");
                        toastr.error(errMsg, "API Error");
                    }
                },
                error: handleAjaxError
            });
        }

        function confirmCancelEnrollment(enrollmentId, participantName) {
            showLoader();
            $.ajax({
                url: `${_BaseURL}/CourseManagement/GetEnrollmentDetails?id=${enrollmentId}`,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const data = extractObject(res) || {};
                    const e = data.Enrollment || data.enrollment || data;
                    const b = data.Batch || data.batch || e.Batch || e.batch || {};

                    let totalPaid = e.TotalPaid ?? e.PaidAmount ?? e.Paid ?? 0;
                    if ((totalPaid === 0 || totalPaid === undefined) && Array.isArray(e.Payments) && e.Payments.length > 0) {
                        totalPaid = e.Payments.reduce((sum, p) => sum + (p.Amount || 0), 0);
                    }
                    const retentionSetting = b.CancellationRetentionAmount ?? e.CancellationRetentionAmount ?? 2000;

                    const calc = calculateRetentionAndRefund(totalPaid, retentionSetting);

                    let htmlMsg = `<div class="text-start fs-6">
                        <p class="mb-2">Are you sure you want to cancel enrollment for <strong>${participantName}</strong>?</p>
                        <div class="bg-light p-3 rounded border mb-3">
                            <div><strong>Total Paid Amount:</strong> ${formatMoney(calc.totalPaid)}</div>
                            <div><strong>Non-Refundable Retention Amount:</strong> <span class="text-warning fw-bold">${formatMoney(calc.retentionAmount)}</span></div>
                            <div><strong>Calculated Refund Amount:</strong> <span class="text-danger fw-bold">${formatMoney(calc.refundAmount)}</span></div>
                        </div>
                    </div>`;

                    Swal.fire({
                        title: "Cancel Enrollment & Process Refund",
                        html: htmlMsg,
                        icon: "warning",
                        input: 'text',
                        inputPlaceholder: 'Enter cancellation reason...',
                        showCancelButton: true,
                        confirmButtonColor: "#dc3545",
                        confirmButtonText: "Yes, Cancel Enrollment"
                    }).then((result) => {
                        if (result.isConfirmed) {
                            const reason = result.value || "Cancelled by Admin";
                            showLoader();
                            $.ajax({
                                url: _BaseURL + "/CourseManagement/CancelEnrollment",
                                type: "POST",
                                contentType: "application/json",
                                data: JSON.stringify({
                                    EnrollmentId: enrollmentId,
                                    Reason: reason,
                                    RefundMode: "CASH",
                                    TotalPaid: calc.totalPaid,
                                    RetentionAmount: calc.retentionAmount,
                                    RefundAmount: calc.refundAmount
                                }),
                                success: function (res) {
                                    hideLoader();
                                    if (isSuccessResponse(res)) {
                                        let msg = `Enrollment cancelled successfully!<br/>`;
                                        msg += `Non-Refundable Retention: <b>${formatMoney(calc.retentionAmount)}</b><br/>`;
                                        msg += `Refund Amount: <b>${formatMoney(calc.refundAmount)}</b>`;
                                        Swal.fire("Cancelled", msg, "success");
                                        loadEnrollments(currentPage);
                                    } else {
                                        toastr.error(getApiErrorMessage(res, "Cancellation failed."), "Error");
                                    }
                                },
                                error: handleAjaxError
                            });
                        }
                    });
                },
                error: handleAjaxError
            });
        }

        function quickReconfirmEnrollment(enrollmentId, participantName, knownRefund, knownFee, knownPaid) {
            showLoader();
            $.ajax({
                url: `${_BaseURL}/CourseManagement/GetEnrollmentDetails?id=${enrollmentId}`,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const data = extractObject(res) || {};
                    const e = data.Enrollment || data.enrollment || data;
                    const p = data.Person || data.person || e.Person || e.person || data;
                    const b = data.Batch || data.batch || e.Batch || e.batch || data.Course || data.course || {};

                    const actualEnrollId = parseInt(e.CourseEnrollmentId || e.courseEnrollmentId || e.EnrollmentId || e.enrollmentId || e.Id || e.id || enrollmentId) || enrollmentId;
                    const personId = parseInt(p.PersonId || p.personId || e.PersonId || e.personId || data.PersonId || data.personId || 0) || null;
                    const batchId = parseInt(e.CourseBatchId || e.courseBatchId || e.BatchId || e.batchId || b.CourseBatchId || b.courseBatchId || b.BatchId || b.batchId || b.Id || b.id || 0) || 0;

                    const totalRefund = parseFloat(e.TotalRefund ?? e.totalRefund ?? knownRefund ?? 0) || 0;
                    const totalCourseFee = parseFloat(e.TotalCourseFee ?? e.totalCourseFee ?? b.TotalCourseFee ?? knownFee ?? 0) || 0;
                    const totalPaid = parseFloat(e.TotalPaid ?? e.totalPaid ?? knownPaid ?? 0) || 0;
                    const outstandingDue = Math.max(0, totalCourseFee - totalPaid + totalRefund);

                    // Build confirmation message
                    let htmlMsg = `<div class="text-start fs-6">`;
                    htmlMsg += `<p class="mb-2">Are you sure you want to re-confirm enrollment for <strong>${participantName}</strong>?</p>`;
                    htmlMsg += `<p class="text-muted small mb-2">Status will be updated from CANCELLED to CONFIRMED.</p>`;

                    if (totalRefund > 0) {
                        htmlMsg += `<div class="alert alert-warning p-2 mb-2">`;
                        htmlMsg += `<i class="fa fa-exclamation-triangle"></i> <strong>Refund Detected!</strong><br/>`;
                        htmlMsg += `This candidate previously received a refund of <strong class="text-danger">${formatMoney(totalRefund)}</strong>.<br/>`;
                        htmlMsg += `After re-confirming, candidate <strong>must pay the refunded amount</strong> to clear dues.`;
                        htmlMsg += `</div>`;
                        htmlMsg += `<div class="bg-light p-2 rounded border">`;
                        htmlMsg += `<div><strong>Course Fee:</strong> ${formatMoney(totalCourseFee)}</div>`;
                        htmlMsg += `<div><strong>Previously Paid:</strong> ${formatMoney(totalPaid)}</div>`;
                        htmlMsg += `<div><strong>Refund Given:</strong> <span class="text-danger">${formatMoney(totalRefund)}</span></div>`;
                        htmlMsg += `<div><strong>Outstanding Due to Collect:</strong> <span class="text-danger fw-bold">${formatMoney(outstandingDue)}</span></div>`;
                        htmlMsg += `</div>`;
                    }
                    htmlMsg += `</div>`;

                    Swal.fire({
                        title: "Re-Confirm Enrollment?",
                        html: htmlMsg,
                        icon: totalRefund > 0 ? "warning" : "question",
                        showCancelButton: true,
                        confirmButtonColor: "#198754",
                        confirmButtonText: totalRefund > 0 ? "Yes, Re-Confirm & Collect Payment" : "Yes, Re-Confirm",
                        cancelButtonText: "Cancel"
                    }).then((result) => {
                        if (result.isConfirmed) {
                            showLoader();

                            let dob = (p.DateOfBirth || p.dateOfBirth || e.DateOfBirth || e.dateOfBirth || "");
                            if (dob) {
                                dob = dob.toString().substring(0, 10);
                                if (dob.startsWith("0001") || parseInt(dob.substring(0, 4)) < 1900) dob = null;
                            } else {
                                dob = null;
                            }

                            let regDate = e.RegistrationDate || e.registrationDate || "";
                            if (regDate) {
                                regDate = regDate.toString().substring(0, 10);
                                if (regDate.startsWith("0001") || parseInt(regDate.substring(0, 4)) < 1900) regDate = new Date().toISOString().substring(0, 10);
                            } else {
                                regDate = new Date().toISOString().substring(0, 10);
                            }

                            const fullName = p.FullName || p.fullName || p.Name || p.name || p.ParticipantName || p.participantName || e.ParticipantName || e.participantName || participantName;
                            const phone = p.PhoneNumber || p.phoneNumber || p.Phone || p.phone || e.Phone || e.phone || "";

                            const updateDto = {
                                CourseEnrollmentId: actualEnrollId,
                                EnrollmentId: actualEnrollId,
                                Id: actualEnrollId,
                                PersonId: personId,
                                CourseBatchId: batchId,
                                RegistrationDate: regDate,
                                ReferencePerson: e.ReferencePerson || e.referencePerson || "",
                                FormSubmitted: e.FormSubmitted === true || e.formSubmitted === true || e.IsFormSubmitted === true,
                                EnrollmentStatus: "CONFIRMED",
                                Remarks: (e.Remarks || e.remarks || "").trim(),
                                Name: fullName,
                                FullName: fullName,
                                Phone: phone,
                                PhoneNumber: phone,
                                Email: p.Email || p.email || e.Email || e.email || "",
                                Gender: (p.Gender || p.gender || e.Gender || e.gender || "MALE").toString().toUpperCase(),
                                DateOfBirth: dob,
                                FatherMotherName: p.FatherMotherName || p.fatherMotherName || p.FatherOrMotherName || p.fatherOrMotherName || "",
                                FatherOrMotherName: p.FatherMotherName || p.fatherMotherName || p.FatherOrMotherName || p.fatherOrMotherName || "",
                                Address: p.Address || p.address || "",
                                Profession: p.Profession || p.profession || "",
                                BloodGroup: p.BloodGroup || p.bloodGroup || "",
                                FoodHabit: (p.FoodHabit || p.foodHabit || "VEG").toString().toUpperCase().includes("NON") ? "NON-VEG" : "VEG",
                                Height: p.Height !== undefined && p.Height !== null ? p.Height.toString() : (p.height !== undefined && p.height !== null ? p.height.toString() : null),
                                Weight: p.Weight !== undefined && p.Weight !== null ? p.Weight.toString() : (p.weight !== undefined && p.weight !== null ? p.weight.toString() : null),
                                PhysicalProblem: p.PhysicalProblem || p.physicalProblem || ""
                            };

                            $.ajax({
                                url: _BaseURL + "/CourseManagement/UpdateEnrollment",
                                type: "POST",
                                contentType: "application/json",
                                data: JSON.stringify(updateDto),
                                success: function (updateRes) {
                                    hideLoader();
                                    if (isSuccessResponse(updateRes)) {
                                        toastr.success(`Enrollment for ${participantName} re-confirmed successfully!`, "Success");
                                        loadEnrollments(currentPage);

                                        if (totalRefund > 0 && outstandingDue > 0) {
                                            setTimeout(function () {
                                                openAddPaymentModal(actualEnrollId, participantName, totalCourseFee, totalPaid, outstandingDue);
                                                toastr.info(`Please collect payment of <strong>${formatMoney(outstandingDue)}</strong> to cover refunded amount.`, "Payment Required", { timeOut: 8000, enableHtml: true });
                                            }, 600);
                                        }
                                    } else {
                                        const errMsg = updateRes.Response || updateRes.response || (updateRes.ErrorMassage ? updateRes.ErrorMassage.join("; ") : "Re-confirmation failed.");
                                        toastr.error(errMsg, "Error");
                                    }
                                },
                                error: handleAjaxError
                            });
                        }
                    });
                },
                error: function () {
                    hideLoader();
                    fallbackReconfirmEnrollment(enrollmentId, participantName);
                }
            });
        }

        function fallbackReconfirmEnrollment(enrollmentId, participantName) {
            showLoader();
            $.ajax({
                url: `${_BaseURL}/CourseManagement/GetEnrollmentById?id=${enrollmentId}`,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const data = extractObject(res);
                    if (!data) {
                        toastr.error("Could not load enrollment details.", "Error");
                        return;
                    }
                    const e = data.Enrollment || data.enrollment || data;
                    const p = data.Person || data.person || e.Person || e.person || data;
                    const b = data.Batch || data.batch || e.Batch || e.batch || data.Course || data.course || {};

                    const actualEnrollId = parseInt(e.CourseEnrollmentId || e.courseEnrollmentId || e.EnrollmentId || e.enrollmentId || e.Id || e.id || enrollmentId) || enrollmentId;
                    const personId = parseInt(p.PersonId || p.personId || e.PersonId || e.personId || data.PersonId || data.personId || 0) || null;
                    const batchId = parseInt(e.CourseBatchId || e.courseBatchId || e.BatchId || e.batchId || b.CourseBatchId || b.courseBatchId || b.BatchId || b.batchId || b.Id || b.id || 0) || 0;

                    const totalRefund = parseFloat(e.TotalRefund ?? e.totalRefund ?? 0) || 0;
                    const totalCourseFee = parseFloat(e.TotalCourseFee ?? e.totalCourseFee ?? b.TotalCourseFee ?? 0) || 0;
                    const totalPaid = parseFloat(e.TotalPaid ?? e.totalPaid ?? 0) || 0;
                    const outstandingDue = Math.max(0, totalCourseFee - totalPaid + totalRefund);

                    let dob = (p.DateOfBirth || p.dateOfBirth || e.DateOfBirth || e.dateOfBirth || "");
                    if (dob) {
                        dob = dob.toString().substring(0, 10);
                        if (dob.startsWith("0001") || parseInt(dob.substring(0, 4)) < 1900) dob = null;
                    } else {
                        dob = null;
                    }

                    let regDate = e.RegistrationDate || e.registrationDate || "";
                    if (regDate) {
                        regDate = regDate.toString().substring(0, 10);
                        if (regDate.startsWith("0001") || parseInt(regDate.substring(0, 4)) < 1900) regDate = new Date().toISOString().substring(0, 10);
                    } else {
                        regDate = new Date().toISOString().substring(0, 10);
                    }

                    const fullName = p.FullName || p.fullName || p.Name || p.name || p.ParticipantName || p.participantName || e.ParticipantName || e.participantName || participantName;
                    const phone = p.PhoneNumber || p.phoneNumber || p.Phone || p.phone || e.Phone || e.phone || "";

                    const dto = {
                        CourseEnrollmentId: actualEnrollId,
                        EnrollmentId: actualEnrollId,
                        Id: actualEnrollId,
                        PersonId: personId,
                        CourseBatchId: batchId,
                        RegistrationDate: regDate,
                        ReferencePerson: e.ReferencePerson || e.referencePerson || "",
                        FormSubmitted: e.FormSubmitted === true || e.formSubmitted === true || e.IsFormSubmitted === true,
                        EnrollmentStatus: "CONFIRMED",
                        Remarks: (e.Remarks || e.remarks || "").trim(),
                        Name: fullName,
                        FullName: fullName,
                        Phone: phone,
                        PhoneNumber: phone,
                        Email: p.Email || p.email || e.Email || e.email || "",
                        Gender: (p.Gender || p.gender || "MALE").toString().toUpperCase(),
                        DateOfBirth: dob,
                        FatherMotherName: p.FatherMotherName || p.fatherMotherName || p.FatherOrMotherName || p.fatherOrMotherName || "",
                        FatherOrMotherName: p.FatherMotherName || p.fatherMotherName || p.FatherOrMotherName || p.fatherOrMotherName || "",
                        Address: p.Address || p.address || "",
                        Profession: p.Profession || p.profession || "",
                        BloodGroup: p.BloodGroup || p.bloodGroup || "",
                        FoodHabit: (p.FoodHabit || p.foodHabit || "VEG").toString().toUpperCase().includes("NON") ? "NON-VEG" : "VEG",
                        Height: p.Height !== undefined && p.Height !== null ? p.Height.toString() : (p.height !== undefined && p.height !== null ? p.height.toString() : null),
                        Weight: p.Weight !== undefined && p.Weight !== null ? p.Weight.toString() : (p.weight !== undefined && p.weight !== null ? p.weight.toString() : null),
                        PhysicalProblem: p.PhysicalProblem || p.physicalProblem || ""
                    };

                    showLoader();
                    $.ajax({
                        url: _BaseURL + "/CourseManagement/UpdateEnrollment",
                        type: "POST",
                        contentType: "application/json",
                        data: JSON.stringify(dto),
                        success: function (updateRes) {
                            hideLoader();
                            if (isSuccessResponse(updateRes)) {
                                toastr.success(`Enrollment for ${participantName} re-confirmed successfully!`, "Success");
                                loadEnrollments(currentPage);

                                if (totalRefund > 0 && outstandingDue > 0) {
                                    setTimeout(function () {
                                        openAddPaymentModal(actualEnrollId, participantName, totalCourseFee, totalPaid, outstandingDue);
                                        toastr.info(`Please collect payment of <strong>${formatMoney(outstandingDue)}</strong> to cover refunded amount.`, "Payment Required", { timeOut: 8000, enableHtml: true });
                                    }, 600);
                                }
                            } else {
                                toastr.error(getApiErrorMessage(updateRes, "Re-confirmation failed."), "Error");
                            }
                        },
                        error: handleAjaxError
                    });
                },
                error: handleAjaxError
            });
        }
    }

    // ==========================================
    // 5. PAYMENTS MANAGEMENT PAGE
    // ==========================================
    if (controller_name === "coursemanagement" && action_name === "payments") {
        let currentPage = 1;
        const pageSize = 10;
        let currentPaymentsList = [];

        loadCourseDropdowns(["#paylist_FilterCourse"]);
        populateReceiverDropdown("#editpay_PaymentReceiver", "-- Select Receiver --");
        loadPayments(currentPage);

        $("#btnFilterPaymentsList").on("click", function () {
            currentPage = 1;
            loadPayments(currentPage);
        });

        $("#btnResetPaymentsList").on("click", function () {
            $("#paylist_FilterCourse").val("");
            $("#paylist_FilterYear").val("");
            $("#paylist_FilterMode").val("");
            $("#paylist_Search").val("");
            currentPage = 1;
            loadPayments(currentPage);
        });

        $("#btnSubmitUpdatePayment").off("click").on("click", function () {
            submitUpdatePayment();
        });

        function submitUpdatePayment() {
            const paymentId = parseInt($("#editpay_PaymentId").val()) || 0;
            const amount = parseFloat($("#editpay_Amount").val()) || 0;
            const paymentDate = $("#editpay_PaymentDate").val();
            const paymentMode = $("#editpay_PaymentMode").val();

            if (paymentId <= 0) {
                toastr.warning("Invalid Payment selected.", "Validation Error");
                return;
            }
            if (amount <= 0) {
                toastr.warning("Please enter a valid payment amount.", "Validation Error");
                return;
            }
            if (!paymentDate) {
                toastr.warning("Please select a valid payment date.", "Validation Error");
                return;
            }

            const dto = {
                PaymentId: paymentId,
                CoursePaymentId: paymentId,
                Id: paymentId,
                PaymentDate: paymentDate,
                Amount: amount,
                PaymentAmount: amount,
                PaymentMode: paymentMode,
                PaymentReceiver: $("#editpay_PaymentReceiver").val().trim(),
                TransactionReference: $("#editpay_TransactionReference").val().trim(),
                Remarks: $("#editpay_Remarks").val().trim()
            };

            showLoader();
            $.ajax({
                url: _BaseURL + "/CourseManagement/UpdatePayment",
                type: "POST",
                contentType: "application/json",
                data: JSON.stringify(dto),
                success: function (res) {
                    hideLoader();
                    if (isSuccessResponse(res)) {
                        toastr.success("Payment updated successfully!", "Success");
                        $("#editPaymentModal").modal("hide");
                        loadPayments(currentPage);
                    } else {
                        toastr.error(getApiErrorMessage(res, "Operation failed."), "Error");
                    }
                },
                error: handleAjaxError
            });
        }

        function loadPayments(page) {
            showLoader();
            const courseId = $("#paylist_FilterCourse").val();
            const year = $("#paylist_FilterYear").val();
            const mode = $("#paylist_FilterMode").val();
            const search = $("#paylist_Search").val();

            let url = `${_BaseURL}/CourseManagement/GetAllPayment?pageNumber=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}`;
            if (courseId) url += `&courseId=${courseId}`;
            if (year) url += `&year=${year}`;
            if (mode) url += `&paymentMode=${encodeURIComponent(mode)}`;

            $.ajax({
                url: url,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const list = extractList(res);
                    const totalRecords = res.TotalItem || res.TotalRecords || res.totalRecords || list.length;
                    bindPaymentsTable(list, page, totalRecords);
                },
                error: handleAjaxError
            });
        }

        function bindPaymentsTable(list, page, totalRecords) {
            // Only show candidates who have completed payment (amount > 0)
            const filteredList = (list || []).filter(item => {
                const amt = item.Amount !== undefined && item.Amount !== null ? parseFloat(item.Amount) : (item.PaymentAmount !== undefined ? parseFloat(item.PaymentAmount) : 0);
                return amt > 0;
            });

            currentPaymentsList = filteredList;
            const $tbody = $("#tbl_PaymentsList tbody");
            $tbody.empty();

            if (filteredList.length === 0) {
                $tbody.html('<tr><td colspan="10" class="text-center py-4 text-muted">No payments found.</td></tr>');
                $("#paymentRecordInfo").text("Showing 0 records");
                $("#paymentPagination").empty();
                return;
            }

            let html = "";
            const startIndex = (page - 1) * pageSize;

            filteredList.forEach((item, index) => {
                const paymentId = item.CoursePaymentId || item.PaymentId || item.Id || item.id || 0;
                const pName = item.ParticipantName || item.FullName || item.Name || item.PersonName || item.Person?.FullName || item.person?.FullName || '-';
                const regNo = item.RegistrationNumber || item.RegNo || item.RegistrationNo || (item.EnrollmentId ? 'REG-#' + item.EnrollmentId : '-');
                const pDate = item.PaymentDate || item.Paymentdate || item.Date || item.date || item.CreatedAt || '';
                const amt = item.Amount !== undefined && item.Amount !== null ? item.Amount : (item.PaymentAmount !== undefined ? item.PaymentAmount : 0);
                const pMode = item.PaymentMode || item.Paymentmode || item.Mode || 'CASH';
                const receiverRaw = item.PaymentReceiver || item.Paymentreceiver || item.Receiver || '';
                const receiver = getReceiverName(receiverRaw) || '-';
                const ref = item.TransactionReference || item.Transactionreference || item.TxnRef || '-';
                const remarks = item.Remarks || item.remarks || '-';

                html += `
                    <tr>
                        <td>${formatDateDisplay(pDate)}</td>
                        <td><span class="badge bg-light text-dark border font-monospace">${regNo}</span></td>
                        <td class="font-weight-bold text-dark">${pName}</td>
                        <td>${item.CourseName || '-'}<br/><span class="badge bg-light text-muted border">${item.CourseYear || '-'}</span></td>
                        <td class="text-end font-weight-bold text-success">${formatMoney(amt)}</td>
                        <td class="text-center"><span class="badge bg-info text-dark">${pMode}</span></td>
                        <td>${receiver}</td>
                        <td><span class="font-monospace small">${ref}</span></td>
                        <td class="small text-muted">${remarks}</td>
                        <td class="text-center">
                            <button type="button" class="btn btn-outline-warning btn-sm btnEditPayment" 
                                data-index="${index}" 
                                data-id="${paymentId}" 
                                title="Edit Payment">
                                <i class="fa fa-pencil"></i>
                            </button>
                        </td>
                    </tr>
                `;
            });

            $tbody.html(html);
            const filteredTotal = filteredList.length < pageSize ? startIndex + filteredList.length : totalRecords;
            $("#paymentRecordInfo").text(`Showing ${startIndex + 1} to ${Math.min(startIndex + pageSize, filteredTotal)} of ${filteredTotal} entries`);

            renderPaginationLocal("#paymentPagination", page, totalRecords, pageSize, function (newPage) {
                currentPage = newPage;
                loadPayments(currentPage);
            });

            $(".btnEditPayment").off("click").on("click", function () {
                const idx = $(this).data("index");
                const id = $(this).data("id");
                let item = currentPaymentsList[idx];
                if (!item || (item.CoursePaymentId || item.PaymentId || item.Id || item.id) != id) {
                    item = currentPaymentsList.find(x => (x.CoursePaymentId || x.PaymentId || x.Id || x.id) == id) || {};
                }

                const paymentId = item.CoursePaymentId || item.PaymentId || item.Id || item.id || id;
                const pName = item.ParticipantName || item.FullName || item.Name || item.PersonName || item.Person?.FullName || item.person?.FullName || '-';
                const regNo = item.RegistrationNumber || item.RegNo || item.RegistrationNo || (item.EnrollmentId ? 'REG-#' + item.EnrollmentId : '-');
                const rawDate = item.PaymentDate || item.Paymentdate || item.Date || item.date || item.CreatedAt || '';
                const pDate = rawDate ? (rawDate.length >= 10 ? rawDate.substring(0, 10) : rawDate) : new Date().toISOString().substring(0, 10);
                const amt = item.Amount !== undefined && item.Amount !== null ? item.Amount : (item.PaymentAmount !== undefined ? item.PaymentAmount : 0);
                const pMode = item.PaymentMode || item.Paymentmode || item.Mode || 'CASH';
                const receiver = item.PaymentReceiver || item.Paymentreceiver || item.Receiver || '';
                const ref = item.TransactionReference || item.Transactionreference || item.TxnRef || '';
                const remarks = item.Remarks || item.remarks || '';

                $("#editpay_PaymentId").val(paymentId);
                $("#editpay_ParticipantName").text(pName);
                $("#editpay_RegNo").text(regNo);
                $("#editpay_PaymentDate").val(pDate);
                $("#editpay_Amount").val(amt);
                $("#editpay_PaymentMode").val(pMode.toUpperCase());
                populateReceiverDropdown("#editpay_PaymentReceiver", "-- Select Receiver --", receiver);
                $("#editpay_TransactionReference").val(ref);
                $("#editpay_Remarks").val(remarks);

                $("#editPaymentModal").modal("show");
            });
        }
    }

    // ==========================================
    // 6. REFUNDS MANAGEMENT PAGE
    // ==========================================
    if (controller_name === "coursemanagement" && action_name === "refunds") {
        let currentPage = 1;
        const pageSize = 10;

        loadCourseDropdowns(["#refund_FilterCourse"]);
        loadRefunds(currentPage);

        $("#btnFilterRefunds").on("click", function () {
            currentPage = 1;
            loadRefunds(currentPage);
        });

        $("#btnResetRefunds").on("click", function () {
            $("#refund_FilterCourse").val("");
            $("#refund_FilterYear").val("");
            $("#refund_FilterMode").val("");
            $("#refund_Search").val("");
            currentPage = 1;
            loadRefunds(currentPage);
        });

        function loadRefunds(page) {
            showLoader();
            const courseId = $("#refund_FilterCourse").val();
            const year = $("#refund_FilterYear").val();
            const mode = $("#refund_FilterMode").val();
            const search = $("#refund_Search").val().trim().toLowerCase();

            let url = `${_BaseURL}/CourseManagement/GetAllRefund?pageNumber=1&pageSize=1000&search=${encodeURIComponent(search)}`;
            if (courseId) url += `&courseId=${courseId}`;
            if (year) url += `&year=${year}`;
            if (mode) url += `&refundMode=${encodeURIComponent(mode)}`;

            $.ajax({
                url: url,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    let refundApiList = extractList(res);

                    let enrollUrl = `${_BaseURL}/CourseManagement/GetAllEnrollment?pageNumber=1&pageSize=1000&status=CANCELLED`;
                    if (courseId) enrollUrl += `&courseId=${courseId}`;
                    if (year) enrollUrl += `&year=${year}`;

                    $.ajax({
                        url: enrollUrl,
                        type: "GET",
                        dataType: "json",
                        success: function (enrollRes) {
                            hideLoader();
                            const allEnrollments = extractList(enrollRes);

                            // STRICT FILTER: Only enrollments whose status is CANCELLED
                            const cancelledEnrollments = allEnrollments.filter(e => {
                                const st = (e.EnrollmentStatus || e.Status || '').toString().toUpperCase();
                                return st === "CANCELLED";
                            });

                            let combinedRefundList = [];
                            const processedEnrollmentIds = new Set();

                            cancelledEnrollments.forEach(e => {
                                const eId = e.CourseEnrollmentId || e.EnrollmentId;
                                if (eId) {
                                    processedEnrollmentIds.add(eId);

                                    const matchingApiRefund = refundApiList.find(r => (r.EnrollmentId || r.CourseEnrollmentId) == eId);

                                    let totalPaid = e.TotalPaid ?? e.PaidAmount ?? e.Paid ?? 0;
                                    if ((totalPaid === 0 || totalPaid === undefined) && Array.isArray(e.Payments) && e.Payments.length > 0) {
                                        totalPaid = e.Payments.reduce((s, p) => s + (p.Amount || 0), 0);
                                    }
                                    const retentionSetting = e.CancellationRetentionAmount ?? e.CourseBatch?.CancellationRetentionAmount ?? 2000;
                                    const calc = calculateRetentionAndRefund(totalPaid, retentionSetting);

                                    combinedRefundList.push({
                                        CourseRefundId: matchingApiRefund ? (matchingApiRefund.CourseRefundId || matchingApiRefund.Id || 0) : 0,
                                        EnrollmentId: eId,
                                        RegistrationNumber: e.RegistrationNumber || matchingApiRefund?.RegistrationNumber || ('REG-#' + eId),
                                        ParticipantName: e.ParticipantName || e.FullName || e.Name || e.Person?.FullName || matchingApiRefund?.ParticipantName || '-',
                                        CourseName: e.CourseName || e.Course?.CourseName || matchingApiRefund?.CourseName || '-',
                                        CourseYear: e.CourseYear || e.Year || matchingApiRefund?.CourseYear || '-',
                                        RefundDate: matchingApiRefund?.RefundDate || e.UpdatedAt || e.RegistrationDate || new Date().toISOString(),
                                        TotalPaid: matchingApiRefund?.TotalPaid ?? calc.totalPaid,
                                        RetentionAmount: matchingApiRefund?.RetentionAmount ?? calc.retentionAmount,
                                        RefundAmount: matchingApiRefund?.RefundAmount ?? calc.refundAmount,
                                        RefundMode: matchingApiRefund?.RefundMode || 'CASH',
                                        Reason: matchingApiRefund?.Reason || e.Remarks || 'Cancelled by Admin',
                                        TransactionReference: matchingApiRefund?.TransactionReference || '-'
                                    });
                                }
                            });

                            refundApiList.forEach(r => {
                                const eId = r.EnrollmentId || r.CourseEnrollmentId;
                                if (eId && !processedEnrollmentIds.has(eId)) {
                                    const matchingEnrollment = allEnrollments.find(e => (e.CourseEnrollmentId || e.EnrollmentId) == eId);
                                    const st = matchingEnrollment ? (matchingEnrollment.EnrollmentStatus || matchingEnrollment.Status || '').toString().toUpperCase() : 'CANCELLED';

                                    if (st === 'CANCELLED') {
                                        processedEnrollmentIds.add(eId);
                                        combinedRefundList.push(r);
                                    }
                                }
                            });

                            if (mode) {
                                combinedRefundList = combinedRefundList.filter(item => (item.RefundMode || 'CASH').toUpperCase() === mode.toUpperCase());
                            }

                            if (search) {
                                combinedRefundList = combinedRefundList.filter(item => {
                                    const name = (item.ParticipantName || '').toLowerCase();
                                    const reg = (item.RegistrationNumber || '').toLowerCase();
                                    const reason = (item.Reason || '').toLowerCase();
                                    return name.includes(search) || reg.includes(search) || reason.includes(search);
                                });
                            }

                            const totalRecords = combinedRefundList.length;
                            const startIndex = (page - 1) * pageSize;
                            const paginatedList = combinedRefundList.slice(startIndex, startIndex + pageSize);
                            bindRefundsTable(paginatedList, page, totalRecords);
                        },
                        error: function () {
                            hideLoader();
                            bindRefundsTable([], page, 0);
                        }
                    });
                },
                error: handleAjaxError
            });
        }

        function renderPaymentHistoryTable($container, payments, participantName) {
            $container.attr("data-loaded", "true");
            if (!payments || payments.length === 0) {
                $container.html('<div class="alert alert-light text-muted border mb-0 small"><i class="fa fa-info-circle me-1"></i>No payment transactions recorded for this candidate.</div>');
                return;
            }

            let totalPaidSum = 0;
            let rowsHtml = '';
            payments.forEach((p, idx) => {
                const amt = p.Amount ?? p.PaidAmount ?? p.AmountPaid ?? 0;
                totalPaidSum += parseFloat(amt) || 0;
                const pDate = p.PaymentDate || p.Date || p.CreatedAt || '-';
                const mode = p.PaymentMode || p.Mode || 'CASH';
                const ref = p.TransactionReference || p.ReceiptNumber || p.TransactionId || p.Remarks || '-';
                const st = p.PaymentStatus || p.Status || 'COMPLETED';

                let badgeClass = 'bg-success';
                if (st === 'PENDING') badgeClass = 'bg-warning text-dark';
                else if (st === 'CANCELLED' || st === 'FAILED') badgeClass = 'bg-danger';

                rowsHtml += `
                    <tr>
                        <td class="text-center font-weight-bold">${idx + 1}</td>
                        <td><i class="fa fa-calendar-check-o me-1 text-muted"></i>${formatDateDisplay(pDate)}</td>
                        <td class="text-end font-weight-bold text-success">${formatMoney(amt)}</td>
                        <td class="text-center"><span class="badge bg-secondary">${mode}</span></td>
                        <td><span class="font-monospace small text-dark">${ref}</span></td>
                        <td class="text-center"><span class="badge ${badgeClass}">${st}</span></td>
                    </tr>
                `;
            });

            const cardHtml = `
                <div class="card shadow-sm border p-3 bg-white rounded">
                    <div class="d-flex justify-content-between align-items-center mb-2 pb-2 border-bottom">
                        <h6 class="font-weight-bold text-primary mb-0">
                            <i class="fa fa-history me-2"></i>Payment Breakdown ${participantName ? 'for ' + participantName : ''}
                        </h6>
                        <span class="badge bg-primary fs-6">Total Payments: ${payments.length} (${formatMoney(totalPaidSum)})</span>
                    </div>
                    <div class="table-responsive">
                        <table class="table table-sm table-bordered table-striped align-middle mb-0 small">
                            <thead class="bg-dark text-white">
                                <tr>
                                    <th class="text-center" style="width: 50px;">#</th>
                                    <th>Payment Date</th>
                                    <th class="text-end">Amount ()</th>
                                    <th class="text-center">Payment Mode</th>
                                    <th>Receipt / Txn Ref</th>
                                    <th class="text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${rowsHtml}
                            </tbody>
                            <tfoot>
                                <tr class="table-light font-weight-bold">
                                    <td colspan="2" class="text-end">Total Amount Paid:</td>
                                    <td class="text-end text-success fs-6">${formatMoney(totalPaidSum)}</td>
                                    <td colspan="3"></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            `;

            $container.html(cardHtml);
        }

        function bindRefundsTable(list, page, totalRecords) {
            const $tbody = $("#tbl_RefundsList tbody");
            $tbody.empty();

            if (list.length === 0) {
                $tbody.html('<tr><td colspan="10" class="text-center py-4 text-muted">No refund history found.</td></tr>');
                $("#refundRecordInfo").text("Showing 0 records");
                $("#refundPagination").empty();
                return;
            }

            let html = "";
            const startIndex = (page - 1) * pageSize;

            list.forEach((item) => {
                const totalPaid = item.TotalPaid ?? item.totalPaid ?? item.PaidAmount ?? 0;
                const retentionAmt = item.RetentionAmount ?? item.retentionAmount ?? 0;
                const refundAmt = item.RefundAmount !== undefined && item.RefundAmount !== null 
                    ? item.RefundAmount 
                    : Math.max(0, totalPaid - retentionAmt);
                const enrollmentId = item.EnrollmentId || item.CourseEnrollmentId || 0;

                html += `
                    <tr class="refund-expand-row" data-enrollment-id="${enrollmentId}" title="Click to view candidate payment history">
                        <td><i class="fa fa-chevron-right me-2 text-primary expand-icon"></i>${formatDateDisplay(item.RefundDate || item.CreatedAt)}</td>
                        <td><span class="badge bg-light text-dark border font-monospace">${item.RegistrationNumber || 'REG-#' + enrollmentId}</span></td>
                        <td class="font-weight-bold text-dark">${item.ParticipantName || '-'}</td>
                        <td>${item.CourseName || '-'}<br/><span class="badge bg-light text-muted border">${item.CourseYear || '-'}</span></td>
                        <td class="text-end font-weight-bold">${formatMoney(totalPaid)}</td>
                        <td class="text-end text-warning font-weight-bold">${formatMoney(retentionAmt)}</td>
                        <td class="text-end text-danger font-weight-bold">${formatMoney(refundAmt)}</td>
                        <td class="text-center"><span class="badge bg-secondary">${item.RefundMode || 'CASH'}</span></td>
                        <td class="small">${item.Reason || '-'}</td>
                        <td><span class="font-monospace small">${item.TransactionReference || '-'}</span></td>
                    </tr>
                    <tr id="refund-details-${enrollmentId}" class="refund-details-row d-none bg-light">
                        <td colspan="10" class="p-3">
                            <div class="refund-details-content" data-loaded="false">
                                <div class="text-center py-3 text-muted">
                                    <i class="fa fa-spinner fa-spin me-2"></i>Loading candidate payment history...
                                </div>
                            </div>
                        </td>
                    </tr>
                `;
            });

            $tbody.html(html);
            $("#refundRecordInfo").text(`Showing ${startIndex + 1} to ${Math.min(startIndex + pageSize, totalRecords)} of ${totalRecords} entries`);

            $(".refund-expand-row").off("click").on("click", function () {
                const $row = $(this);
                const enrollmentId = $row.data("enrollment-id");
                const $detailsRow = $(`#refund-details-${enrollmentId}`);
                const $icon = $row.find(".expand-icon");
                const $content = $detailsRow.find(".refund-details-content");

                if ($detailsRow.hasClass("d-none")) {
                    $(".refund-details-row").addClass("d-none");
                    $(".expand-icon").removeClass("fa-chevron-down").addClass("fa-chevron-right");

                    $detailsRow.removeClass("d-none");
                    $icon.removeClass("fa-chevron-right").addClass("fa-chevron-down");

                    if ($content.attr("data-loaded") !== "true") {
                        const item = list.find(x => (x.EnrollmentId || x.CourseEnrollmentId) == enrollmentId);
                        if (item && Array.isArray(item.Payments) && item.Payments.length > 0) {
                            renderPaymentHistoryTable($content, item.Payments, item.ParticipantName);
                        } else if (enrollmentId > 0) {
                            $.ajax({
                                url: `${_BaseURL}/CourseManagement/GetEnrollmentPayments?enrollmentId=${enrollmentId}`,
                                type: "GET",
                                dataType: "json",
                                success: function (res) {
                                    const payments = extractList(res);
                                    renderPaymentHistoryTable($content, payments, item ? item.ParticipantName : '');
                                },
                                error: function () {
                                    $content.html('<div class="alert alert-warning mb-0 small"><i class="fa fa-exclamation-circle me-1"></i>Could not load payment history.</div>');
                                }
                            });
                        } else {
                            $content.html('<div class="text-muted small p-2"><i class="fa fa-info-circle me-1"></i>No payment history records found.</div>');
                        }
                    }
                } else {
                    $detailsRow.addClass("d-none");
                    $icon.removeClass("fa-chevron-down").addClass("fa-chevron-right");
                }
            });

            renderPaginationLocal("#refundPagination", page, totalRecords, pageSize, function (newPage) {
                currentPage = newPage;
                loadRefunds(currentPage);
            });
        }
    }

    // ==========================================
    // 7. OFFICIALS MANAGEMENT PAGE
    // ==========================================
    if (controller_name === "coursemanagement" && action_name === "officials_legacy") {
        let currentPage = 1;
        const pageSize = 10;

        loadCourseDropdowns(["#official_FilterCourse"]);
        loadBatchDropdowns(["#ddl_OfficialBatch"]);
        loadOfficials(currentPage);

        $("#btnAddNewOfficial").on("click", function () {
            resetOfficialModal();
            $("#officialModal").modal("show");
        });

        $("#btnFilterOfficials").on("click", function () {
            currentPage = 1;
            loadOfficials(currentPage);
        });

        $("#btnResetOfficials").on("click", function () {
            $("#official_FilterCourse").val("");
            $("#official_FilterYear").val("");
            $("#official_FilterRole").val("");
            $("#official_FilterPaymentStatus").val("");
            $("#official_Search").val("");
            currentPage = 1;
            loadOfficials(currentPage);
        });

        $("#btnSaveOfficial").on("click", function () {
            saveOfficial();
        });

        $(".calc-official-total").on("input change", function () {
            const h2d = parseFloat($("#txt_HowrahToDest").val()) || 0;
            const d2h = parseFloat($("#txt_DestToHowrah").val()) || 0;
            $("#txt_OfficialAmount").val((h2d + d2h).toFixed(2));
        });

        function loadOfficials(page) {
            showLoader();
            const courseId = $("#official_FilterCourse").val();
            const year = $("#official_FilterYear").val();
            const role = $("#official_FilterRole").val();
            const status = $("#official_FilterPaymentStatus").val();
            const search = $("#official_Search").val();

            let url = `${_BaseURL}/CourseManagement/GetAllCourseOfficial?pageNumber=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}`;
            if (courseId) url += `&courseId=${courseId}`;
            if (year) url += `&year=${year}`;
            if (role) url += `&role=${encodeURIComponent(role)}`;
            if (status) url += `&paymentStatus=${encodeURIComponent(status)}`;

            $.ajax({
                url: url,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const list = extractList(res);
                    const totalRecords = res.TotalItem || res.TotalRecords || res.totalRecords || list.length;
                    bindOfficialsTable(list, page, totalRecords);
                },
                error: handleAjaxError
            });
        }

        function bindOfficialsTable(list, page, totalRecords) {
            const $tbody = $("#tbl_Officials tbody");
            $tbody.empty();

            if (list.length === 0) {
                $tbody.html('<tr><td colspan="10" class="text-center py-4 text-muted">No course officials found.</td></tr>');
                $("#officialRecordInfo").text("Showing 0 records");
                $("#officialPagination").empty();
                return;
            }

            let html = "";
            const startIndex = (page - 1) * pageSize;

            list.forEach((item, index) => {
                const isPaid = item.PaymentStatus === "PAID";
                const statusBadge = isPaid
                    ? '<span class="badge bg-success">PAID</span>'
                    : '<span class="badge bg-warning text-dark">PENDING</span>';

                html += `
                    <tr>
                        <td>${startIndex + index + 1}</td>
                        <td class="font-weight-bold text-dark">${item.CourseOfficialName || '-'}</td>
                        <td>${item.CourseName || '-'}<br/><span class="badge bg-light text-muted border">${item.CourseYear || '-'}</span></td>
                        <td><span class="badge bg-info text-dark">${item.RoleName || '-'}</span></td>
                        <td class="text-end">${formatMoney(item.HowrahToDestination)}</td>
                        <td class="text-end">${formatMoney(item.DestinationToHowrah)}</td>
                        <td class="text-end font-weight-bold text-primary">${formatMoney(item.Amount)}</td>
                        <td class="text-center">${statusBadge}</td>
                        <td class="small text-muted">${item.Remarks || '-'}</td>
                        <td class="text-center">
                            <div class="btn-group btn-group-sm">
                                <button type="button" class="btn btn-outline-primary btnEditOfficial" data-id="${item.CourseOfficialId}" title="Edit Official">
                                    <i class="fa fa-pencil"></i>
                                </button>
                                <button type="button" class="btn ${isPaid ? 'btn-outline-warning' : 'btn-outline-success'} btnToggleOfficialStatus" data-id="${item.CourseOfficialId}" data-status="${isPaid ? 'PENDING' : 'PAID'}" title="Mark as ${isPaid ? 'PENDING' : 'PAID'}">
                                    <i class="fa ${isPaid ? 'fa-clock-o' : 'fa-check'}"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            });

            $tbody.html(html);
            $("#officialRecordInfo").text(`Showing ${startIndex + 1} to ${Math.min(startIndex + pageSize, totalRecords)} of ${totalRecords} entries`);

            renderPaginationLocal("#officialPagination", page, totalRecords, pageSize, function (newPage) {
                currentPage = newPage;
                loadOfficials(currentPage);
            });

            $(".btnEditOfficial").off("click").on("click", function () {
                const id = $(this).data("id");
                editOfficial(id);
            });

            $(".btnToggleOfficialStatus").off("click").on("click", function () {
                const id = $(this).data("id");
                const newStatus = $(this).data("status");
                updateOfficialStatus(id, newStatus);
            });
        }

        function resetOfficialModal() {
            $("#hdn_CourseOfficialId").val("0");
            $("#hdn_OfficialPersonId").val("0");
            $("#txt_OfficialName").val("");
            $("#ddl_OfficialBatch").val("");
            $("#txt_OfficialRole").val("Instructor");
            $("#ddl_OfficialPaymentStatus").val("PENDING");
            $("#txt_HowrahToDest").val("0");
            $("#txt_DestToHowrah").val("0");
            $("#txt_OfficialAmount").val("0");
            $("#txt_OfficialRemarks").val("");
            $("#officialModalTitle").html('<i class="fa fa-user-secret"></i> Add Course Official');
        }

        function editOfficial(id) {
            showLoader();
            $.ajax({
                url: `${_BaseURL}/CourseManagement/GetCourseOfficialById?id=${id}`,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const o = extractObject(res);
                    if (o) {
                        $("#hdn_CourseOfficialId").val(o.CourseOfficialId);
                        $("#hdn_OfficialPersonId").val(o.PersonId || 0);
                        $("#txt_OfficialName").val(o.CourseOfficialName);
                        $("#ddl_OfficialBatch").val(o.CourseBatchId);
                        $("#txt_OfficialRole").val(o.RoleName);
                        $("#ddl_OfficialPaymentStatus").val(o.PaymentStatus || "PENDING");
                        $("#txt_HowrahToDest").val(o.HowrahToDestination);
                        $("#txt_DestToHowrah").val(o.DestinationToHowrah);
                        $("#txt_OfficialAmount").val(o.Amount);
                        $("#txt_OfficialRemarks").val(o.Remarks);

                        $("#officialModalTitle").html('<i class="fa fa-pencil"></i> Edit Course Official');
                        $("#officialModal").modal("show");
                    } else {
                        toastr.warning("Could not load official details.", "Warning");
                    }
                },
                error: handleAjaxError
            });
        }

        function saveOfficial() {
            const officialId = parseInt($("#hdn_CourseOfficialId").val()) || 0;
            const personId = parseInt($("#hdn_OfficialPersonId").val()) || 0;
            const name = $("#txt_OfficialName").val().trim();
            const batchId = parseInt($("#ddl_OfficialBatch").val()) || 0;
            const role = $("#txt_OfficialRole").val();
            const status = $("#ddl_OfficialPaymentStatus").val();
            const h2d = parseFloat($("#txt_HowrahToDest").val()) || 0;
            const d2h = parseFloat($("#txt_DestToHowrah").val()) || 0;
            const amount = parseFloat($("#txt_OfficialAmount").val()) || 0;
            const remarks = $("#txt_OfficialRemarks").val().trim();

            if (!name || !batchId || !role) {
                toastr.warning("Official Name, Course Batch, and Role are required.", "Validation Error");
                return;
            }

            const dto = {
                CourseOfficialId: officialId,
                PersonId: personId,
                OfficialName: name,
                CourseOfficialName: name,

                CourseBatchId: batchId,
                Role: role,
                RoleName: role,
                PaymentStatus: status,
                HowrahToDestination: h2d ? h2d.toString() : "0",
                DestinationToHowrah: d2h ? d2h.toString() : "0",
                Amount: amount,
                Remarks: remarks
            };

            const isEdit = officialId > 0;
            const endpoint = isEdit ? "/CourseManagement/UpdateCourseOfficial" : "/CourseManagement/AddCourseOfficial";

            showLoader();
            $.ajax({
                url: _BaseURL + endpoint,
                type: "POST",
                contentType: "application/json",
                data: JSON.stringify(dto),
                success: function (res) {
                    hideLoader();
                    if (isSuccessResponse(res)) {
                        toastr.success(isEdit ? "Official updated!" : "Official added successfully!", "Success");
                        $("#officialModal").modal("hide");
                        loadOfficials(currentPage);
                    } else {
                        toastr.error(getApiErrorMessage(res, "Operation failed."), "Error");
                    }
                },
                error: handleAjaxError
            });
        }

        function updateOfficialStatus(id, newStatus) {
            showLoader();
            $.ajax({
                url: `${_BaseURL}/CourseManagement/UpdateCourseOfficialPaymentStatus?id=${id}&paymentStatus=${newStatus}`,
                type: "POST",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    if (isSuccessResponse(res)) {
                        toastr.success(`Payment status marked as ${newStatus}!`, "Success");
                        loadOfficials(currentPage);
                    } else {
                        toastr.error(getApiErrorMessage(res, "Failed to update status."), "Error");
                    }
                },
                error: handleAjaxError
            });
        }
    }

    // ==========================================
    // 8. EXPENSES MANAGEMENT PAGE
    // ==========================================
    if (controller_name === "coursemanagement" && action_name === "expenses") {
        let currentPage = 1;
        const pageSize = 10;
        let cachedExpensesById = {};

        loadCourseDropdowns(["#expense_FilterCourse"]);
        loadBatchDropdowns(["#ddl_ExpenseBatch"]);
        populateReceiverDropdown("#txt_PaidBy", "-- Select Paid By --");
        loadExpenseCategoriesWise(function() {
            populateExpenseCategoryDropdown("#expense_FilterCategory", "All Categories");
            populateExpenseCategoryDropdown("#ddl_ExpenseCategory", "-- Select Category --");
        });
        loadExpenses(currentPage);

        $("#btnAddNewExpense").on("click", function () {
            resetExpenseModal();
            $("#expenseModal").modal("show");
        });

        $("#btnFilterExpenses").on("click", function () {
            currentPage = 1;
            loadExpenses(currentPage);
        });

        $("#btnResetExpenses").on("click", function () {
            $("#expense_FilterCourse").val("").trigger("change");
            $("#expense_FilterYear").val("");
            $("#expense_FilterCategory").val("");
            $("#expense_FilterPaymentMode").val("");
            $("#expense_Search").val("");
            $("#expense_DateFrom").val("");
            $("#expense_DateTo").val("");
            currentPage = 1;
            loadExpenses(currentPage);
        });

        $("#btnSaveExpense").on("click", function () {
            saveExpense();
        });

        $("#btnEditFromViewExpense").on("click", function () {
            const id = parseInt($("#hdn_ViewExpenseId").val()) || 0;
            $("#viewExpenseModal").modal("hide");
            if (id > 0) {
                editExpense(id);
            }
        });

        function loadExpenses(page) {
            showLoader();
            const courseId = $("#expense_FilterCourse").val();
            const year = $("#expense_FilterYear").val();
            const category = $("#expense_FilterCategory").val();
            const mode = $("#expense_FilterPaymentMode").val();
            const search = $("#expense_Search").val();
            const dateFrom = $("#expense_DateFrom").val();
            const dateTo = $("#expense_DateTo").val();

            let url = `${_BaseURL}/CourseManagement/GetAllCourseExpense?pageNumber=${page}&pageSize=${pageSize}&search=${encodeURIComponent(search)}`;
            if (courseId) url += `&courseId=${courseId}`;
            if (year) url += `&year=${year}`;
            if (category) url += `&category=${encodeURIComponent(category)}`;
            if (mode) url += `&paymentMode=${encodeURIComponent(mode)}`;
            if (dateFrom) url += `&dateFrom=${dateFrom}`;
            if (dateTo) url += `&dateTo=${dateTo}`;

            $.ajax({
                url: url,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const list = extractList(res);
                    const totalRecords = res.TotalItem || res.TotalRecords || res.totalRecords || list.length;
                    bindExpensesTable(list, page, totalRecords);
                },
                error: handleAjaxError
            });
        }

        function bindExpensesTable(list, page, totalRecords) {
            const $tbody = $("#tbl_Expenses tbody");
            $tbody.empty();
            cachedExpensesById = {};

            if (list.length === 0) {
                $tbody.html('<tr><td colspan="9" class="text-center py-4 text-muted">No expenses recorded.</td></tr>');
                $("#expenseRecordInfo").text("Showing 0 records");
                $("#expensePagination").empty();
                return;
            }

            let html = "";
            const startIndex = (page - 1) * pageSize;

            list.forEach((item) => {
                const expId = item.ExpenseId || item.CourseExpenseId || item.Id || 0;
                if (expId) cachedExpensesById[expId] = item;

                html += `
                    <tr>
                        <td>${formatDateDisplay(item.ExpenseDate)}</td>
                        <td>${escapeHtml(item.CourseName || '-')}<br/><span class="badge bg-light text-muted border">${escapeHtml(String(item.CourseYear || '-'))}</span></td>
                        <td><span class="badge bg-secondary">${escapeHtml(item.ExpenseCategory || 'General')}</span></td>
                        <td class="font-weight-bold text-dark">${escapeHtml(item.Description || '-')}</td>
                        <td class="text-end font-weight-bold text-danger">${formatMoney(item.Amount)}</td>
                        <td>${escapeHtml(getReceiverName(item.PaidBy) || item.PaidBy || '-')}</td>
                        <td class="text-center"><span class="badge bg-info text-dark">${escapeHtml(item.PaymentMode || 'CASH')}</span></td>
                        <td class="small text-muted">${escapeHtml(item.Remarks || '-')}</td>
                        <td class="text-center">
                            <div class="btn-group btn-group-sm">
                                <button type="button" class="btn btn-outline-info btnViewExpense" data-id="${expId}" title="View Expense">
                                    <i class="fa fa-eye"></i>
                                </button>
                                <button type="button" class="btn btn-outline-primary btnEditExpense" data-id="${expId}" title="Edit Expense">
                                    <i class="fa fa-pencil"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            });

            $tbody.html(html);
            $("#expenseRecordInfo").text(`Showing ${startIndex + 1} to ${Math.min(startIndex + pageSize, totalRecords)} of ${totalRecords} entries`);

            renderPaginationLocal("#expensePagination", page, totalRecords, pageSize, function (newPage) {
                currentPage = newPage;
                loadExpenses(currentPage);
            });

            $(".btnViewExpense").off("click").on("click", function () {
                const id = $(this).data("id");
                viewExpense(id);
            });

            $(".btnEditExpense").off("click").on("click", function () {
                const id = $(this).data("id");
                editExpense(id);
            });
        }

        function resolveExpenseById(id, callback) {
            const numId = parseInt(id, 10) || 0;
            if (numId > 0 && cachedExpensesById[numId]) {
                callback(cachedExpensesById[numId]);
                return;
            }
            if (numId <= 0) {
                toastr.warning("Invalid expense ID.", "Warning");
                return;
            }
            showLoader();
            $.ajax({
                url: `${_BaseURL}/CourseManagement/GetCourseExpenseById?id=${numId}`,
                type: "GET",
                dataType: "json",
                success: function (res) {
                    hideLoader();
                    const list = extractList(res);
                    let ex = null;
                    if (list && list.length > 0) {
                        ex = list.find(x => (parseInt(x.ExpenseId || x.CourseExpenseId || x.Id, 10) || 0) === numId) || null;
                    } else {
                        const obj = extractObject(res);
                        if (obj && (parseInt(obj.ExpenseId || obj.CourseExpenseId || obj.Id, 10) || 0) === numId) {
                            ex = obj;
                        }
                    }
                    if (ex) {
                        callback(ex);
                    } else {
                        toastr.warning("Could not load expense details.", "Warning");
                    }
                },
                error: handleAjaxError
            });
        }

        function viewExpense(id) {
            resolveExpenseById(id, function (ex) {
                const expId = ex.ExpenseId || ex.CourseExpenseId || ex.Id || id;
                const paidByDisplay = getReceiverName(ex.PaidBy) || ex.PaidBy || "-";
                const courseYearText = ex.CourseYear ? ` (${ex.CourseYear})` : "";
                $("#hdn_ViewExpenseId").val(expId);
                $("#view_ExpenseContent").html(`
                    <div class="col-md-4 col-sm-6">
                        <small class="text-muted d-block">Expense Date</small>
                        <span class="fw-semibold text-dark">${escapeHtml(formatDateDisplay(ex.ExpenseDate) || "-")}</span>
                    </div>
                    <div class="col-md-4 col-sm-6">
                        <small class="text-muted d-block">Course &amp; Batch</small>
                        <span class="fw-semibold text-dark">${escapeHtml((ex.CourseName || "-") + courseYearText)}</span>
                    </div>
                    <div class="col-md-4 col-sm-6">
                        <small class="text-muted d-block">Category</small>
                        <span class="badge bg-secondary">${escapeHtml(ex.ExpenseCategory || "General")}</span>
                    </div>
                    <div class="col-md-4 col-sm-6">
                        <small class="text-muted d-block">Amount</small>
                        <span class="h5 fw-bold text-danger mb-0">${formatMoney(ex.Amount)}</span>
                    </div>
                    <div class="col-md-4 col-sm-6">
                        <small class="text-muted d-block">Paid By</small>
                        <span class="fw-semibold text-dark">${escapeHtml(paidByDisplay)}</span>
                    </div>
                    <div class="col-md-4 col-sm-6">
                        <small class="text-muted d-block">Payment Mode</small>
                        <span class="badge bg-info text-dark">${escapeHtml(ex.PaymentMode || "CASH")}</span>
                    </div>
                    <div class="col-md-12">
                        <small class="text-muted d-block mb-1">Description</small>
                        <div class="border rounded p-2 bg-light text-dark" style="white-space: pre-wrap; word-break: break-word;">${escapeHtml(ex.Description || "-")}</div>
                    </div>
                    <div class="col-md-12">
                        <small class="text-muted d-block mb-1">Remarks</small>
                        <div class="border rounded p-2 bg-light text-muted" style="white-space: pre-wrap; word-break: break-word;">${escapeHtml(ex.Remarks || "-")}</div>
                    </div>
                `);
                $("#viewExpenseModal").modal("show");
            });
        }

        function setExpenseDateInput(dateStr) {
            const val = dateStr || "";
            $("#txt_ExpenseDate").val(val);
            const fp = $("#txt_ExpenseDate")[0] && $("#txt_ExpenseDate")[0]._flatpickr;
            if (fp) {
                fp.setDate(val || null, false);
            }
        }

        function resetExpenseModal() {
            $("#hdn_CourseExpenseId").val("0");
            $("#ddl_ExpenseBatch").val("").trigger("change");
            const _today = new Date();
            const _todayStr = _today.getFullYear() + '-' + String(_today.getMonth() + 1).padStart(2, '0') + '-' + String(_today.getDate()).padStart(2, '0');
            setExpenseDateInput(_todayStr);
            populateExpenseCategoryDropdown("#ddl_ExpenseCategory", "-- Select Category --");
            $("#txt_ExpenseAmount").val("");
            populateReceiverDropdown("#txt_PaidBy", "-- Select Paid By --");
            $("#txt_PaidBy").val("");
            $("#ddl_ExpensePaymentMode").val("CASH");
            $("#txt_ExpenseDescription").val("");
            $("#txt_ExpenseRemarks").val("");
            $("#expenseModalTitle").html('<i class="fa fa-credit-card"></i> Add Course Expense');
        }

        function editExpense(id) {
            resolveExpenseById(id, function (ex) {
                const expId = ex.ExpenseId || ex.CourseExpenseId || ex.Id || id;
                $("#hdn_CourseExpenseId").val(expId);

                const batchId = ex.CourseBatchId ? String(ex.CourseBatchId) : "";
                if (batchId) {
                    if ($("#ddl_ExpenseBatch").find(`option[value="${batchId}"]`).length === 0) {
                        const label = `${ex.CourseName || 'Batch'} ${ex.CourseYear ? '(' + ex.CourseYear + ')' : ''}`.trim();
                        $("#ddl_ExpenseBatch").append(`<option value="${escapeHtml(batchId)}">${escapeHtml(label)}</option>`);
                    }
                    $("#ddl_ExpenseBatch").val(batchId).trigger("change");
                } else {
                    $("#ddl_ExpenseBatch").val("").trigger("change");
                }

                const expDateStr = ex.ExpenseDate ? ex.ExpenseDate.toString().substring(0, 10) : "";
                setExpenseDateInput(expDateStr);

                populateExpenseCategoryDropdown("#ddl_ExpenseCategory", "-- Select Category --", ex.ExpenseCategory || "");
                $("#txt_ExpenseAmount").val(ex.Amount !== undefined && ex.Amount !== null ? ex.Amount : "");
                populateReceiverDropdown("#txt_PaidBy", "-- Select Paid By --", ex.PaidBy || "");
                $("#ddl_ExpensePaymentMode").val(ex.PaymentMode || "CASH");
                $("#txt_ExpenseDescription").val(ex.Description || "");
                $("#txt_ExpenseRemarks").val(ex.Remarks || "");

                $("#expenseModalTitle").html('<i class="fa fa-pencil"></i> Edit Course Expense');
                $("#expenseModal").modal("show");
            });
        }

        function saveExpense() {
            const expenseId = parseInt($("#hdn_CourseExpenseId").val()) || 0;
            const batchId = parseInt($("#ddl_ExpenseBatch").val()) || 0;
            const expenseDate = $("#txt_ExpenseDate").val();
            const category = $("#ddl_ExpenseCategory").val();
            const amount = parseFloat($("#txt_ExpenseAmount").val()) || 0;
            const paidBy = $("#txt_PaidBy").val().trim();
            const mode = $("#ddl_ExpensePaymentMode").val();
            const desc = $("#txt_ExpenseDescription").val().trim();
            const remarks = $("#txt_ExpenseRemarks").val().trim();

            if (!batchId || !expenseDate || !category || amount <= 0 || !desc) {
                toastr.warning("Please fill in batch, date, category, valid amount (> 0), and description.", "Validation Error");
                return;
            }

            const dto = {
                ExpenseId: expenseId,
                CourseExpenseId: expenseId,
                CourseBatchId: batchId,
                ExpenseDate: expenseDate,
                ExpenseCategory: category,
                Amount: amount,
                PaidBy: paidBy,
                PaymentMode: mode,
                Description: desc,
                Remarks: remarks
            };

            const isEdit = expenseId > 0;
            const endpoint = isEdit ? "/CourseManagement/UpdateCourseExpense" : "/CourseManagement/AddCourseExpense";

            showLoader();
            $.ajax({
                url: _BaseURL + endpoint,
                type: "POST",
                contentType: "application/json",
                data: JSON.stringify(dto),
                success: function (res) {
                    hideLoader();
                    if (isSuccessResponse(res)) {
                        toastr.success(isEdit ? "Expense updated!" : "Expense recorded successfully!", "Success");
                        $("#expenseModal").modal("hide");
                        loadExpenses(currentPage);
                    } else {
                        toastr.error(getApiErrorMessage(res, "Operation failed."), "Error");
                    }
                },
                error: handleAjaxError
            });
        }
    }

    // ==========================================
    // 9. REPORTS & FINANCIAL ANALYTICS PAGE
    // ==========================================
    if (controller_name === "coursemanagement" && action_name === "reports") {
        var currentReportEnrollList = [];
        var reportAllPayments = [];
        var reportAllRefunds = [];
        var reportAllExpenses = [];
        var reportAllOfficials = [];

        loadCourseDropdowns(["#report_FilterCourse"]);
        populateReceiverDropdown("#rep_ReceiverFilter", "All Receivers");
        loadReportsData();

        $("#btnFilterReports").off("click").on("click", function (e) {
            e.preventDefault();
            loadReportsData();
        });

        $("#report_FilterGender, #report_FilterFoodHabit").off("change").on("change", function () {
            loadReportsData();
        });

        $("#btnResetReports").off("click").on("click", function (e) {
            e.preventDefault();
            $("#report_FilterCourse").val("").trigger("change");
            $("#report_FilterYear").val(new Date().getFullYear());
            $("#report_FilterGender").val("");
            $("#report_FilterFoodHabit").val("");
            $("#report_DateFrom").val("");
            $("#report_DateTo").val("");
            $("#rep_ReceiverFilter").val("");
            loadReportsData();
        });

        $("#rep_ReceiverFilter").off("change").on("change", function () {
            renderReceiverSummary();
        });

        $("#btnToggleReceiverTxns").off("click").on("click", function () {
            const $container = $("#rep_ReceiverTxnsContainer");
            const $lbl = $("#lblToggleReceiverTxns");
            const $icon = $(this).find("i");
            if ($container.is(":visible")) {
                $container.slideUp(200);
                $lbl.text("Show Transactions");
                $icon.removeClass("fa-chevron-up").addClass("fa-chevron-down");
            } else {
                $container.slideDown(200);
                $lbl.text("Hide Transactions");
                $icon.removeClass("fa-chevron-down").addClass("fa-chevron-up");
            }
        });

        $("#btnPrintReport").off("click").on("click", function (e) {
            e.preventDefault();
            const courseId = $("#report_FilterCourse").val();
            const year = $("#report_FilterYear").val();
            const dateFrom = $("#report_DateFrom").val();
            const dateTo = $("#report_DateTo").val();

            const $btn = $(this);
            const origHtml = $btn.html();
            $btn.prop("disabled", true).html('<i class="fa fa-spinner fa-spin me-1"></i> Generating...');

            const payload = {
                Enrollments: currentReportEnrollList || [],
                Payments: reportAllPayments || [],
                Refunds: reportAllRefunds || [],
                Officials: reportAllOfficials || [],
                Expenses: reportAllExpenses || [],
                Year: year ? parseInt(year) : new Date().getFullYear(),
                CourseId: courseId ? parseInt(courseId) : null,
                DateFrom: dateFrom || null,
                DateTo: dateTo || null
            };

            fetch(_BaseURL + "/CourseManagement/ExportCourseExcelReport", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(payload)
            })
            .then(function (res) {
                if (!res.ok) throw new Error("Server error: " + res.status);
                return res.blob();
            })
            .then(function (blob) {
                $btn.prop("disabled", false).html(origHtml);
                const reportYear = year || new Date().getFullYear();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `ClimbersCircle_CourseReport_${reportYear}.xlsx`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                window.URL.revokeObjectURL(url);
            })
            .catch(function (err) {
                $btn.prop("disabled", false).html(origHtml);
                console.warn("Direct POST export failed, trying GET fallback...", err);
                let params = [];
                if (courseId) params.push("courseId=" + encodeURIComponent(courseId));
                if (year) params.push("year=" + encodeURIComponent(year));
                if (dateFrom) params.push("dateFrom=" + encodeURIComponent(dateFrom));
                if (dateTo) params.push("dateTo=" + encodeURIComponent(dateTo));
                const url = _BaseURL + "/CourseManagement/ExportCourseExcelReport" + (params.length > 0 ? "?" + params.join("&") : "");
                window.location.href = url;
            });
        });


        function isOfficialSegment(name) {
            const n = (name || '').toUpperCase();
            return n.includes('OFFICIAL') || n.includes('OFFICAL');
        }

        function buildSegmentDue(seg) {
            const collected = seg.TotalCollected ?? seg.totalCollected ?? seg.TotalCollection ?? seg.totalCollection ?? seg.TotalPaid ?? seg.totalPaid ?? 0;
            // SP OPERATION_ID=30 returns ExpectedIncome (fee for non-cancelled) — use it for due calc
            const expectedIncome = seg.ExpectedIncome ?? seg.expectedIncome ?? seg.TotalFee ?? seg.totalFee ?? seg.TotalCourseFee ?? seg.totalCourseFee ?? 0;
            let due = seg.TotalDue ?? seg.totalDue ?? 0;
            if (expectedIncome > 0) {
                due = Math.max(0, expectedIncome - collected);
            }
            return due;
        }

        function getNormalizedReportGender(item) {
            const rawG = (item.Gender || item.gender || item.Person?.Gender || item.person?.Gender || "").toString().trim().toUpperCase();
            if (rawG === "M" || rawG === "MALE") return "MALE";
            if (rawG === "F" || rawG === "FEMALE") return "FEMALE";
            return rawG;
        }

        function getNormalizedReportFoodHabit(item) {
            const rawF = (item.FoodHabit || item.foodHabit || item.Person?.FoodHabit || item.person?.FoodHabit || "").toString().trim().toUpperCase().replace(/[\s_]+/g, "-");
            if (rawF === "NON-VEG" || rawF === "NONVEG") return "NON-VEG";
            if (rawF === "VEG" || rawF === "VEGETARIAN") return "VEG";
            return rawF;
        }

        function matchesReportDemographicFilter(item, filterGender, filterFoodHabit) {
            if (filterGender && getNormalizedReportGender(item) !== filterGender) return false;
            if (filterFoodHabit && getNormalizedReportFoodHabit(item) !== filterFoodHabit) return false;
            return true;
        }

        var currentOfficialPaid = 0;

        function syncFinancialSummaryCard(totalCol, totalRef, totalExp, officialPaidVal) {
            const offPaid = officialPaidVal !== undefined ? officialPaidVal : currentOfficialPaid;
            const netInc = (parseFloat(totalCol) || 0) - (parseFloat(totalRef) || 0) - (parseFloat(totalExp) || 0) - (parseFloat(offPaid) || 0);
            $("#rep_FinCollection").text(formatMoney(totalCol));
            $("#rep_FinRefund").text(formatMoney(totalRef));
            $("#rep_FinExpense").text(formatMoney(totalExp));
            $("#rep_FinOfficialPaid").text(formatMoney(offPaid));
            $("#rep_NetCourseIncome").text(formatMoney(netInc));
        }

        function renderSegmentTable(segments, enrollList, hasEnrollData, expenseList, courseId, useFilteredEnrollTotals) {
            let regularSegs = (segments || []).filter(s => !isOfficialSegment(s.CourseName || s.courseName || s.Name || s.name || ''));
            if (courseId) {
                const targetCId = parseInt(courseId, 10);
                regularSegs = regularSegs.filter(s => parseInt(s.CourseId || s.courseId || 0, 10) === targetCId);
            }
            const segHtml = buildSegmentRowsHtml(regularSegs, enrollList, hasEnrollData, "No segment summary available.", expenseList, !!useFilteredEnrollTotals);
            $("#rep_SegmentTable tbody").html(segHtml);
        }

        function loadOfficialsForReport(year, courseId, expenseList) {
            if (courseId && parseInt(courseId, 10) !== 5) {
                reportAllOfficials = [];
                $("#rep_OfficialsSection").hide();
                return;
            }

            let offQuery = "?pageNumber=1&pageSize=10000";
            if (year) offQuery += `&year=${year}`;
            if (courseId) offQuery += `&courseId=${courseId}`;

            const filterGender = ($("#report_FilterGender").val() || "").toString().trim().toUpperCase();
            const filterFoodHabit = ($("#report_FilterFoodHabit").val() || "").toString().trim().toUpperCase();

            fetchAllPaginated(_BaseURL + "/CourseManagement/GetAllCourseOfficial" + offQuery, function (rawList) {
                let list = (rawList || []).filter(item => {
                    const cId = parseInt(item.CourseId || item.Course?.CourseId || item.CourseBatch?.CourseId || 0);
                    const cName = (item.CourseName || item.courseName || item.Name || item.name || item.Course?.CourseName || '').toString().toUpperCase();
                    const isOff = cId === 5 || cName.includes("OFFICIAL") || cName.includes("OFFICAL");
                    return isOff && matchesReportDemographicFilter(item, filterGender, filterFoodHabit);
                });
                reportAllOfficials = list;
                renderOfficialsTable(list, "#rep_OfficialsTable tbody", "#rep_OfficialsSection", expenseList);
            }, function () {
                $("#rep_OfficialsSection").hide();
            });
        }

        function renderYearTable(years, enrollList, hasEnrollData) {
            const activeParticipants = (enrollList || []).filter(isParticipantActive);
            const useEnrollCounts = hasEnrollData || (Array.isArray(enrollList) && enrollList.length > 0);
            let yrHtml = "";
            if (!years || years.length === 0) {
                yrHtml = '<tr><td colspan="7" class="text-center py-4 text-muted">No year-wise records found.</td></tr>';
            } else {
                years.forEach(yr => {
                    const cYear = yr.CourseYear || yr.courseYear || yr.Year || yr.year || '-';
                    const cName = yr.CourseName || yr.courseName || yr.Name || yr.name || 'All Courses';
                    const cId = yr.CourseId || yr.courseId || 0;

                    let pCount = yr.ParticipantCount ?? yr.participantCount ?? yr.TotalParticipants ?? yr.totalParticipants ?? 0;
                    if (useEnrollCounts) {
                        const yrActiveList = activeParticipants.filter(e => {
                            const eYear = e.CourseYear || e.Year || e.BatchYear || 0;
                            const matchYear = !cYear || cYear === '-' || parseInt(eYear) === parseInt(cYear) || !eYear;
                            const matchCourse = (cName === 'All Courses' || !cName) ? true : isParticipantMatchSegment(e, cId, cName);
                            return matchYear && matchCourse;
                        });
                        pCount = yrActiveList.length;
                    }

                    const collected = yr.TotalCollected ?? yr.totalCollected ?? yr.TotalCollection ?? yr.totalCollection ?? yr.TotalPaid ?? yr.totalPaid ?? 0;
                    const refund = yr.TotalRefund ?? yr.totalRefund ?? 0;
                    const expense = yr.TotalExpense ?? yr.totalExpense ?? 0;
                    
                    let netInc = yr.NetIncome ?? yr.netIncome ?? yr.NetCourseIncome ?? yr.netCourseIncome;
                    if (netInc === undefined || netInc === null || isNaN(netInc)) {
                        netInc = collected - refund - expense;
                    }

                    yrHtml += `
                        <tr>
                            <td><span class="badge bg-primary fs-6">${cYear}</span></td>
                            <td class="font-weight-bold">${cName}</td>
                            <td class="text-center font-weight-bold">${pCount}</td>
                            <td class="text-end text-success font-weight-bold">${formatMoney(collected)}</td>
                            <td class="text-end text-danger">${formatMoney(refund)}</td>
                            <td class="text-end text-secondary">${formatMoney(expense)}</td>
                            <td class="text-end font-weight-bold ${netInc >= 0 ? 'text-success' : 'text-danger'}">${formatMoney(netInc)}</td>
                        </tr>
                    `;
                });
            }
            $("#rep_YearTable tbody").html(yrHtml);
        }

        function loadReportsData() {
            showLoader();
            currentReportEnrollList = [];
            const courseId = $("#report_FilterCourse").val();
            let year = $("#report_FilterYear").val();
            if (!year && !courseId) {
                year = new Date().getFullYear();
                $("#report_FilterYear").val(year);
            }
            const dateFrom = $("#report_DateFrom").val();
            const dateTo = $("#report_DateTo").val();
            const filterGender = ($("#report_FilterGender").val() || "").toString().trim().toUpperCase();
            const filterFoodHabit = ($("#report_FilterFoodHabit").val() || "").toString().trim().toUpperCase();

            let queryParams = [];
            if (courseId) queryParams.push(`courseId=${courseId}`);
            if (year) queryParams.push(`year=${year}`);
            if (dateFrom) queryParams.push(`dateFrom=${dateFrom}`);
            if (dateTo) queryParams.push(`dateTo=${dateTo}`);

            const query = queryParams.length > 0 ? "?" + queryParams.join("&") : "";

            const selectedCourseName = courseId ? ($("#report_FilterCourse option:selected").text() || "").trim() : "";
            const hasDemoFilter = !!(filterGender || filterFoodHabit);
            const hasSegFilter = !!(filterGender || filterFoodHabit || dateFrom || dateTo);

            let enrollQuery = "?pageNumber=1&pageSize=10000";
            if (year) enrollQuery += `&year=${year}`;
            if (courseId) enrollQuery += `&courseId=${courseId}`;

            fetchAllPaginated(_BaseURL + "/CourseManagement/GetAllEnrollment" + enrollQuery, function (rawEnrollList) {
                const hasRawEnrollments = rawEnrollList.length > 0 || !!filterGender || !!filterFoodHabit;

                const reportEnrollList = rawEnrollList.filter(item => {
                    if (courseId && parseInt(item.CourseId || item.Course?.CourseId || item.CourseBatch?.CourseId || 0) !== parseInt(courseId)) return false;
                    if (year) {
                        const itemYear = parseInt(item.CourseYear || item.Year || item.BatchYear || 0);
                        if (itemYear > 0 && itemYear !== parseInt(year)) return false;
                    }
                    if (dateFrom && item.RegistrationDate && item.RegistrationDate.substring(0, 10) < dateFrom) return false;
                    if (dateTo && item.RegistrationDate && item.RegistrationDate.substring(0, 10) > dateTo) return false;
                    return matchesReportDemographicFilter(item, filterGender, filterFoodHabit);
                });

                currentReportEnrollList = reportEnrollList;

                // Fetch all expenses once for Financial Card, Segment Breakdown, Officials Breakdown & Receiver Summary
                $.ajax({
                    url: _BaseURL + "/CourseManagement/GetAllCourseExpense?pageNumber=1&pageSize=10000",
                    type: "GET",
                    dataType: "json",
                    success: function (expRes) {
                        proceedReportsWithExpenses(extractList(expRes) || []);
                    },
                    error: function () {
                        proceedReportsWithExpenses([]);
                    }
                });

                function proceedReportsWithExpenses(rawExpenses) {
                    const expenseListForYearDate = filterExpensesByCriteria(rawExpenses, null, "", year, dateFrom, dateTo);
                    const filteredExpenses = filterExpensesByCriteria(rawExpenses, courseId, selectedCourseName, year, dateFrom, dateTo);
                    reportAllExpenses = filteredExpenses;

                    // 1. Overall Financial Report & Summary
                    $.ajax({
                        url: _BaseURL + "/CourseManagement/GetCourseFinancialReport" + query,
                        type: "GET",
                        dataType: "json",
                        success: function (res) {
                            hideLoader();
                            const r = extractObject(res) || {};
                            const s = r.Summary || r.summary || r;

                            let regTotal = s.TotalRegistrations ?? s.totalRegistrations ?? s.TotalParticipants ?? s.totalParticipants ?? 0;
                            let regConfirmed = s.ConfirmedCount ?? s.confirmedCount ?? s.Confirmed ?? s.confirmed ?? 0;
                            let regCancelled = s.CancelledCount ?? s.cancelledCount ?? s.Cancelled ?? s.cancelled ?? 0;
                            let regRegistered = s.RegisteredCount ?? s.registeredCount ?? s.Registered ?? s.registered ?? 0;
                            let regCompleted = s.CompletedCount ?? s.completedCount ?? s.Completed ?? s.completed ?? 0;
                            let regWaiting = s.WaitingCount ?? s.waitingCount ?? s.Waiting ?? s.waiting ?? 0;
                            let regSpecial = s.SpecialConsiderationCount ?? s.specialConsiderationCount ?? 0;
                            let countMale = 0, countFemale = 0, countVeg = 0, countNonVeg = 0;

                            if (hasRawEnrollments) {
                                let countConf = 0, countCanc = 0, countReg = 0, countComp = 0, countWait = 0, countSpecial = 0;
                                reportEnrollList.forEach(eItem => {
                                    const st = (eItem.EnrollmentStatus || eItem.Status || eItem.enrollmentStatus || eItem.status || 'REGISTERED').toString().toUpperCase().trim();
                                    if (st === "CONFIRMED") countConf++;
                                    else if (st === "CANCELLED" || st === "CANCELED") countCanc++;
                                    else if (st === "COMPLETED") countComp++;
                                    else if (st === "WAITING") countWait++;
                                    else if (isSpecialConsideration(st)) countSpecial++;
                                    else countReg++;

                                    const g = getNormalizedReportGender(eItem);
                                    if (g === "MALE") countMale++;
                                    else if (g === "FEMALE") countFemale++;

                                    const f = getNormalizedReportFoodHabit(eItem);
                                    if (f === "VEG") countVeg++;
                                    else if (f === "NON-VEG") countNonVeg++;
                                });

                                regTotal = reportEnrollList.length;
                                regConfirmed = countConf;
                                regCancelled = countCanc;
                                regRegistered = countReg;
                                regCompleted = countComp;
                                regWaiting = countWait;
                                regSpecial = countSpecial;
                            }

                            const finCollection = s.TotalCollection ?? s.totalCollection ?? s.TotalCollected ?? s.totalCollected ?? s.TotalPaid ?? s.totalPaid ?? 0;
                            const finRefund = s.TotalRefund ?? s.totalRefund ?? 0;
                            const finExpense = filteredExpenses.length > 0 || courseId || dateFrom || dateTo
                                ? filteredExpenses.reduce((sum, ex) => sum + (parseFloat(ex.Amount ?? ex.amount ?? 0) || 0), 0)
                                : (s.TotalExpense ?? s.totalExpense ?? 0);
                            const finOfficialPaid = s.TotalOfficialPaid ?? s.totalOfficialPaid ?? s.OfficialPaid ?? 0;
                            currentOfficialPaid = parseFloat(finOfficialPaid) || 0;

                            $("#rep_RegTotal").text(regTotal);
                            $("#rep_RegConfirmed").text(regConfirmed);
                            $("#rep_RegCancelled").text(regCancelled);
                            $("#rep_RegRegistered").text(regRegistered);
                            $("#rep_RegCompleted").text(regCompleted);
                            $("#rep_RegWaiting").text(regWaiting);
                            $("#rep_RegSpecial").text(regSpecial);
                            $("#rep_RegMale").text(countMale);
                            $("#rep_RegFemale").text(countFemale);
                            $("#rep_RegVeg").text(countVeg);
                            $("#rep_RegNonVeg").text(countNonVeg);

                            syncFinancialSummaryCard(finCollection, finRefund, finExpense, currentOfficialPaid);

                            // Segment-Wise Table
                            const segments = extractList(r.SegmentSummaries || r.segmentSummaries || r.segments);
                            if (segments.length > 0) {
                                renderSegmentTable(segments, reportEnrollList, hasRawEnrollments, expenseListForYearDate, courseId, hasSegFilter);
                            } else {
                                let segQuery = "";
                                let segParams = [];
                                if (year) segParams.push(`year=${year}`);
                                if (dateFrom) segParams.push(`dateFrom=${dateFrom}`);
                                if (dateTo) segParams.push(`dateTo=${dateTo}`);
                                if (segParams.length > 0) segQuery = "?" + segParams.join("&");

                                $.ajax({
                                    url: _BaseURL + "/CourseManagement/GetCourseSummaryBySegment" + segQuery,
                                    type: "GET",
                                    dataType: "json",
                                    success: function (segRes) {
                                        const segList = extractList(segRes);
                                        renderSegmentTable(segList, reportEnrollList, hasRawEnrollments, expenseListForYearDate, courseId, hasSegFilter);
                                    },
                                    error: function () {
                                        renderSegmentTable([], reportEnrollList, hasRawEnrollments, expenseListForYearDate, courseId, hasSegFilter);
                                    }
                                });
                            }
                        },
                        error: handleAjaxError
                    });

                    // 2. Year-Wise Summary
                    $.ajax({
                        url: _BaseURL + "/CourseManagement/GetYearWiseCourseSummary" + query,
                        type: "GET",
                        dataType: "json",
                        success: function (res) {
                            const years = extractList(res);
                            if (years.length > 0) {
                                renderYearTable(years, reportEnrollList, hasRawEnrollments);
                            } else {
                                $.ajax({
                                    url: _BaseURL + "/CourseManagement/GetYearWiseCourseSummary",
                                    type: "GET",
                                    dataType: "json",
                                    success: function (yRes) {
                                        renderYearTable(extractList(yRes), reportEnrollList, hasRawEnrollments);
                                    },
                                    error: function () {
                                        renderYearTable([], reportEnrollList, hasRawEnrollments);
                                    }
                                });
                            }
                        }
                    });

                    // 3. Officials Summary
                    loadOfficialsForReport(year, courseId, expenseListForYearDate);

                    // 4. Payment Receiver Summary (and synchronize Financial Summary Card)
                    loadPaymentReceiverSummary(year, courseId, dateFrom, dateTo, filteredExpenses, reportEnrollList, hasDemoFilter);
                }
            }, function () {
                hideLoader();
                renderSegmentTable([], [], false, [], courseId, false);
                renderYearTable([], [], false);
            });
        }

        function getPaymentReceiverInfo(item) {
            const raw = item.PaymentReceiver || item.Paymentreceiver || item.Receiver || item.PaidBy || item.paidBy || '';
            const s = String(raw).trim();
            if (!s) {
                return { id: "unassigned", name: "Unassigned", icon: "fa-question-circle text-muted" };
            }
            let foundAcc = cachedCourseAccountants.find(a =>
                String(a.courseAccountantId ?? a.CourseAccountantId ?? a.id ?? "").trim() === s ||
                String(a.name ?? a.Name ?? "").trim().toLowerCase() === s.toLowerCase()
            );
            const id = foundAcc ? String(foundAcc.courseAccountantId ?? foundAcc.CourseAccountantId ?? foundAcc.id ?? "").trim() : s;
            const displayName = foundAcc ? (foundAcc.name || foundAcc.Name) : getReceiverName(s);

            let icon = "fa-user text-secondary";
            const lower = displayName.toLowerCase();
            if (lower.includes("bank")) icon = "fa-university text-indigo";
            else if (lower.includes("dipto")) icon = "fa-user text-primary";
            else if (lower.includes("prabir")) icon = "fa-user text-warning";
            else icon = "fa-user-circle text-info";

            return { id: id, name: displayName, icon: icon };
        }

        function loadPaymentReceiverSummary(year, courseId, dateFrom, dateTo, prefilteredExpenses, enrollList, hasDemoFilter) {
            let payParams = ["pageNumber=1", "pageSize=10000"];
            if (courseId) payParams.push(`courseId=${courseId}`);
            if (year) payParams.push(`year=${year}`);
            if (dateFrom) payParams.push(`dateFrom=${dateFrom}`);
            if (dateTo) payParams.push(`dateTo=${dateTo}`);

            $("#rep_ReceiverTable tbody").html('<tr><td colspan="7" class="text-center py-4 text-muted"><i class="fa fa-spinner fa-spin me-2"></i> Loading receiver summary...</td></tr>');
            $("#rep_ReceiverTableFoot").empty();

            fetchAllPaginated(_BaseURL + "/CourseManagement/GetAllPayment?" + payParams.join("&"), function (rawList) {
                let positivePayments = (rawList || []).filter(item => {
                    const amt = item.Amount !== undefined && item.Amount !== null ? parseFloat(item.Amount) : (item.PaymentAmount !== undefined ? parseFloat(item.PaymentAmount) : 0);
                    return amt > 0;
                });

                if (hasDemoFilter && Array.isArray(enrollList)) {
                    const allowedIds = new Set(enrollList.map(e => String(e.CourseEnrollmentId || e.EnrollmentId || "")).filter(Boolean));
                    positivePayments = positivePayments.filter(p => {
                        const eId = String(p.EnrollmentId || p.CourseEnrollmentId || "");
                        return eId && allowedIds.has(eId);
                    });
                }

                reportAllPayments = positivePayments;

                // Fetch refund records
                let refUrl = _BaseURL + "/CourseManagement/GetAllRefund?pageNumber=1&pageSize=10000";
                if (courseId) refUrl += `&courseId=${courseId}`;
                if (year) refUrl += `&year=${year}`;

                $.ajax({
                    url: refUrl,
                    type: "GET",
                    dataType: "json",
                    success: function (refRes) {
                        reportAllRefunds = extractList(refRes) || [];
                        finishWithExpenses();
                    },
                    error: function () {
                        reportAllRefunds = [];
                        finishWithExpenses();
                    }
                });

                function finishWithExpenses() {
                    if (Array.isArray(prefilteredExpenses)) {
                        reportAllExpenses = prefilteredExpenses;
                        renderReceiverSummary();
                        return;
                    }
                    let expUrl = _BaseURL + "/CourseManagement/GetAllCourseExpense?pageNumber=1&pageSize=10000";
                    $.ajax({
                        url: expUrl,
                        type: "GET",
                        dataType: "json",
                        success: function (expRes) {
                            const selectedCourseName = courseId ? ($("#report_FilterCourse option:selected").text() || "").trim() : "";
                            reportAllExpenses = filterExpensesByCriteria(extractList(expRes) || [], courseId, selectedCourseName, year, dateFrom, dateTo);
                            renderReceiverSummary();
                        },
                        error: function () {
                            reportAllExpenses = [];
                            renderReceiverSummary();
                        }
                    });
                }
            }, function () {
                $("#rep_ReceiverTable tbody").html('<tr><td colspan="7" class="text-center py-4 text-danger"><i class="fa fa-exclamation-triangle me-1"></i> Failed to load receiver summary data.</td></tr>');
                $("#rep_ReceiverTableFoot").empty();
            });
        }

        function renderReceiverSummary() {
            const selectedFilter = $("#rep_ReceiverFilter").val(); // "" or "1" or "2" or "3"

            let totalCollectedAll = 0;
            let totalTxnsAll = reportAllPayments.length;
            const enrollmentReceiverPayments = {};

            const groupMap = {};
            const accountantsList = (cachedCourseAccountants && cachedCourseAccountants.length > 0)
                ? cachedCourseAccountants
                : Object.keys(PAYMENT_RECEIVERS).map(k => ({ courseAccountantId: k, name: PAYMENT_RECEIVERS[k] }));

            accountantsList.forEach(acc => {
                const aId = String(acc.courseAccountantId ?? acc.CourseAccountantId ?? acc.id ?? "").trim();
                const aName = acc.name || acc.Name || "";
                let icon = "fa-user text-secondary";
                const lower = aName.toLowerCase();
                if (lower.includes("bank")) icon = "fa-university text-indigo";
                else if (lower.includes("dipto")) icon = "fa-user text-primary";
                else if (lower.includes("prabir")) icon = "fa-user text-warning";
                else icon = "fa-user-circle text-info";
                groupMap[aId] = { id: aId, name: aName, icon: icon, count: 0, total: 0, refund: 0, expense: 0, inHand: 0 };
            });

            // 1. Accumulate positive payments by receiver
            reportAllPayments.forEach(p => {
                const amt = p.Amount !== undefined && p.Amount !== null ? parseFloat(p.Amount) : (p.PaymentAmount !== undefined ? parseFloat(p.PaymentAmount) : 0);
                totalCollectedAll += amt;

                const rInfo = getPaymentReceiverInfo(p);
                if (!groupMap[rInfo.id]) {
                    groupMap[rInfo.id] = { id: rInfo.id, name: rInfo.name, icon: rInfo.icon, count: 0, total: 0, refund: 0, expense: 0, inHand: 0 };
                }
                groupMap[rInfo.id].count++;
                groupMap[rInfo.id].total += amt;

                const eId = p.EnrollmentId || p.CourseEnrollmentId;
                if (eId) {
                    if (!enrollmentReceiverPayments[eId]) {
                        enrollmentReceiverPayments[eId] = { total: 0, receivers: {} };
                    }
                    enrollmentReceiverPayments[eId].total += amt;
                    enrollmentReceiverPayments[eId].receivers[rInfo.id] = (enrollmentReceiverPayments[eId].receivers[rInfo.id] || 0) + amt;
                }
            });

            // 2. Collect and attribute all refunds to respective receiver
            const processedRefundEnrollmentIds = new Set();
            const allRefundRecords = [];

            (reportAllRefunds || []).forEach(r => {
                const eId = r.EnrollmentId || r.CourseEnrollmentId;
                const refAmt = parseFloat(r.RefundAmount ?? r.refundAmount ?? 0);
                if (refAmt > 0) {
                    if (eId) processedRefundEnrollmentIds.add(eId);
                    allRefundRecords.push({
                        enrollmentId: eId,
                        refundAmount: refAmt,
                        receiverRaw: r.PaymentReceiver || r.Paymentreceiver || r.Receiver || r.RefundReceiver || ''
                    });
                }
            });

            // Also check for any cancelled enrollments in current dataset
            (currentReportEnrollList || []).forEach(e => {
                const st = (e.EnrollmentStatus || e.Status || '').toString().toUpperCase();
                if (st === "CANCELLED" || st === "CANCELED") {
                    const eId = e.CourseEnrollmentId || e.EnrollmentId;
                    if (eId && !processedRefundEnrollmentIds.has(eId)) {
                        processedRefundEnrollmentIds.add(eId);
                        let totalPaid = e.TotalPaid ?? e.PaidAmount ?? e.Paid ?? 0;
                        if ((totalPaid === 0 || totalPaid === undefined) && Array.isArray(e.Payments) && e.Payments.length > 0) {
                            totalPaid = e.Payments.reduce((s, p) => s + (p.Amount || 0), 0);
                        }
                        const retentionSetting = e.CancellationRetentionAmount ?? e.CourseBatch?.CancellationRetentionAmount ?? 2000;
                        const calc = calculateRetentionAndRefund(totalPaid, retentionSetting);
                        if (calc.refundAmount > 0) {
                            allRefundRecords.push({
                                enrollmentId: eId,
                                refundAmount: calc.refundAmount,
                                receiverRaw: ''
                            });
                        }
                    }
                }
            });

            let totalRefundAll = 0;

            allRefundRecords.forEach(ref => {
                totalRefundAll += ref.refundAmount;
                let targetReceiverId = null;

                // Explicit receiver on refund
                if (ref.receiverRaw) {
                    const rInfo = getPaymentReceiverInfo({ PaymentReceiver: ref.receiverRaw });
                    targetReceiverId = rInfo.id;
                }

                // If not explicit, map from candidate's payments
                if (!targetReceiverId && ref.enrollmentId && enrollmentReceiverPayments[ref.enrollmentId]) {
                    const ep = enrollmentReceiverPayments[ref.enrollmentId];
                    const rIds = Object.keys(ep.receivers);
                    if (rIds.length === 1) {
                        targetReceiverId = rIds[0];
                    } else if (rIds.length > 1) {
                        rIds.forEach(rId => {
                            const proportion = ep.total > 0 ? (ep.receivers[rId] / ep.total) : 0;
                            const portion = ref.refundAmount * proportion;
                            if (!groupMap[rId]) {
                                groupMap[rId] = { id: rId, name: getReceiverName(rId) || rId, icon: "fa-user text-secondary", count: 0, total: 0, refund: 0, expense: 0, inHand: 0 };
                            }
                            groupMap[rId].refund += portion;
                        });
                        return;
                    }
                }

                if (!targetReceiverId) {
                    targetReceiverId = "unassigned";
                }

                if (!groupMap[targetReceiverId]) {
                    groupMap[targetReceiverId] = { id: targetReceiverId, name: getReceiverName(targetReceiverId) || targetReceiverId, icon: "fa-question-circle text-muted", count: 0, total: 0, refund: 0, expense: 0, inHand: 0 };
                }
                groupMap[targetReceiverId].refund += ref.refundAmount;
            });

            // 3. Collect and attribute all expenses to respective receiver
            let totalExpenseAll = 0;

            (reportAllExpenses || []).forEach(exp => {
                const expAmt = parseFloat(exp.Amount ?? exp.amount ?? 0);
                if (expAmt <= 0) return;
                totalExpenseAll += expAmt;

                const paidByRaw = exp.PaidBy || exp.paidBy || '';
                const rInfo = getPaymentReceiverInfo({ PaymentReceiver: paidByRaw });

                if (!groupMap[rInfo.id]) {
                    groupMap[rInfo.id] = { id: rInfo.id, name: rInfo.name, icon: rInfo.icon, count: 0, total: 0, refund: 0, expense: 0, inHand: 0 };
                }
                groupMap[rInfo.id].expense += expAmt;
            });

            // 4. Compute in-hand amount for each group (Total Collected - Refund - Expense)
            Object.keys(groupMap).forEach(k => {
                const g = groupMap[k];
                g.inHand = g.total - g.refund - g.expense;
            });

            const totalInHandAll = totalCollectedAll - totalRefundAll - totalExpenseAll;

            // Keep top Financial & Net Income Formula card 100% synchronized with full payments/refunds/expenses
            syncFinancialSummaryCard(totalCollectedAll, totalRefundAll, totalExpenseAll, currentOfficialPaid);

            // 5. Update KPI Cards with In-Hand Amounts & Complete Breakdown
            $("#rep_CardTotalAmt").text(formatMoney(totalInHandAll));
            $("#rep_CardTotalTxns").text(`${totalTxnsAll} txns • Col: ${formatMoney(totalCollectedAll)} • Ref: ${formatMoney(totalRefundAll)} • Exp: ${formatMoney(totalExpenseAll)}`);

            // Also keep backward compatible for static card IDs if present
            if (groupMap["1"]) {
                $("#rep_CardDiptoAmt").text(formatMoney(groupMap["1"].inHand));
                $("#rep_CardDiptoTxns").text(`${groupMap["1"].count} txns • Col: ${formatMoney(groupMap["1"].total)} • Ref: ${formatMoney(groupMap["1"].refund)} • Exp: ${formatMoney(groupMap["1"].expense)}`);
            }
            if (groupMap["2"]) {
                $("#rep_CardBankAmt").text(formatMoney(groupMap["2"].inHand));
                $("#rep_CardBankTxns").text(`${groupMap["2"].count} txns • Col: ${formatMoney(groupMap["2"].total)} • Ref: ${formatMoney(groupMap["2"].refund)} • Exp: ${formatMoney(groupMap["2"].expense)}`);
            }
            if (groupMap["3"]) {
                $("#rep_CardPrabirAmt").text(formatMoney(groupMap["3"].inHand));
                $("#rep_CardPrabirTxns").text(`${groupMap["3"].count} txns • Col: ${formatMoney(groupMap["3"].total)} • Ref: ${formatMoney(groupMap["3"].refund)} • Exp: ${formatMoney(groupMap["3"].expense)}`);
            }

            renderDynamicReceiverCards(groupMap, {
                inHand: totalInHandAll,
                collected: totalCollectedAll,
                refund: totalRefundAll,
                expense: totalExpenseAll,
                count: totalTxnsAll
            });

            // 6. Build rows to display in Summary Table
            let groupsToDisplay = [];
            if (selectedFilter) {
                if (groupMap[selectedFilter]) {
                    groupsToDisplay.push(groupMap[selectedFilter]);
                }
            } else {
                accountantsList.forEach(acc => {
                    const aId = String(acc.courseAccountantId ?? acc.CourseAccountantId ?? acc.id ?? "").trim();
                    if (groupMap[aId]) {
                        groupsToDisplay.push(groupMap[aId]);
                    }
                });
                Object.keys(groupMap).forEach(key => {
                    if (!accountantsList.some(a => String(a.courseAccountantId ?? a.CourseAccountantId ?? a.id ?? "").trim() === key) &&
                        (groupMap[key].count > 0 || groupMap[key].refund > 0 || groupMap[key].expense > 0)) {
                        groupsToDisplay.push(groupMap[key]);
                    }
                });
            }

            let tbodyHtml = "";
            let filteredSumCollected = 0;
            let filteredSumRefund = 0;
            let filteredSumExpense = 0;
            let filteredSumInHand = 0;
            let filteredSumTxns = 0;

            if (reportAllPayments.length === 0 && allRefundRecords.length === 0 && (reportAllExpenses || []).length === 0) {
                tbodyHtml = '<tr><td colspan="7" class="text-center py-4 text-muted">No payment, refund, or expense records found for the selected criteria.</td></tr>';
            } else {
                groupsToDisplay.forEach(g => {
                    filteredSumCollected += g.total;
                    filteredSumRefund += g.refund;
                    filteredSumExpense += g.expense;
                    filteredSumInHand += g.inHand;
                    filteredSumTxns += g.count;

                    const pct = totalInHandAll > 0
                        ? ((g.inHand / totalInHandAll) * 100).toFixed(1)
                        : (totalCollectedAll > 0 ? ((g.total / totalCollectedAll) * 100).toFixed(1) : "0.0");

                    const inHandClass = g.inHand >= 0 ? "text-primary" : "text-danger";

                    tbodyHtml += `
                        <tr>
                            <td>
                                <i class="fa ${g.icon} me-2"></i>
                                <span class="font-weight-bold text-dark">${g.name}</span>
                            </td>
                            <td class="text-center font-weight-bold">${g.count}</td>
                            <td class="text-end text-success font-weight-bold">${formatMoney(g.total)}</td>
                            <td class="text-end text-danger font-weight-bold">${formatMoney(g.refund)}</td>
                            <td class="text-end text-secondary font-weight-bold">${formatMoney(g.expense)}</td>
                            <td class="text-end ${inHandClass} font-weight-bold font-monospace">${formatMoney(g.inHand)}</td>
                            <td class="text-center">
                                <span class="badge bg-light text-dark border font-monospace">${pct}%</span>
                            </td>
                        </tr>
                    `;
                });
            }
            $("#rep_ReceiverTable tbody").html(tbodyHtml);

            // Table Footer (Total row)
            if (reportAllPayments.length > 0 || allRefundRecords.length > 0 || (reportAllExpenses || []).length > 0) {
                const totalPct = totalInHandAll > 0 ? ((filteredSumInHand / totalInHandAll) * 100).toFixed(1) : "100.0";
                const totalInHandClass = filteredSumInHand >= 0 ? "text-primary" : "text-danger";
                const footHtml = `
                    <tr>
                        <td class="font-weight-bold text-uppercase">Total</td>
                        <td class="text-center font-weight-bold">${filteredSumTxns}</td>
                        <td class="text-end font-weight-bold text-success">${formatMoney(filteredSumCollected)}</td>
                        <td class="text-end font-weight-bold text-danger">${formatMoney(filteredSumRefund)}</td>
                        <td class="text-end font-weight-bold text-secondary">${formatMoney(filteredSumExpense)}</td>
                        <td class="text-end font-weight-bold ${totalInHandClass} font-monospace">${formatMoney(filteredSumInHand)}</td>
                        <td class="text-center font-weight-bold"><span class="badge bg-secondary">${totalPct}%</span></td>
                    </tr>
                `;
                $("#rep_ReceiverTableFoot").html(footHtml);
            } else {
                $("#rep_ReceiverTableFoot").empty();
            }

            // Update detailed transactions sub-table
            renderReceiverTxns(selectedFilter);
        }

        function renderReceiverTxns(selectedFilter) {
            const filteredPayments = selectedFilter
                ? reportAllPayments.filter(p => getPaymentReceiverInfo(p).id === selectedFilter)
                : reportAllPayments;

            const receiverTitle = selectedFilter && PAYMENT_RECEIVERS[selectedFilter]
                ? PAYMENT_RECEIVERS[selectedFilter]
                : "All Receivers";

            $("#rep_ReceiverTxnHeading").html(`<i class="fa fa-list me-1"></i>Detailed Transactions (${filteredPayments.length} record${filteredPayments.length === 1 ? '' : 's'} for ${receiverTitle})`);

            const $tbody = $("#rep_ReceiverTxnTable tbody");
            $tbody.empty();

            if (filteredPayments.length === 0) {
                $tbody.html('<tr><td colspan="8" class="text-center py-3 text-muted">No transactions found for this receiver.</td></tr>');
                return;
            }

            // Map enrollmentId -> refund amount
            const refundByEnrollment = {};
            (reportAllRefunds || []).forEach(r => {
                const eId = r.EnrollmentId || r.CourseEnrollmentId;
                if (eId) refundByEnrollment[eId] = parseFloat(r.RefundAmount ?? r.refundAmount ?? 0);
            });

            let html = "";
            filteredPayments.forEach(item => {
                const pDate = item.PaymentDate || item.Paymentdate || item.Date || item.date || item.CreatedAt || '';
                const eId = item.EnrollmentId || item.CourseEnrollmentId;
                const regNo = item.RegistrationNumber || item.RegNo || item.RegistrationNo || (eId ? 'REG-#' + eId : '-');
                const pName = item.ParticipantName || item.FullName || item.Name || item.PersonName || item.Person?.FullName || '-';
                const courseName = item.CourseName || '-';
                const pMode = item.PaymentMode || item.Paymentmode || item.Mode || 'CASH';
                const rInfo = getPaymentReceiverInfo(item);
                const amt = item.Amount !== undefined && item.Amount !== null ? parseFloat(item.Amount) : (item.PaymentAmount !== undefined ? parseFloat(item.PaymentAmount) : 0);
                const ref = item.TransactionReference || item.Transactionreference || item.TxnRef || '-';

                const refundAmt = eId && refundByEnrollment[eId] ? refundByEnrollment[eId] : 0;
                const refundBadge = refundAmt > 0
                    ? `<br/><span class="badge bg-danger-subtle text-danger border border-danger-subtle small" title="Refund processed">Ref: -${formatMoney(refundAmt)}</span>`
                    : '';

                html += `
                    <tr>
                        <td>${formatDateDisplay(pDate)}</td>
                        <td><span class="badge bg-light text-dark border font-monospace">${regNo}</span></td>
                        <td class="font-weight-bold text-dark">${pName}</td>
                        <td class="small">${courseName}</td>
                        <td><span class="badge bg-info text-dark">${pMode}</span></td>
                        <td><span class="badge bg-light text-dark border">${rInfo.name}</span></td>
                        <td class="text-end font-weight-bold text-success">${formatMoney(amt)}${refundBadge}</td>
                        <td class="font-monospace small text-muted">${ref}</td>
                    </tr>
                `;
            });
            $tbody.html(html);
        }

        function renderDynamicReceiverCards(groupMap, totals) {
            const $container = $("#rep_ReceiverCardsRow");
            if ($container.length === 0) return;
            $container.empty();

            const totInHand = totals ? totals.inHand : 0;
            const totCount = totals ? totals.count : 0;
            const totCol = totals ? totals.collected : 0;
            const totRef = totals ? totals.refund : 0;
            const totExp = totals ? totals.expense : 0;

            // 1. Total In-Hand Card
            const totalCardHtml = `
                <div class="receiver-kpi-card" style="--kpi-border: #10b981;">
                    <div class="receiver-kpi-header">
                        <span class="receiver-kpi-title text-success">
                            <i class="fa fa-briefcase me-1"></i> Total In-Hand
                        </span>
                        <span class="receiver-kpi-badge font-monospace">${totCount} txns</span>
                    </div>
                    <div class="receiver-kpi-amount text-success" id="rep_CardTotalAmt">
                        ${formatMoney(totInHand)}
                    </div>
                    <div class="receiver-kpi-breakdown">
                        <div class="receiver-kpi-stat-item">
                            <span class="receiver-kpi-stat-label">Collected</span>
                            <span class="receiver-kpi-stat-value text-success">${formatMoney(totCol)}</span>
                        </div>
                        <div class="receiver-kpi-stat-item">
                            <span class="receiver-kpi-stat-label">Refund</span>
                            <span class="receiver-kpi-stat-value text-danger">${formatMoney(totRef)}</span>
                        </div>
                        <div class="receiver-kpi-stat-item">
                            <span class="receiver-kpi-stat-label">Expense</span>
                            <span class="receiver-kpi-stat-value text-secondary">${formatMoney(totExp)}</span>
                        </div>
                    </div>
                </div>
            `;
            $container.append(totalCardHtml);

            // 2. Dynamic Receiver Cards
            const palette = [
                { border: "#3b82f6", text: "#2563eb", icon: "fa-user" },
                { border: "#6366f1", text: "#4f46e5", icon: "fa-university" },
                { border: "#f59e0b", text: "#d97706", icon: "fa-user" },
                { border: "#06b6d4", text: "#0891b2", icon: "fa-user" },
                { border: "#ec4899", text: "#db2777", icon: "fa-user" },
                { border: "#8b5cf6", text: "#7c3aed", icon: "fa-user" }
            ];

            const accountantsList = (cachedCourseAccountants && cachedCourseAccountants.length > 0)
                ? cachedCourseAccountants
                : Object.keys(PAYMENT_RECEIVERS).map(k => ({ courseAccountantId: k, name: PAYMENT_RECEIVERS[k] }));

            let idx = 0;
            accountantsList.forEach(acc => {
                const aId = String(acc.courseAccountantId ?? acc.CourseAccountantId ?? acc.id ?? "").trim();
                const aName = acc.name || acc.Name || "";
                const g = groupMap[aId] || { id: aId, name: aName, count: 0, total: 0, refund: 0, expense: 0, inHand: 0 };

                const theme = palette[idx % palette.length];
                let icon = theme.icon;
                if (aName.toLowerCase().includes("bank")) icon = "fa-university";

                const cardAmtColor = g.inHand >= 0 ? theme.text : "#ef4444";

                const cardHtml = `
                    <div class="receiver-kpi-card" style="--kpi-border: ${theme.border};">
                        <div class="receiver-kpi-header">
                            <span class="receiver-kpi-title" style="color: ${theme.text};">
                                <i class="fa ${icon} me-1"></i> ${escapeHtml(aName)} (In-Hand)
                            </span>
                            <span class="receiver-kpi-badge font-monospace">${g.count} txns</span>
                        </div>
                        <div class="receiver-kpi-amount" style="color: ${cardAmtColor};">
                            ${formatMoney(g.inHand)}
                        </div>
                        <div class="receiver-kpi-breakdown">
                            <div class="receiver-kpi-stat-item">
                                <span class="receiver-kpi-stat-label">Collected</span>
                                <span class="receiver-kpi-stat-value text-success">${formatMoney(g.total)}</span>
                            </div>
                            <div class="receiver-kpi-stat-item">
                                <span class="receiver-kpi-stat-label">Refund</span>
                                <span class="receiver-kpi-stat-value text-danger">${formatMoney(g.refund)}</span>
                            </div>
                            <div class="receiver-kpi-stat-item">
                                <span class="receiver-kpi-stat-label">Expense</span>
                                <span class="receiver-kpi-stat-value text-secondary">${formatMoney(g.expense)}</span>
                            </div>
                        </div>
                    </div>
                `;
                $container.append(cardHtml);
                idx++;
            });

            // 3. Render extra cards for any active non-accountant / unassigned receivers so totals match 100%
            Object.keys(groupMap).forEach(key => {
                const isKnownAcc = accountantsList.some(a => String(a.courseAccountantId ?? a.CourseAccountantId ?? a.id ?? "").trim() === key);
                if (isKnownAcc) return;
                const g = groupMap[key];
                if (g.count <= 0 && g.refund <= 0 && g.expense <= 0) return;

                const theme = palette[idx % palette.length];
                const cardAmtColor = g.inHand >= 0 ? theme.text : "#ef4444";
                const cardHtml = `
                    <div class="receiver-kpi-card" style="--kpi-border: ${theme.border};">
                        <div class="receiver-kpi-header">
                            <span class="receiver-kpi-title" style="color: ${theme.text};">
                                <i class="fa ${g.icon || theme.icon} me-1"></i> ${escapeHtml(g.name)} (In-Hand)
                            </span>
                            <span class="receiver-kpi-badge font-monospace">${g.count} txns</span>
                        </div>
                        <div class="receiver-kpi-amount" style="color: ${cardAmtColor};">
                            ${formatMoney(g.inHand)}
                        </div>
                        <div class="receiver-kpi-breakdown">
                            <div class="receiver-kpi-stat-item">
                                <span class="receiver-kpi-stat-label">Collected</span>
                                <span class="receiver-kpi-stat-value text-success">${formatMoney(g.total)}</span>
                            </div>
                            <div class="receiver-kpi-stat-item">
                                <span class="receiver-kpi-stat-label">Refund</span>
                                <span class="receiver-kpi-stat-value text-danger">${formatMoney(g.refund)}</span>
                            </div>
                            <div class="receiver-kpi-stat-item">
                                <span class="receiver-kpi-stat-label">Expense</span>
                                <span class="receiver-kpi-stat-value text-secondary">${formatMoney(g.expense)}</span>
                            </div>
                        </div>
                    </div>
                `;
                $container.append(cardHtml);
                idx++;
            });
        }
    }

});
