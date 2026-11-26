$(document).ready(function () {

    const toggleBtn = document.querySelector('.toggle_btn')
    const toggleBtnIcon = document.querySelector('.toggle_btn i')
    const dropDownMenu = document.querySelector('.dropdown_menu')

    if (toggleBtn) {
        toggleBtn.onclick = function () {
            dropDownMenu.classList.toggle('open')
            const isOpen = dropDownMenu.classList.contains('open')

            toggleBtnIcon.classList = isOpen
                ? 'fa-solid fa-xmark'
                : 'fa-solid fa-bars'
        };
    }

    //toggleBtn.onclick = function () {
        
    //}

    // =========nav-ber==========

    document.addEventListener('DOMContentLoaded', function () {
        const nav = document.querySelector('.nav');

        if (!nav) return; // safety check

        window.addEventListener('scroll', fixNav);

        function fixNav() {
            if (window.scrollY > nav.offsetHeight + 150) {
                nav.classList.add('active');
            } else {
                nav.classList.remove('active');
            }
        }
    });


    const links = document.querySelectorAll('nav a');
    links.forEach(link => {
        link.addEventListener('click', function () {
            links.forEach(otherLink => otherLink.classList.remove('active'));
            this.classList.add('active');
        });
    });

    // =========nav-ber-end==========
   
    // ========swip-card-design========
    var swiper = new Swiper('.swiper-container', {
        grabCursor: true,
        centeredSlides: true,
        freeMode: false,
        slideToClickedSlide: false,
        preventClicks: false,
        preventClicksPropagation: false,
        touchStartPreventDefault: false,
        watchSlidesProgress: true,
        slidesPerView: 'auto',
        effect: 'coverflow',
        coverflowEffect: {
            rotate: 35,
            stretch: 0,
            depth: 100,
            modifier: 1,
            slideShadows: true
        },
        pagination: {
            el: '.swiper-pagination',
            clickable: true,
            dynamicBullets: true
        }
    });

    function findSlideCardAtPoint(clientX, clientY) {
        var slides = document.querySelectorAll('.swiper-container .slide-card');
        var bestSlide = null;
        var bestZ = -999999;
        var activeIdx = (swiper && typeof swiper.activeIndex === 'number') ? swiper.activeIndex : 0;

        for (var i = 0; i < slides.length; i++) {
            var slide = slides[i];
            var rect = slide.getBoundingClientRect();
            if (clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom) {
                var z = parseInt(slide.style.zIndex, 10);
                if (isNaN(z)) {
                    z = -Math.abs(i - activeIdx);
                }
                if (z > bestZ) {
                    bestZ = z;
                    bestSlide = slide;
                }
            }
        }
        return bestSlide;
    }

    function navigateFromSlideCard(slideEl) {
        if (!slideEl) return;
        var $slide = $(slideEl);
        var url = $slide.attr('data-href') || $slide.find('a.know-more-btn').attr('href');
        if (url && url !== '#' && url !== 'javascript:void(0);') {
            window.location.href = url;
        }
    }

    var pointerDownPos = null;
    var lastNavTime = 0;

    $(document).on('mousedown touchstart', '.swiper-container', function (e) {
        var touch = (e.originalEvent && e.originalEvent.touches && e.originalEvent.touches[0]) || e;
        pointerDownPos = { x: touch.clientX, y: touch.clientY };
    });

    $(document).on('mousemove', '.swiper-container', function (e) {
        var hit = $(e.target).closest('.slide-card')[0] || findSlideCardAtPoint(e.clientX, e.clientY);
        this.style.cursor = hit ? 'pointer' : '';
    });

    $(document).on('mouseup touchend', '.swiper-container', function (e) {
        if (!pointerDownPos) return;
        var touch = (e.originalEvent && e.originalEvent.changedTouches && e.originalEvent.changedTouches[0]) || e;
        var dx = Math.abs(touch.clientX - pointerDownPos.x);
        var dy = Math.abs(touch.clientY - pointerDownPos.y);
        pointerDownPos = null;

        // Ignore if user was dragging/swiping the slider
        if (dx > 10 || dy > 10) return;

        // Ignore clicks on pagination bullets
        if ($(e.target).closest('.swiper-pagination').length > 0) return;

        var targetSlide = $(e.target).closest('.slide-card')[0] || findSlideCardAtPoint(touch.clientX, touch.clientY);
        if (targetSlide) {
            var now = Date.now();
            if (now - lastNavTime > 400) {
                lastNavTime = now;
                navigateFromSlideCard(targetSlide);
            }
        }
    });
    // ========swip-card-design-end========


    // ========video========
    var windowWidth = $(window).width();
    if (windowWidth > 640) {
        $("video , .Video-playbtn").click(function () {
            var video = $("#rightVideo").get(0);
            if (video.paused) {
                console.log("play");
                video.play();

                $(".Video-playbtn").hide();
                $(this).closest(".HomeVideoInner").find(".HomeVideoTitleSection").addClass("animate_it");
                $(this).closest(".HomeVideoInner").find(".HomeVideoTitleSection").removeClass("animate_reverse");
                $(this).siblings(".play-btn").hide();
            } else {
                video.pause();
                console.log("pause");

                $(".Video-playbtn").show();
                $(".Video-playbtn").show();
                $(this).closest(".HomeVideoInner").find(".HomeVideoTitleSection").removeClass("animate_it");
                $(this).closest(".HomeVideoInner").find(".HomeVideoTitleSection").addClass("animate_reverse");
                $(video).parent().siblings(".play-btn").show();
            }
            return false;
        });

        document.addEventListener('play', function (e) {
            var video = e.target;
            if (video.nodeName === 'VIDEO') {
                $('video').siblings(".Video-playbtn").hide();
                $(this).closest(".HomeVideoInner").find(".HomeVideoTitleSection").addClass("animate_it");
                $(this).closest(".HomeVideoInner").find(".HomeVideoTitleSection").removeClass("animate_reverse");
            }
        }, true);

        document.addEventListener('pause', function (e) {
            var video = e.target;
            if (video.nodeName === 'VIDEO') {
                $('video').siblings(".Video-playbtn").show();
                $(this).closest(".HomeVideoInner").find(".HomeVideoTitleSection").removeClass("animate_it");
                $(this).closest(".HomeVideoInner").find(".HomeVideoTitleSection").addClass("animate_reverse");
            }
        }, true);

        $(function () {
            $('#rightVideo').on('ended', function () {
                var video = $("#rightVideo").get(0);
                $(this).closest(".HomeVideoInner").find(".HomeVideoTitleSection").removeClass("animate_it");
                $(this).closest(".HomeVideoInner").find(".HomeVideoTitleSection").addClass("animate_reverse");
                $(this).closest(".HomeVideoInner").find(".Video-playbtn").show();
            });
        });

    }

    // ================team-swiper===============
    swaiper();
    function swaiper() {
        var agSlideFlickity = $('.js-flickity-slider').flickity({
            autoPlay: 2000,
            imagesLoaded: true,
            percentPosition: false,
            prevNextButtons: false,
            initialIndex: 5,
            pageDots: false,
            groupCells: 1
        });

        var agCard = agSlideFlickity.find('.js-carousel-cell .js-card-bg'),
            agTransform = 'string' == typeof document.documentElement.style.transform ? 'transform' : 'WebkitTransform',
            agSlide = agSlideFlickity.data('flickity');

        agSlideFlickity.on('scroll.flickity', function () {
            agSlide.slides.forEach(function (t, e) {
                var n = agCard[e],
                    i = -1 * (t.target + agSlide.x) / 3;

                n.style[agTransform] = 'translateX(' + i + 'px)';
            });
        });

        agSlideFlickity.on('dragStart.flickity', function (t, e) {
            document.ontouchmove = function (t) {
                t.preventDefault();
            }
        });

        agSlideFlickity.on('dragEnd.flickity', function (t, e) {
            document.ontouchmove = function () {
                return true;
            }
        })
    }

});