$(document).ready(function () {
    var _BaseURL = window.location.origin;
    var action_name = !$.isNull($.getactionname()) ? $.getactionname().toLowerCase() : "";
    var contollername = !$.isNull($.getcontrollername()) ? $.getcontrollername().toLowerCase() : "";

    // =========================================================================
    // Global Swiper Active Slide Animation & Quick Strip Observer
    // =========================================================================
    function animateActiveSlide() {
        const activeSlide = document.querySelector(".swiper-slide-active");
        if (!activeSlide) return;

        const title = activeSlide.querySelector(".card-title");
        if (!title) return;

        title.classList.remove("animate__animated", "animate__zoomIn");
        void title.offsetWidth;
        title.classList.add("animate__animated", "animate__zoomIn");
    }

    animateActiveSlide();
    setInterval(animateActiveSlide, 3000);

    // Smooth scroll to Course Registration Form if anchor clicked
    $(document).on('click', '#btnRegistrationForm', function (e) {
        var formEl = document.getElementById('registration-form');
        if (formEl) {
            e.preventDefault();
            formEl.scrollIntoView({ behavior: 'smooth' });
        }
    });

    // Click anywhere on activity photo card in OUR ACTIVITY section to navigate like Know more button
    $(document).on('click', '.slide-card', function (e) {
        if ($(e.target).closest('a').length > 0) {
            return;
        }

        var url = $(this).attr('data-href') || $(this).find('a.know-more-btn').attr('href');
        if (url && url !== '#' && url !== 'javascript:void(0);') {
            window.location.href = url;
        }
    });

    // Quick Action Strip Scroll & Reload Animation Observer
    function initQuickStripAnimation() {
        const stripEl = document.querySelector('.cc-quick-strip-section');
        if (!stripEl) return;

        if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver((entries, obs) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        stripEl.classList.add('is-visible');
                        obs.unobserve(entry.target);
                    }
                });
            }, {
                threshold: 0.15,
                rootMargin: '0px 0px -40px 0px'
            });

            observer.observe(stripEl);
        } else {
            stripEl.classList.add('is-visible');
        }

        setTimeout(function () {
            if (stripEl) {
                stripEl.classList.add('is-visible');
            }
        }, 1200);
    }

    initQuickStripAnimation();

    // =========================================================================
    // ACTION: index (Home/Index)
    // =========================================================================
    if (action_name === "index" || action_name === "" || document.getElementById("videoPlayBtn")) {
        let player;

        window.onYouTubeIframeAPIReady = function () {
            if (typeof YT !== "undefined" && YT.Player && document.getElementById("rightVideo")) {
                player = new YT.Player('rightVideo');
            }
        };

        // If YT API already loaded before ready
        if (typeof YT !== "undefined" && YT.Player && document.getElementById("rightVideo") && !player) {
            try {
                player = new YT.Player('rightVideo');
            } catch (e) { }
        }

        const videoPlayBtn = document.getElementById("videoPlayBtn");
        if (videoPlayBtn) {
            videoPlayBtn.addEventListener("click", function () {
                if (player && player.playVideo) {
                    player.playVideo();
                }

                const titleSection = document.querySelector(".HomeVideoTitleSection");
                if (titleSection) {
                    titleSection.classList.add("animate_it");
                    titleSection.classList.remove("animate_reverse");
                }

                this.style.display = "none";
            });
        }
    }

    // =========================================================================
    // ACTION: contactus (Home/ContactUs)
    // =========================================================================
    if (action_name === "contactus" || document.querySelectorAll(".reveal").length > 0) {
        window.addEventListener("scroll", function () {
            document.querySelectorAll(".reveal").forEach(function (el) {
                let pos = el.getBoundingClientRect().top;
                let screen = window.innerHeight / 1.2;
                if (pos < screen) {
                    el.classList.add("active");
                }
            });
        });
    }

    // =========================================================================
    // ACTION: gallery (Home/Gallery Expedition Dossier Report)
    // =========================================================================
    if ((contollername === "home" && action_name === "gallery") || document.getElementById("imageLightbox")) {
        const sections = document.querySelectorAll('.scroll-reveal');
        if ('IntersectionObserver' in window) {
            const observerOptions = { threshold: 0.1, rootMargin: '0px 0px -50px 0px' };
            const observer = new IntersectionObserver(function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('visible');
                    }
                });
            }, observerOptions);

            sections.forEach(function (section) { observer.observe(section); });
        } else {
            sections.forEach(function (s) { s.classList.add('visible'); });
        }

        const modal = document.getElementById("imageLightbox");
        const closeBtn = document.querySelector("#imageLightbox .lightbox-close") || document.querySelector(".lightbox-close");

        window.openLightbox = function (src, caption) {
            if (!modal) return;
            const modalImg = document.getElementById("img01");
            const captionElem = document.getElementById("lightboxCaption");

            if (modalImg) modalImg.src = src;
            if (captionElem) {
                if (caption && caption.trim()) {
                    captionElem.textContent = caption;
                    captionElem.style.display = "block";
                } else {
                    captionElem.style.display = "none";
                }
            }

            modal.style.display = "flex";
            document.body.style.overflow = "hidden";
            setTimeout(function () {
                modal.classList.add("active");
            }, 10);
        };

        window.closeLightbox = function () {
            if (!modal) return;
            modal.classList.remove("active");
            setTimeout(function () {
                modal.style.display = "none";
                document.body.style.overflow = "auto";
            }, 300);
        };

        if (closeBtn && modal) closeBtn.onclick = window.closeLightbox;
        if (modal) {
            modal.onclick = function (e) {
                if (e.target === modal || e.target.classList.contains('lightbox-dialog')) {
                    window.closeLightbox();
                }
            };
        }

        document.addEventListener('keydown', function (e) {
            if (e.key === "Escape" && modal && modal.style.display === "flex") {
                window.closeLightbox();
            }
        });

        function showToast(msg) {
            const toast = document.getElementById("reportToast");
            const toastMsg = document.getElementById("toastMessage");
            if (!toast) return;
            if (toastMsg) toastMsg.textContent = msg;
            toast.classList.add("show");
            setTimeout(function () {
                toast.classList.remove("show");
            }, 3000);
        }

        function fallbackCopy(text) {
            const input = document.createElement("input");
            input.value = text;
            document.body.appendChild(input);
            input.select();
            document.execCommand("copy");
            document.body.removeChild(input);
            showToast("Dossier URL copied to clipboard!");
        }

        window.copyReportUrl = function () {
            const url = window.location.href;
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(url).then(function () {
                    showToast("Dossier URL copied to clipboard!");
                }).catch(function () {
                    fallbackCopy(url);
                });
            } else {
                fallbackCopy(url);
            }
        };

        // --- REPORT ACCESS PERMISSION FLOW (PER-REPORT LOCK & MODAL) ---
        const isAdminUserEl = document.getElementById("hdnIsAdminUser");
        const isAdminUser = isAdminUserEl && isAdminUserEl.value === "true";
        const achIdEl = document.getElementById("hdnReportAchId");
        const galItemIdEl = document.getElementById("hdnReportGalleryItemId");
        const reportTitleEl = document.getElementById("hdnReportTitle");
        const achId = achIdEl ? (parseInt(achIdEl.value) || 0) : 0;
        const galItemId = galItemIdEl ? (parseInt(galItemIdEl.value) || 0) : 0;
        const reportTitle = reportTitleEl ? reportTitleEl.value : "";

        // Scoped storage key specifically for THIS individual report
        const reportStorageKey = `cc_report_access_${achId}_${galItemId}`;
        const userProfileKey = `cc_report_requester_profile`;

        function unlockReportView() {
            const lockedBox = document.getElementById("reportLockedBox");
            const unlockedBox = document.getElementById("reportUnlockedContent");
            const printBtn = document.getElementById("btnPrintReportAction");
            if (lockedBox) lockedBox.style.display = "none";
            if (unlockedBox) unlockedBox.style.display = "block";
            if (printBtn) printBtn.style.display = "inline-flex";
        }

        function setPendingReportState() {
            const msgEl = document.getElementById("reportLockStatusMsg");
            const feedbackEl = document.getElementById("verifyAccessFeedbackMsg");
            if (msgEl) {
                msgEl.innerHTML = `<span style="color:#fde047; font-weight:600;"><i class="fa-solid fa-clock"></i> Your access request for <b>${reportTitle || 'this report'}</b> is currently pending Administrator approval.</span><br/><span style="font-size:13px; color:#94a3b8;">Once approved by Admin, you will receive a confirmation email and can verify below with your Email ID &amp; Phone Number to read the report.</span>`;
            }
            if (feedbackEl) {
                feedbackEl.innerHTML = `<span style="color:#fde047;"><i class="fa-solid fa-hourglass-half"></i> Status: Pending Admin Approval. Enter your Email &amp; Phone and click "Verify &amp; Read Report" once approved.</span>`;
            }
        }

        function prefillVerifyInputs() {
            const vEmail = document.getElementById("verifyReportEmail");
            const vPhone = document.getElementById("verifyReportPhone");
            if (vEmail) vEmail.value = "";
            if (vPhone) vPhone.value = "";
        }

        window.focusVerifyReportBox = function () {
            const box = document.getElementById("verifyApprovedAccessBox");
            const emailInput = document.getElementById("verifyReportEmail");
            if (box) {
                box.scrollIntoView({ behavior: "smooth", block: "center" });
                box.style.borderColor = "#22c55e";
                setTimeout(function () {
                    box.style.borderColor = "rgba(176, 139, 69, 0.42)";
                }, 1800);
            }
            if (emailInput) emailInput.focus();
        };

        window.verifyApprovedReportAccess = function (e) {
            if (e) e.preventDefault();

            if (isAdminUser) {
                unlockReportView();
                return;
            }

            const email = (document.getElementById("verifyReportEmail")?.value || "").trim();
            const phone = (document.getElementById("verifyReportPhone")?.value || "").trim();
            const feedbackEl = document.getElementById("verifyAccessFeedbackMsg");
            const btn = document.getElementById("btnVerifyReportAccess");

            if (!email || !phone) {
                if (typeof Swal !== "undefined") {
                    Swal.fire({
                        title: "Email & Phone Required",
                        text: "Please enter both your registered Email ID and Phone Number to verify access.",
                        icon: "warning",
                        confirmButtonColor: "#b08b45"
                    });
                }
                return;
            }

            const origHtml = btn ? btn.innerHTML : "";
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Checking...';
            }

            const qs = new URLSearchParams({
                achievementDetailsId: String(achId),
                galleryItemsId: String(galItemId),
                requestId: "0",
                email: email,
                phoneNumber: phone
            });

            fetch(`/Home/CheckReportAccessStatus?${qs.toString()}`)
                .then(function (r) { return r.json(); })
                .then(function (res) {
                    if (btn) {
                        btn.disabled = false;
                        btn.innerHTML = origHtml;
                    }

                    if (res && res.isApproved) {
                        unlockReportView();
                        showToast("Access verified! You can now read the report.");

                        const dossierEl = document.getElementById("route-dossier");
                        if (dossierEl) {
                            dossierEl.scrollIntoView({ behavior: "smooth", block: "start" });
                        }
                    } else if (res && res.accessStatus === "PENDING") {
                        setPendingReportState();
                        if (typeof Swal !== "undefined") {
                            Swal.fire({
                                title: "Approval Pending",
                                text: "Your request for this report is still pending Admin approval. You will receive an email as soon as the Admin accepts it.",
                                icon: "info",
                                confirmButtonColor: "#b08b45"
                            });
                        }
                    } else if (res && res.accessStatus === "REJECTED") {
                        if (feedbackEl) {
                            feedbackEl.innerHTML = `<span style="color:#f87171;"><i class="fa-solid fa-circle-xmark"></i> Your previous access request for this report was declined or revoked by Admin.</span>`;
                        }
                        if (typeof Swal !== "undefined") {
                            Swal.fire({
                                title: "Access Not Approved",
                                text: "Your access permission for this report has not been approved or was revoked. You may submit a new request with details.",
                                icon: "error",
                                confirmButtonColor: "#b08b45"
                            });
                        }
                    } else {
                        if (feedbackEl) {
                            feedbackEl.innerHTML = `<span style="color:#f87171;"><i class="fa-solid fa-circle-exclamation"></i> No approved access found for this Email ID &amp; Phone Number on this specific report.</span>`;
                        }
                        if (typeof Swal !== "undefined") {
                            Swal.fire({
                                title: "No Permission Found for This Report",
                                text: "No approved access record was found matching this Email ID and Phone Number for this specific report. Please click 'Request Access to View Report' first.",
                                icon: "warning",
                                confirmButtonColor: "#b08b45"
                            });
                        }
                    }
                })
                .catch(function () {
                    if (btn) {
                        btn.disabled = false;
                        btn.innerHTML = origHtml;
                    }
                    if (typeof Swal !== "undefined") {
                        Swal.fire({
                            title: "Error",
                            text: "Could not verify access status right now. Please try again.",
                            icon: "error",
                            confirmButtonColor: "#b08b45"
                        });
                    }
                });
        };

        function checkCurrentReportAccessOnLoad() {
            try {
                localStorage.removeItem(userProfileKey);
            } catch (e) { }

            prefillVerifyInputs();

            if (isAdminUser) {
                unlockReportView();
                return;
            }
        }

        window.openReportAccessModal = function () {
            if (isAdminUser) {
                unlockReportView();
                return;
            }
            showReportModalWithPrefill();
        };

        function showReportModalWithPrefill() {
            const nameEl = document.getElementById("reqReportName");
            const phoneEl = document.getElementById("reqReportPhone");
            const emailEl = document.getElementById("reqReportEmail");
            const purposeEl = document.getElementById("reqReportPurpose");
            if (nameEl) nameEl.value = "";
            if (phoneEl) phoneEl.value = "";
            if (emailEl) emailEl.value = "";
            if (purposeEl) purposeEl.value = "";

            const modalEl = document.getElementById("reportAccessModal");
            if (modalEl) modalEl.style.display = "flex";
        }

        window.closeReportAccessModal = function () {
            const modalEl = document.getElementById("reportAccessModal");
            if (modalEl) modalEl.style.display = "none";
        };

        window.submitReportAccessRequest = function (e) {
            if (e) e.preventDefault();

            const name = (document.getElementById("reqReportName")?.value || "").trim();
            const phone = (document.getElementById("reqReportPhone")?.value || "").trim();
            const email = (document.getElementById("reqReportEmail")?.value || "").trim();
            const purpose = (document.getElementById("reqReportPurpose")?.value || "").trim();

            if (!name || !phone || !email || !purpose) {
                if (typeof Swal !== "undefined") {
                    Swal.fire({ title: "Required Fields", text: "Please enter your Name, Phone Number, Email ID, and Purpose.", icon: "warning", confirmButtonColor: "#b08b45" });
                } else {
                    alert("Please fill in all required fields.");
                }
                return;
            }

            const btn = document.getElementById("btnSubmitReportAccess");
            const origHtml = btn ? btn.innerHTML : "";
            if (btn) {
                btn.disabled = true;
                btn.innerHTML = '<i class="fa fa-spinner fa-spin"></i> Submitting...';
            }

            const payload = {
                AchievementDetailsId: achId,
                GalleryItemsId: galItemId,
                ReportTitle: reportTitle,
                FullName: name,
                PhoneNumber: phone,
                Email: email,
                Purpose: purpose
            };

            fetch("/Home/SubmitReportAccessRequest", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            })
            .then(function (r) { return r.json(); })
            .then(function (res) {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = origHtml;
                }

                if (res && res.success) {
                    window.closeReportAccessModal();

                    if (res.isApproved || res.accessStatus === "APPROVED") {
                        unlockReportView();
                        if (typeof Swal !== "undefined") {
                            Swal.fire({
                                title: "Access Approved!",
                                text: "Your permission for this report has been verified. You can now view the full report.",
                                icon: "success",
                                confirmButtonColor: "#b08b45"
                            });
                        }
                    } else {
                        setPendingReportState();
                        if (typeof Swal !== "undefined") {
                            Swal.fire({
                                title: "Request Submitted!",
                                text: res.message || "Your request has been sent to the Admin. Once approved, you will be able to view this specific report.",
                                icon: "info",
                                confirmButtonColor: "#b08b45"
                            });
                        } else {
                            alert(res.message || "Request submitted!");
                        }
                    }
                } else {
                    const errMsg = (res && res.message) ? res.message : "Could not submit your request.";
                    if (typeof Swal !== "undefined") {
                        Swal.fire({ title: "Error", text: errMsg, icon: "error", confirmButtonColor: "#b08b45" });
                    } else {
                        alert(errMsg);
                    }
                }
            })
            .catch(function () {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = origHtml;
                }
                if (typeof Swal !== "undefined") {
                    Swal.fire({ title: "Network Error", text: "Unable to submit request. Please try again.", icon: "error", confirmButtonColor: "#b08b45" });
                }
            });
        };

        checkCurrentReportAccessOnLoad();
    }

    // =========================================================================
    // ACTION: activityinfodetails (Home/ActivityInfoDetails)
    // =========================================================================
    if (action_name === "activityinfodetails" || document.getElementById("fullCourseRegistrationForm")) {
        var publicCourseBatches = [];
        var publicPaymentReceivers = [];
        var reportingDateEl = document.getElementById("hiddenReportingDateText");
        var returnDateEl = document.getElementById("hiddenReturnDateText");
        var totalFeeEl = document.getElementById("hiddenDefaultCourseFee");
        var reportingDateStr = reportingDateEl ? reportingDateEl.value : "";
        var returnDateStr = returnDateEl ? returnDateEl.value : "";
        var defaultNumFee = totalFeeEl ? (parseFloat(totalFeeEl.value) || 4000) : 4000;
        var lastSubmittedPrintSnapshot = null;

        window.validateModalAdvancePayment = function (inputEl) {
            const val = parseFloat(inputEl.value) || 0;
            const errEl = document.getElementById('modalPayAmountError');
            if (val < 2000) {
                inputEl.style.borderColor = '#ef4444';
                inputEl.style.color = '#f87171';
                if (errEl) errEl.style.display = 'block';
                return false;
            } else {
                inputEl.style.borderColor = '';
                inputEl.style.color = '#4ade80';
                if (errEl) errEl.style.display = 'none';
                return true;
            }
        };

        window.captureFormSnapshot = function (extraData) {
            const getVal = function (id) { return (document.getElementById(id) ? document.getElementById(id).value.trim() : ''); };
            const selectedTitles = Array.from(document.querySelectorAll('.cc-course-card.checked .cc-course-title')).map(function (t) { return t.textContent.trim(); });
            return Object.assign({
                Name: getVal("fullRegName"),
                Parent: getVal("fullRegParentName"),
                Address1: getVal("fullRegAddress1"),
                Address2: getVal("fullRegAddress2"),
                Phone: getVal("fullRegPhone"),
                GuardianPhone: getVal("fullRegGuardianPhone"),
                Gender: getVal("fullRegGender"),
                Dob: getVal("fullRegDob"),
                Age: getVal("fullRegAge"),
                Blood: getVal("fullRegBloodGroup"),
                Profession: getVal("fullRegProfession"),
                Email: getVal("fullRegEmail"),
                Language: getVal("fullRegLanguage"),
                Weight: getVal("fullRegWeight"),
                HeightFt: getVal("fullRegHeightFt"),
                HeightIn: getVal("fullRegHeightIn"),
                Problem: getVal("fullRegPhysicalProblem"),
                Place: getVal("fullRegPlace") || "Kolkata",
                FoodVal: document.getElementById("foodHabitVal") ? document.getElementById("foodHabitVal").value : 'Veg',
                ExpVal: document.getElementById("campingExpVal") ? document.getElementById("campingExpVal").value : 'No',
                SelectedTitles: selectedTitles,
                EmergName: getVal("fullRegEmergName"),
                EmergRel: getVal("fullRegEmergRelation"),
                EmergPhone: getVal("fullRegEmergPhone"),
                EmergAddr: getVal("fullRegEmergAddress"),
                PaidAmount: parseFloat(getVal("modalPayAmount")) || 2000,
                TotalFee: defaultNumFee
            }, extraData || {});
        };

        window.resetFullCourseRegistrationForm = function () {
            const form = document.getElementById("fullCourseRegistrationForm");
            if (form) form.reset();

            const foodInput = document.getElementById("foodHabitVal");
            if (foodInput) foodInput.value = "Veg";
            const expInput = document.getElementById("campingExpVal");
            if (expInput) expInput.value = "No";

            document.querySelectorAll('.cc-toggle-pills').forEach(function (group) {
                const pills = group.querySelectorAll('.cc-toggle-pill');
                pills.forEach(function (p) {
                    const txt = p.textContent.trim();
                    if (txt === 'Veg' || txt === 'No') {
                        p.classList.add('active');
                    } else {
                        p.classList.remove('active');
                    }
                });
            });

            document.querySelectorAll('.cc-course-card').forEach(function (card) {
                const titleEl = card.querySelector('.cc-course-title');
                if (titleEl && titleEl.textContent.trim() === 'Basic Rock Climbing') {
                    card.classList.add('checked');
                } else {
                    card.classList.remove('checked');
                }
            });

            const payAmtEl = document.getElementById("modalPayAmount");
            if (payAmtEl) {
                payAmtEl.value = "2000";
                payAmtEl.style.borderColor = '';
                payAmtEl.style.color = '#4ade80';
            }
            const payErrEl = document.getElementById("modalPayAmountError");
            if (payErrEl) payErrEl.style.display = "none";

            const txnEl = document.getElementById("modalPayTxnRef");
            if (txnEl) txnEl.value = "";
            const remEl = document.getElementById("modalPayRemarks");
            if (remEl) remEl.value = "";
            const modeEl = document.getElementById("modalPayMode");
            if (modeEl) modeEl.value = "UPI";

            window.syncSelectedCourseCardToBatchDropdown();
        };

        window.openQrModal = function () {
            const modal = document.getElementById('qrModal');
            if (modal) modal.style.display = 'flex';
        };

        window.openTxnExampleModal = function () {
            const modal = document.getElementById('txnExampleModal');
            if (modal) modal.style.display = 'flex';
        };

        window.closeTxnExampleModal = function () {
            const modal = document.getElementById('txnExampleModal');
            if (modal) modal.style.display = 'none';
        };

        window.copyUpiIdText = function (upiId) {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(upiId);
            }
        };

        window.copyTextToClipboard = function (text) {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text).catch(function () { });
            } else {
                const ta = document.createElement("textarea");
                ta.value = text;
                ta.style.position = "fixed";
                ta.style.opacity = "0";
                document.body.appendChild(ta);
                ta.select();
                try { document.execCommand("copy"); } catch (e) { }
                document.body.removeChild(ta);
            }
        };

        window.copyBankField = function (text, btnEl) {
            window.copyTextToClipboard(text);
            if (btnEl) {
                const origHtml = btnEl.innerHTML;
                btnEl.innerHTML = '<i class="fa fa-check"></i> Copied';
                setTimeout(function () { btnEl.innerHTML = origHtml; }, 1500);
            } else if (typeof toastr !== "undefined") {
                toastr.success("Copied: " + text, "Clipboard");
            }
        };

        // Direct App Launcher (WITHOUT `upi://pay?pa=...` deep-link parameters!)
        // Reason: NPCI, PhonePe ("Your payment is declined for security reasons. Please try using a mobile number, UPI ID, or QR code")
        // and GPay ("You've exceeded the bank limit for this payment") strictly block unsigned web-to-app `upi://pay` deep-links
        // to personal/non-merchant UPI IDs (`@okicici`) and Bank IFSC VPAs (`@ifsc.npci`).
        // By copying the UPI ID / Bank Account to clipboard and launching the PhonePe/GPay app home screen directly via package intent,
        // the transaction is treated as a 100% native in-app transfer (allowing up to ₹1,00,000 without any security decline).
        window.openNativePaymentAppHome = function (appType) {
            const ua = navigator.userAgent || '';
            const isAndroid = /Android/i.test(ua);
            const isIOS = /iPhone|iPad|iPod/i.test(ua);

            if (isAndroid) {
                if (appType === 'phonepe') {
                    window.location.href = 'intent://#Intent;package=com.phonepe.app;scheme=phonepe;end';
                    return true;
                } else if (appType === 'gpay') {
                    window.location.href = 'intent://#Intent;package=com.google.android.apps.nbu.paisa.user;scheme=tez;end';
                    return true;
                }
            } else if (isIOS) {
                if (appType === 'phonepe') {
                    window.location.href = 'phonepe://';
                    return true;
                } else if (appType === 'gpay') {
                    window.location.href = 'tez://';
                    return true;
                }
            }
            return false;
        };

        window.copyAndOpenUpiApp = function (textToCopy, appType) {
            window.copyTextToClipboard(textToCopy);
            if (typeof toastr !== "undefined") {
                toastr.success("UPI ID copied (" + textToCopy + ")! Paste it in the app to pay.", "Copied to Clipboard");
            }
            window.openNativePaymentAppHome(appType);
        };

        window.openUpiApp = function (appType) {
            const upiId = 'bhandarydipta-2@okicici';
            const mobileNo = '8420480075';
            const modeEl = document.getElementById('modalPayMode');
            if (modeEl) modeEl.value = 'UPI';
            const recEl = document.getElementById('modalPayReceiver');
            if (recEl) {
                for (let i = 0; i < recEl.options.length; i++) {
                    if (/dipto|dipta/i.test(recEl.options[i].text) || recEl.options[i].value === '1') {
                        recEl.selectedIndex = i;
                        break;
                    }
                }
            }

            window.copyTextToClipboard(upiId);
            const appName = appType === 'phonepe' ? 'PhonePe' : (appType === 'gpay' ? 'Google Pay (GPay)' : 'UPI App');

            if (typeof Swal !== "undefined") {
                Swal.fire({
                    title: `Pay via ${appName}`,
                    html: `
                        <div style="text-align:left; font-size:13.5px; line-height:1.6; color:#1e293b;">
                            <div style="background:#f0fdf4; border:1px solid #86efac; border-radius:8px; padding:10px 12px; margin-bottom:12px; color:#166534; font-weight:600;">
                                <i class="fa fa-check-circle"></i> UPI ID <b>${upiId}</b> has been copied to your clipboard!
                            </div>
                            <div style="margin-bottom:8px;"><b>Why paste manually?</b> Bank security blocks direct web payment links to personal UPI IDs. Paying inside ${appName} via Paste or QR Scan works smoothly without any limit error:</div>
                            <ol style="padding-left:18px; margin:0 0 12px 0;">
                                <li>Tap <b>Open ${appName}</b> below (or open ${appName} on your phone).</li>
                                <li>Select <b>To UPI ID / Mobile Number</b> and <b>Paste</b> <code>${upiId}</code> (or enter mobile <b>${mobileNo}</b>).</li>
                                <li>Or tap <b>Scan any QR</b> &rarr; <b>Upload from Gallery</b> using the downloaded QR code.</li>
                            </ol>
                            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
                                <button type="button" onclick="window.copyTextToClipboard('${upiId}'); this.innerHTML='<i class=\\'fa fa-check\\'></i> UPI ID Copied';" style="background:#e2e8f0; border:1px solid #cbd5e1; color:#0f172a; font-size:12px; font-weight:700; padding:6px 10px; border-radius:6px; cursor:pointer;">
                                    <i class="fa fa-copy"></i> Copy UPI ID (${upiId})
                                </button>
                                <button type="button" onclick="window.copyTextToClipboard('${mobileNo}'); this.innerHTML='<i class=\\'fa fa-check\\'></i> Number Copied';" style="background:#e2e8f0; border:1px solid #cbd5e1; color:#0f172a; font-size:12px; font-weight:700; padding:6px 10px; border-radius:6px; cursor:pointer;">
                                    <i class="fa fa-phone"></i> Copy Mobile (${mobileNo})
                                </button>
                            </div>
                        </div>
                    `,
                    icon: 'info',
                    showCancelButton: true,
                    confirmButtonColor: appType === 'phonepe' ? '#5f259f' : '#1a73e8',
                    cancelButtonColor: '#64748b',
                    confirmButtonText: `<i class="fa fa-external-link"></i> Open ${appName}`,
                    cancelButtonText: 'Close'
                }).then(function (result) {
                    if (result.isConfirmed) {
                        window.copyTextToClipboard(upiId);
                        window.openNativePaymentAppHome(appType);
                    }
                });
            } else {
                window.openNativePaymentAppHome(appType);
            }
        };

        window.openBankTransferUpiApp = function (appType) {
            const acNo = '0093000109098326';
            const ifsc = 'PUNB0009300';
            const acName = 'CLIMBERS CIRCLE';
            const modeEl = document.getElementById('modalPayMode');
            if (modeEl) modeEl.value = 'BANK_TRANSFER';
            const recEl = document.getElementById('modalPayReceiver');
            if (recEl) {
                for (let i = 0; i < recEl.options.length; i++) {
                    if (/bank|climber/i.test(recEl.options[i].text) || recEl.options[i].value === '2') {
                        recEl.selectedIndex = i;
                        break;
                    }
                }
            }

            window.copyTextToClipboard(acNo);

            if (appType === 'copyall') {
                if (typeof toastr !== "undefined") {
                    toastr.success(`Account No (${acNo}) copied! IFSC: ${ifsc}`, "Bank Details Copied");
                }
                return;
            }

            const appName = appType === 'phonepe' ? 'PhonePe' : 'Google Pay (GPay)';
            if (typeof Swal !== "undefined") {
                Swal.fire({
                    title: `Bank Transfer via ${appName}`,
                    html: `
                        <div style="text-align:left; font-size:13.5px; line-height:1.6; color:#1e293b;">
                            <div style="background:#f0fdf4; border:1px solid #86efac; border-radius:8px; padding:10px 12px; margin-bottom:12px; color:#166534; font-weight:600;">
                                <i class="fa fa-check-circle"></i> A/C Number <b>${acNo}</b> has been copied to your clipboard!
                            </div>
                            <ol style="padding-left:18px; margin:0 0 12px 0;">
                                <li>Tap <b>Open ${appName}</b> below.</li>
                                <li>In ${appName}, tap <b>To Bank / Self A/C</b> &rarr; <b>Bank Transfer</b>.</li>
                                <li>Select <b>Punjab National Bank</b>, paste A/C No: <b>${acNo}</b> and enter IFSC: <b>${ifsc}</b> (${acName}).</li>
                            </ol>
                            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:8px;">
                                <button type="button" onclick="window.copyTextToClipboard('${acNo}'); this.innerHTML='<i class=\\'fa fa-check\\'></i> A/C Copied';" style="background:#e2e8f0; border:1px solid #cbd5e1; color:#0f172a; font-size:12px; font-weight:700; padding:6px 10px; border-radius:6px; cursor:pointer;">
                                    <i class="fa fa-copy"></i> Copy A/C (${acNo})
                                </button>
                                <button type="button" onclick="window.copyTextToClipboard('${ifsc}'); this.innerHTML='<i class=\\'fa fa-check\\'></i> IFSC Copied';" style="background:#e2e8f0; border:1px solid #cbd5e1; color:#0f172a; font-size:12px; font-weight:700; padding:6px 10px; border-radius:6px; cursor:pointer;">
                                    <i class="fa fa-copy"></i> Copy IFSC (${ifsc})
                                </button>
                            </div>
                        </div>
                    `,
                    icon: 'info',
                    showCancelButton: true,
                    confirmButtonColor: appType === 'phonepe' ? '#5f259f' : '#1a73e8',
                    cancelButtonColor: '#64748b',
                    confirmButtonText: `<i class="fa fa-external-link"></i> Open ${appName}`,
                    cancelButtonText: 'Close'
                }).then(function (result) {
                    if (result.isConfirmed) {
                        window.copyTextToClipboard(acNo);
                        window.openNativePaymentAppHome(appType);
                    }
                });
            } else {
                window.openNativePaymentAppHome(appType);
            }
        };

        window.closeCoursePaymentModal = function () {
            const modal = document.getElementById('coursePaymentModal');
            if (modal) modal.style.display = 'none';
        };

        window.autoCalcAgeFromDob = function (dobVal) {
            if (!dobVal) return;
            const dob = new Date(dobVal);
            if (isNaN(dob.getTime())) return;
            const today = new Date();
            let age = today.getFullYear() - dob.getFullYear();
            const m = today.getMonth() - dob.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
                age--;
            }
            if (age > 0 && age < 120) {
                const ageInput = document.getElementById('fullRegAge');
                if (ageInput) ageInput.value = age;
            }
        };

        window.setFoodHabit = function (el, val) {
            const parent = el.parentElement;
            parent.querySelectorAll('.cc-toggle-pill').forEach(function (p) { p.classList.remove('active'); });
            el.classList.add('active');
            document.getElementById('foodHabitVal').value = val;
        };

        window.setCampingExp = function (el, val) {
            const parent = el.parentElement;
            parent.querySelectorAll('.cc-toggle-pill').forEach(function (p) { p.classList.remove('active'); });
            el.classList.add('active');
            document.getElementById('campingExpVal').value = val;
        };

        window.toggleCourseCheck = function (el) {
            document.querySelectorAll('.cc-course-card').forEach(function (c) { c.classList.remove('checked'); });
            el.classList.add('checked');
            window.syncSelectedCourseCardToBatchDropdown();
        };

        window.matchCourseTitleToBatchId = function (courseTitle) {
            if (!publicCourseBatches || publicCourseBatches.length === 0) return "";
            const t = (courseTitle || "").toUpperCase();
            for (let i = 0; i < publicCourseBatches.length; i++) {
                const b = publicCourseBatches[i];
                const bName = (b.courseName || b.CourseName || "").toUpperCase();
                const bCode = (b.courseCode || b.CourseCode || "").toUpperCase();
                if ((t.includes("ROCK") || t.includes("BASIC")) && (bName.includes("BASIC") || bCode.includes("BASIC"))) return b.courseBatchId || b.CourseBatchId;
                if (t.includes("CAMP") && (bName.includes("CAMP") || bCode.includes("CAMP"))) return b.courseBatchId || b.CourseBatchId;
                if ((t.includes("TREK") || t.includes("SENIOR")) && (bName.includes("TREK") || bCode.includes("TREK"))) return b.courseBatchId || b.CourseBatchId;
                if ((t.includes("PRACTICE") || t.includes("ROPE")) && (bName.includes("PRACTICE") || bCode.includes("PRACTICE"))) return b.courseBatchId || b.CourseBatchId;
            }
            return publicCourseBatches[0].courseBatchId || publicCourseBatches[0].CourseBatchId || "";
        };

        window.syncSelectedCourseCardToBatchDropdown = function () {
            const checkedCard = document.querySelector('.cc-course-card.checked .cc-course-title');
            const selectedTitle = checkedCard ? checkedCard.textContent.trim() : "Basic Rock Climbing";
            const matchedId = window.matchCourseTitleToBatchId(selectedTitle);
            const batchSelect = document.getElementById('modalCourseBatchId');
            if (batchSelect && matchedId) {
                batchSelect.value = matchedId;
            }
        };

        window.loadPublicRegistrationMeta = function () {
            if (!document.getElementById('modalCourseBatchId')) return;
            fetch('/Home/GetPublicCourseRegistrationMeta')
                .then(function (r) { return r.json(); })
                .then(function (data) {
                    if (!data) return;
                    publicCourseBatches = data.batches || [];
                    publicPaymentReceivers = data.receivers || [];

                    const batchSelect = document.getElementById('modalCourseBatchId');
                    if (batchSelect && publicCourseBatches.length > 0) {
                        batchSelect.innerHTML = '';
                        publicCourseBatches.forEach(function (b) {
                            const id = b.courseBatchId || b.CourseBatchId;
                            const name = b.courseName || b.CourseName || 'Course';
                            const yr = b.courseYear || b.CourseYear || '';
                            const fee = b.totalCourseFee || b.TotalCourseFee || 4000;
                            const opt = document.createElement('option');
                            opt.value = id;
                            opt.textContent = `${name} (${yr}) - Fee: ₹${fee}`;
                            opt.setAttribute('data-fee', fee);
                            batchSelect.appendChild(opt);
                        });
                        window.syncSelectedCourseCardToBatchDropdown();
                    }

                    const recSelect = document.getElementById('modalPayReceiver');
                    if (recSelect && publicPaymentReceivers.length > 0) {
                        recSelect.innerHTML = '';
                        publicPaymentReceivers.forEach(function (r) {
                            const id = r.courseAccountantId || r.CourseAccountantId;
                            const name = r.name || r.Name || '';
                            const opt = document.createElement('option');
                            opt.value = id;
                            opt.textContent = name;
                            recSelect.appendChild(opt);
                        });
                    }
                })
                .catch(function (err) { console.warn('Could not load registration meta:', err); });
        };

        window.prepareAndPrintRegistration = function (useLastSubmittedSnapshot) {
            const getVal = function (id) { return (document.getElementById(id) ? document.getElementById(id).value.trim() : ''); };
            const currentName = getVal("fullRegName");
            const snap = (useLastSubmittedSnapshot && lastSubmittedPrintSnapshot)
                ? lastSubmittedPrintSnapshot
                : (!currentName && lastSubmittedPrintSnapshot ? lastSubmittedPrintSnapshot : window.captureFormSnapshot());

            const setInput = function (id, val) {
                const el = document.getElementById(id);
                if (el) {
                    el.value = val || '';
                    el.setAttribute('value', val || '');
                }
            };

            setInput("pName", snap.Name);
            setInput("pParent", snap.Parent);
            setInput("pAddress1", snap.Address1);
            setInput("pAddress2", snap.Address2);
            setInput("pPhone", snap.Phone);
            setInput("pGuardianPhone", snap.GuardianPhone);
            setInput("pGender", snap.Gender);
            setInput("pDob", snap.Dob);
            setInput("pAge", snap.Age);
            setInput("pBlood", snap.Blood);
            setInput("pProfession", snap.Profession);
            setInput("pEmail", snap.Email);
            setInput("pLanguage", snap.Language);
            setInput("pWeight", snap.Weight);
            setInput("pHeightFt", snap.HeightFt);
            setInput("pHeightIn", snap.HeightIn);
            setInput("pProblem", snap.Problem);

            const paidAmt = parseFloat(snap.PaidAmount) || 2000;
            const totFee = parseFloat(snap.TotalFee) || 4000;
            const balAmt = Math.max(0, totFee - paidAmt);
            setInput("pAdvancePaid", `${paidAmt}/-`);
            setInput("pBalanceDue", `${balAmt}/-`);

            if (document.getElementById("pPlace")) document.getElementById("pPlace").textContent = snap.Place || "Kolkata";
            if (document.getElementById("pDeclName")) document.getElementById("pDeclName").textContent = snap.Name || "";

            const foodVal = snap.FoodVal || 'Veg';
            document.querySelectorAll('.p-food-toggle').forEach(function (el) {
                el.classList.toggle('selected', el.getAttribute('data-val') === foodVal);
            });

            const expVal = snap.ExpVal || 'No';
            document.querySelectorAll('.p-exp-toggle').forEach(function (el) {
                el.classList.toggle('selected', el.getAttribute('data-val') === expVal);
            });

            const selectedTitles = snap.SelectedTitles || [];
            document.querySelectorAll('.p-course-opt').forEach(function (el) {
                const cName = el.getAttribute('data-course');
                const box = el.querySelector('.course-check-box');
                if (box) {
                    box.classList.toggle('checked', selectedTitles.includes(cName));
                }
            });

            if (document.getElementById("pEmergName")) document.getElementById("pEmergName").textContent = snap.EmergName || "";
            if (document.getElementById("pEmergRel")) document.getElementById("pEmergRel").textContent = snap.EmergRel || "";
            if (document.getElementById("pEmergPhone")) document.getElementById("pEmergPhone").textContent = snap.EmergPhone || "";
            if (document.getElementById("pEmergAddr")) document.getElementById("pEmergAddr").textContent = snap.EmergAddr || "";

            setTimeout(function () {
                window.print();
            }, 300);
        };

        window.confirmAndSubmitCourseEnrollment = function () {
            const getVal = function (id) { return (document.getElementById(id) ? document.getElementById(id).value.trim() : ''); };

            const batchId = parseInt(getVal("modalCourseBatchId")) || 0;
            const payAmount = parseFloat(getVal("modalPayAmount")) || 0;
            const payMode = getVal("modalPayMode") || "UPI";
            const payReceiverSelect = document.getElementById("modalPayReceiver");
            const payReceiver = payReceiverSelect ? payReceiverSelect.value : "1";
            const payReceiverName = (payReceiverSelect && payReceiverSelect.selectedIndex >= 0)
                ? payReceiverSelect.options[payReceiverSelect.selectedIndex].text
                : "Dipto";
            const payTxnRef = getVal("modalPayTxnRef");
            const payRemarks = getVal("modalPayRemarks");

            const payAmtInput = document.getElementById("modalPayAmount");
            if (payAmount < 2000) {
                if (payAmtInput) window.validateModalAdvancePayment(payAmtInput);
                const minAdvMsg = "Minimum advance payment for registration is ₹2,000/- (Non-refundable). Registration is not allowed for advance payments below ₹2,000.";
                if (typeof Swal !== "undefined") {
                    Swal.fire({
                        title: 'Minimum Advance ₹2,000 Required',
                        html: `<div style="font-size:14.5px; line-height:1.6;">Our minimum advance amount is <b>₹2,000/-</b> (non-refundable).<br/>Please pay at least <b>₹2,000/-</b> to complete your course registration.</div>`,
                        icon: 'warning',
                        confirmButtonColor: '#b08b45'
                    });
                } else {
                    alert(minAdvMsg);
                }
                return;
            }

            if (payMode !== "CASH" && !payTxnRef) {
                if (typeof Swal !== "undefined") {
                    Swal.fire({ title: 'Transaction Reference Required', text: 'Please enter your UPI Transaction ID / UTR / Reference Number.', icon: 'warning', confirmButtonColor: '#b08b45' });
                } else {
                    alert('Please enter your Transaction Reference / UTR Number.');
                }
                return;
            }

            const checkedCard = document.querySelector('.cc-course-card.checked .cc-course-title');
            const selectedCourseTitle = checkedCard ? checkedCard.textContent.trim() : "Basic Rock Climbing";

            const payload = {
                ClubActivityId: parseInt(getVal("fullRegActivityId")) || 0,
                CourseBatchId: batchId,
                SelectedCourseName: selectedCourseTitle,

                FullName: getVal("fullRegName"),
                FatherMotherName: getVal("fullRegParentName"),
                Address1: getVal("fullRegAddress1"),
                Address2: getVal("fullRegAddress2"),
                Place: getVal("fullRegPlace") || "Kolkata",
                Phone: getVal("fullRegPhone"),
                GuardianPhone: getVal("fullRegGuardianPhone"),
                Gender: getVal("fullRegGender") || "MALE",
                DateOfBirth: getVal("fullRegDob") || null,
                Age: parseInt(getVal("fullRegAge")) || null,
                BloodGroup: getVal("fullRegBloodGroup"),
                Profession: getVal("fullRegProfession"),
                Email: getVal("fullRegEmail"),
                MotherTongue: getVal("fullRegLanguage"),
                FoodHabit: getVal("foodHabitVal") || "Veg",
                Weight: getVal("fullRegWeight"),
                HeightFt: parseInt(getVal("fullRegHeightFt")) || null,
                HeightIn: parseInt(getVal("fullRegHeightIn")) || null,
                PreferableJourneyTime: getVal("fullRegJourneyTime"),
                PhysicalProblem: getVal("fullRegPhysicalProblem"),
                PreviousCampingExperience: getVal("campingExpVal") || "No",
                ReferencePerson: getVal("fullRegReferencePerson") || "Online Registration",

                EmergencyContactName: getVal("fullRegEmergName"),
                EmergencyRelationship: getVal("fullRegEmergRelation"),
                EmergencyPhone: getVal("fullRegEmergPhone"),
                EmergencyAddress: getVal("fullRegEmergAddress"),

                PaymentAmount: payAmount,
                PaymentMode: payMode,
                PaymentReceiver: payReceiver,
                PaymentReceiverName: payReceiverName,
                TransactionReference: payTxnRef,
                PaymentRemarks: payRemarks,

                ReportingDateText: reportingDateStr,
                ReturnDateText: returnDateStr
            };

            const btn = document.getElementById("btnConfirmPaymentAndEnroll");
            const origHtml = btn.innerHTML;
            btn.disabled = true;
            btn.innerHTML = "<i class='fa fa-spinner fa-spin'></i> Processing Enrollment...";

            fetch('/Home/SubmitOnlineCourseEnrollment', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            })
            .then(function (r) { return r.json(); })
            .then(function (res) {
                btn.disabled = false;
                btn.innerHTML = origHtml;

                if (res && res.success) {
                    lastSubmittedPrintSnapshot = window.captureFormSnapshot({
                        PaidAmount: payAmount,
                        TotalFee: res.totalCourseFee || defaultNumFee
                    });

                    window.resetFullCourseRegistrationForm();
                    window.closeCoursePaymentModal();

                    const regNo = res.registrationNumber || 'REG-CONFIRMED';
                    const cName = res.courseName || selectedCourseTitle;
                    const emailNote = res.emailSent
                        ? `<div style="margin-top:10px; color:#16a34a; font-weight:600;"><i class="fa fa-envelope"></i> An official confirmation email has been sent to <b>${payload.Email}</b>.</div>`
                        : `<div style="margin-top:10px; color:#64748b; font-size:13px;"><i class="fa fa-info-circle"></i> Please save your Registration Number and print your form for reporting.</div>`;

                    if (typeof Swal !== "undefined") {
                        Swal.fire({
                            title: 'Enrollment Confirmed!',
                            html: `
                                <div style="text-align:left; font-size:14px; line-height:1.6;">
                                    <div style="background:#f0fdf4; border:1px solid #bbf7d0; border-radius:8px; padding:12px 14px; margin-bottom:12px; text-align:center;">
                                        <div style="font-size:11.5px; color:#15803d; text-transform:uppercase; font-weight:700;">Registration Number</div>
                                        <div style="font-size:22px; font-weight:800; color:#166534;">${regNo}</div>
                                        <span style="display:inline-block; background:#16a34a; color:#fff; font-size:11px; font-weight:700; padding:2px 10px; border-radius:12px; margin-top:4px;">${res.status || 'CONFIRMED'}</span>
                                    </div>
                                    <div><b>Participant:</b> ${payload.FullName}</div>
                                    <div><b>Course:</b> ${cName} (${res.courseYear || new Date().getFullYear()})</div>
                                    <div><b>Amount Paid:</b> ₹${payAmount.toFixed(2)} (${payMode}${payTxnRef ? ' - Ref: ' + payTxnRef : ''})</div>
                                    ${emailNote}
                                </div>
                            `,
                            icon: 'success',
                            showCancelButton: true,
                            confirmButtonColor: '#b08b45',
                            cancelButtonColor: '#334155',
                            confirmButtonText: '<i class="fa fa-print"></i> Print / Save Form as PDF',
                            cancelButtonText: 'Done'
                        }).then(function (result) {
                            if (result.isConfirmed) {
                                window.prepareAndPrintRegistration(true);
                            }
                        });
                    } else {
                        alert(`Enrollment Confirmed! Registration No: ${regNo}`);
                    }
                } else {
                    const errMsg = (res && res.message) ? res.message : 'Could not complete enrollment. Please verify your details.';
                    if (typeof Swal !== "undefined") {
                        Swal.fire({ title: 'Enrollment Error', text: errMsg, icon: 'error', confirmButtonColor: '#b08b45' });
                    } else {
                        alert(errMsg);
                    }
                }
            })
            .catch(function () {
                btn.disabled = false;
                btn.innerHTML = origHtml;
                if (typeof Swal !== "undefined") {
                    Swal.fire({ title: 'Network Error', text: 'Unable to submit enrollment. Please try again.', icon: 'error', confirmButtonColor: '#b08b45' });
                } else {
                    alert('Network error while submitting enrollment.');
                }
            });
        };

        window.loadPublicRegistrationMeta();

        const form = document.getElementById("fullCourseRegistrationForm");
        if (form) {
            form.addEventListener("submit", function (e) {
                e.preventDefault();

                const name = document.getElementById("fullRegName").value.trim();
                const email = document.getElementById("fullRegEmail").value.trim();
                const phone = document.getElementById("fullRegPhone").value.trim();
                const parentName = document.getElementById("fullRegParentName").value.trim();
                const address1 = document.getElementById("fullRegAddress1").value.trim();

                if (!name || !phone || !email || !parentName || !address1) {
                    if (typeof Swal !== "undefined") {
                        Swal.fire({
                            title: 'Required Fields Missing',
                            text: 'Please fill in Name, Father/Mother Name, Address, Contact Number, and Email Address.',
                            icon: 'warning',
                            confirmButtonColor: '#b08b45'
                        });
                    } else {
                        alert('Please fill in all required fields.');
                    }
                    return;
                }

                const summaryNameEl = document.getElementById("modalSummaryCandidateName");
                if (summaryNameEl) summaryNameEl.textContent = name;

                window.syncSelectedCourseCardToBatchDropdown();

                const payModal = document.getElementById("coursePaymentModal");
                if (payModal) {
                    payModal.style.display = "flex";
                }
            });
        }
    }

    // =========================================================================
    // ACTION: onlineregistrationform (Home/OnlineRegistrationForm)
    // =========================================================================
    if (action_name === "onlineregistrationform" || document.getElementById("hiddenRedirectUrl")) {
        const redirectEl = document.getElementById("hiddenRedirectUrl");
        if (redirectEl && redirectEl.value) {
            window.location.replace(redirectEl.value);
        }
    }
});
