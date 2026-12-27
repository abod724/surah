/* ═══════════════════════════════════════════════════
   ريشة — الفلاتر والسرعات
   ملف: filters-speeds.js
   ═══════════════════════════════════════════════════ */
(function() {
  'use strict';

  if (typeof window === 'undefined') return;

  var montageAttempts = 0;
  function waitForMontage() {
    if (typeof images === 'undefined' || typeof pushHistory === 'undefined') {
      if (++montageAttempts > 40) { console.warn('filters-speeds: لم يجهز المونتاج'); return; }
      setTimeout(waitForMontage, 250);
      return;
    }
    initFiltersSpeeds();
  }

  function initFiltersSpeeds() {
    if (window._filtersSpeedsInitialized) return;
    window._filtersSpeedsInitialized = true;
    injectStyles();
    injectUI();
    console.log('✅ الفلاتر والسرعات جاهزة');
  }

  /* ═══ الفلاتر ═══ */
  var FILTERS = [
    {id:'none',     name:'بدون',      emoji:'⭕', css:'none'},
    {id:'grayscale',name:'أبيض وأسود',emoji:'⚫', css:'grayscale(1) contrast(1.1)'},
    {id:'warm',     name:'دافئ',      emoji:'🌅', css:'saturate(1.3) hue-rotate(-10deg) brightness(1.05)'},
    {id:'cold',     name:'بارد',      emoji:'❄️', css:'saturate(1.1) hue-rotate(20deg) brightness(1.02)'},
    {id:'vintage',  name:'قديم',      emoji:'📸', css:'sepia(0.6) saturate(1.2) contrast(1.1) brightness(0.95)'},
    {id:'cinematic',name:'سينمائي',   emoji:'🎬', css:'contrast(1.3) saturate(0.9) brightness(0.95)'},
    {id:'hdr',      name:'HDR',       emoji:'✨', css:'contrast(1.4) saturate(1.3) brightness(1.1)'},
    {id:'pastel',   name:'باستيل',    emoji:'🌸', css:'saturate(0.7) brightness(1.15) contrast(0.9)'},
    {id:'vibrant',  name:'نابض',      emoji:'🌈', css:'saturate(1.6) contrast(1.15)'},
    {id:'film',     name:'فيلم',      emoji:'🎞️', css:'sepia(0.3) saturate(1.4) contrast(1.2)'},
    {id:'dark',     name:'داكن',      emoji:'🌃', css:'brightness(0.7) contrast(1.3) saturate(0.9)'},
    {id:'bright',   name:'مشرق',      emoji:'☀️', css:'brightness(1.25) contrast(1.05)'}
  ];

  var SPEEDS = [
    {value:0.25, label:'0.25x', name:'بطيء جداً'},
    {value:0.5,  label:'0.5x',  name:'بطيء'},
    {value:0.75, label:'0.75x', name:'شبه بطيء'},
    {value:1,    label:'1x',    name:'عادي'},
    {value:1.5,  label:'1.5x',  name:'سريع'},
    {value:2,    label:'2x',    name:'سريع جداً'},
    {value:3,    label:'3x',    name:'فائق'},
    {value:4,    label:'4x',    name:'مجنون'}
  ];

  /* ═══ حقن الأنماط ═══ */
  function injectStyles() {
    var style = document.createElement('style');
    style.textContent = `
      .filter-panel {
        padding: 12px 0;
        border-top: 1.5px solid #e2e8f0;
        margin-top: 12px;
      }
      .filter-panel-title {
        font-size: 13px;
        font-weight: 900;
        color: #0f172a;
        margin-bottom: 10px;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .filters-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(75px, 1fr));
        gap: 6px;
      }
      .filter-btn {
        min-height: 44px;
        padding: 8px 4px;
        border: 2px solid #e2e8f0;
        border-radius: 10px;
        background: #fff;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 2px;
        font-family: 'Cairo', sans-serif;
        font-weight: 700;
        font-size: 10px;
        color: #475569;
        transition: all 0.15s;
      }
      .filter-btn:active { transform: scale(0.95); }
      .filter-btn.active {
        border-color: #0f172a;
        background: #f1f5f9;
        color: #0f172a;
      }
      .filter-btn .filter-emoji {
        font-size: 20px;
        line-height: 1;
      }
      .filter-btn .filter-name {
        text-align: center;
        line-height: 1.2;
      }

      .speeds-grid {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
      }
      .speed-btn {
        min-height: 44px;
        padding: 10px 4px;
        border: 2px solid #e2e8f0;
        border-radius: 10px;
        background: #fff;
        cursor: pointer;
        font-family: 'Cairo', sans-serif;
        font-weight: 800;
        font-size: 13px;
        color: #475569;
        transition: all 0.15s;
        direction: ltr;
      }
      .speed-btn:active { transform: scale(0.95); }
      .speed-btn.active {
        border-color: #0f172a;
        background: #0f172a;
        color: #fff;
      }
      .speed-btn.slow { color: #3b82f6; }
      .speed-btn.slow.active { background: #3b82f6; border-color: #3b82f6; color: #fff; }
      .speed-btn.fast { color: #ef4444; }
      .speed-btn.fast.active { background: #ef4444; border-color: #ef4444; color: #fff; }

      .filter-hint {
        font-size: 11px;
        color: #94a3b8;
        margin-top: 8px;
        text-align: center;
        font-weight: 600;
      }
    `;
    document.head.appendChild(style);
  }

  /* ═══ حقن الواجهة ═══ */
  var injectAttempts = 0;
  function injectUI() {
    var animatePanel = document.getElementById('panel-animate');
    var animateContent = document.getElementById('animateContent');
    if (!animatePanel || !animateContent) {
      if (++injectAttempts > 40) { console.warn('filters-speeds: لا يوجد panel-animate'); return; }
      setTimeout(injectUI, 250);
      return;
    }
    if (document.getElementById('filtersGrid')) return;

      // خلي الفلاتر تحت القسم الموجود
      var filtersHTML = `
        <div class="filter-panel">
          <div class="filter-panel-title">🎨 فلاتر الألوان</div>
          <div class="filters-grid" id="filtersGrid"></div>
          <div class="filter-hint">💡 اضغط فلتر لتطبيقه</div>
        </div>
        <div class="filter-panel">
          <div class="filter-panel-title">⏩ سرعة الفيديو</div>
          <div class="speeds-grid" id="speedsGrid"></div>
          <div class="filter-hint">💡 يعمل على الفيديو فقط</div>
        </div>
      `;

      animateContent.insertAdjacentHTML('beforeend', filtersHTML);

    renderFilters();
    renderSpeeds();
    setupFilterListeners();
    setupSpeedListeners();
    updateFilterUI();
    updateSpeedUI();
  }

  /* ═══ رسم الفلاتر ═══ */
  function renderFilters() {
    var grid = document.getElementById('filtersGrid');
    if (!grid) return;
    grid.innerHTML = '';

    FILTERS.forEach(function(filter) {
      var btn = document.createElement('button');
      btn.className = 'filter-btn';
      btn.type = 'button';
      btn.dataset.filter = filter.id;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', 'فلتر ' + filter.name);
      btn.innerHTML = '<span class="filter-emoji">' + filter.emoji + '</span>' +
                      '<span class="filter-name">' + filter.name + '</span>';
      grid.appendChild(btn);
    });
  }

  /* ═══ رسم السرعات ═══ */
  function renderSpeeds() {
    var grid = document.getElementById('speedsGrid');
    if (!grid) return;
    grid.innerHTML = '';

    SPEEDS.forEach(function(speed) {
      var btn = document.createElement('button');
      btn.className = 'speed-btn';
      if (speed.value < 1) btn.classList.add('slow');
      if (speed.value > 1) btn.classList.add('fast');
      btn.type = 'button';
      btn.dataset.speed = speed.value;
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', 'سرعة ' + speed.label);
      btn.textContent = speed.label;
      btn.title = speed.name;
      grid.appendChild(btn);
    });
  }

  /* ═══ أحداث الفلاتر ═══ */
  function setupFilterListeners() {
    var grid = document.getElementById('filtersGrid');
    if (!grid) return;

    grid.addEventListener('click', function(e) {
      var btn = e.target.closest('.filter-btn');
      if (!btn) return;
      if (typeof selectedImageIndex === 'undefined' || selectedImageIndex < 0) {
        if (typeof showToast === 'function') showToast('اختر صورة أو فيديو أولاً');
        return;
      }
      var filterId = btn.dataset.filter;
      applyFilter(filterId);
    });

    document.addEventListener('resha:selectionChanged', updateFilterUI);
    document.addEventListener('resha:historyChanged', updateFilterUI);
  }

  /* ═══ أحداث السرعات ═══ */
  function setupSpeedListeners() {
    var grid = document.getElementById('speedsGrid');
    if (!grid) return;

    grid.addEventListener('click', function(e) {
      var btn = e.target.closest('.speed-btn');
      if (!btn) return;
      if (typeof selectedImageIndex === 'undefined' || selectedImageIndex < 0) {
        if (typeof showToast === 'function') showToast('اختر فيديو أولاً');
        return;
      }
      var item = images[selectedImageIndex];
      if (item.type !== 'video') {
        if (typeof showToast === 'function') showToast('السرعة تعمل على الفيديو فقط');
        return;
      }
      var speedValue = parseFloat(btn.dataset.speed);
      applySpeed(speedValue);
    });

    document.addEventListener('resha:selectionChanged', updateSpeedUI);
    document.addEventListener('resha:historyChanged', updateSpeedUI);
  }

  /* ═══ تطبيق الفلتر ═══ */
  function applyFilter(filterId) {
    var item = images[selectedImageIndex];
    if (!item) return;

    var filter = FILTERS.find(function(f) { return f.id === filterId; });
    if (!filter) return;

    // احفظ الفلتر في العنصر (منزلقات الألوان تبقى كما هي وتُدمج معه)
    item.filter = filterId;

    // طبّق الفلتر الجاهز + منزلقات الألوان معًا
    var combined = (typeof getItemFilterCss === 'function') ? getItemFilterCss(item) : (filter.css === 'none' ? '' : filter.css);
    if (item.type === 'video') {
      item.media.style.filter = combined;
    } else {
      item.img.style.filter = combined;
    }

    // حدّث الواجهة
    updateFilterUI();
    if (typeof pushHistory === 'function') pushHistory();
    if (typeof renderImagesGrid === 'function') renderImagesGrid();
    if (typeof redrawStaticPreview === 'function') redrawStaticPreview();
    if (typeof activateCanvasForDrag === 'function') activateCanvasForDrag();
    if (typeof showToast === 'function') showToast('تم تطبيق: ' + filter.emoji + ' ' + filter.name);
  }

  /* ═══ تطبيق السرعة ═══ */
  function applySpeed(speedValue) {
    var item = images[selectedImageIndex];
    if (!item || item.type !== 'video') {
      if (typeof showToast === 'function') showToast('السرعة تعمل على الفيديو فقط');
      return;
    }

    speedValue = parseFloat(speedValue);
    if (!isFinite(speedValue) || speedValue <= 0) return;

    // السرعة السابقة قبل الكتابة فوقها: هي التي أنتجت item.duration
    // الحالية، فالمدة الأساسية = duration × السرعة السابقة. بدون حفظها
    // كان كل تغيير متتابع يقسم المدة المعدّلة أصلًا فيفسدها تراكميًا.
    var prevSpeed = parseFloat(item.playbackRate !== undefined ? item.playbackRate
      : (item.speed !== undefined ? item.speed : item._oldSpeed));
    if (!isFinite(prevSpeed) || prevSpeed <= 0) prevSpeed = 1;

    // المدة الأساسية (عند سرعة 1x): القص أولًا، ثم المدة الأصلية
    // المحفوظة، ثم استرجاعها من المدة الحالية والسرعة السابقة.
    var trimDur = (item.trim && isFinite(item.trim.end) && isFinite(item.trim.start))
      ? item.trim.end - item.trim.start : 0;
    var baseDur = 0;
    if (trimDur > 0) {
      baseDur = trimDur;
    } else if (isFinite(item.originalDuration) && item.originalDuration > 0) {
      baseDur = item.originalDuration;
    } else if (isFinite(item.duration) && item.duration > 0 && !item.customDuration) {
      baseDur = item.duration * prevSpeed;
      // ثبّتها حتى لا يعتمد أي تغيير لاحق على الاسترجاع مرة أخرى.
      // (مع مدة مخصصة تكون duration هي المخصصة لا الأساسية، فلا نثبّت.)
      item.originalDuration = baseDur;
    }

    // سرعة تشغيل الفيديو فقط — لا تمس سرعة الحركة
    item._oldSpeed = speedValue;
    item.playbackRate = speedValue;
    item.speed = speedValue;

    // طبّق على الفيديو
    try {
      item.media.playbackRate = speedValue;
    } catch(e) {
      console.warn('Speed apply error:', e);
    }

    // عدّل المدة، إلا إن حدد المستخدم مدة مخصصة صريحة فتبقى.
    if (item.customDuration) {
      if (typeof showToast === 'function') showToast('المدة المخصصة (' + item.customDuration + ' ث) باقية رغم تغيير السرعة');
    } else if (baseDur > 0) {
      item.duration = baseDur / speedValue;
    }

    // حدّث الواجهة
    updateSpeedUI();
    if (typeof pushHistory === 'function') pushHistory();
    if (typeof renderImagesGrid === 'function') renderImagesGrid();
    if (typeof updateInfo === 'function') updateInfo();
    if (typeof renderTimeline === 'function') renderTimeline();
    if (!item.customDuration && typeof showToast === 'function') showToast('السرعة: ' + speedValue + 'x');
  }

  /* ═══ تحديث واجهة الفلاتر ═══ */
  function updateFilterUI() {
    var currentFilterId = 'none';
    if (typeof selectedImageIndex !== 'undefined' && selectedImageIndex >= 0 && images[selectedImageIndex]) {
      currentFilterId = images[selectedImageIndex].filter || 'none';
    }

    document.querySelectorAll('.filter-btn').forEach(function(btn) {
      var active = btn.dataset.filter === currentFilterId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  /* ═══ تحديث واجهة السرعات ═══ */
  function updateSpeedUI() {
    var currentSpeed = 1;
    var isVideo = false;
    if (typeof selectedImageIndex !== 'undefined' && selectedImageIndex >= 0 && images[selectedImageIndex]) {
      var item = images[selectedImageIndex];
      if (item.type === 'video') {
        isVideo = true;
        currentSpeed = item.playbackRate !== undefined ? item.playbackRate : (item.speed !== undefined ? item.speed : 1);
      }
    }

    document.querySelectorAll('.speed-btn').forEach(function(btn) {
      var val = parseFloat(btn.dataset.speed);
      var active = isVideo && val === currentSpeed;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.style.opacity = isVideo ? '1' : '0.5';
      btn.style.pointerEvents = isVideo ? 'auto' : 'none';
    });
  }

  /* ═══ تطبيق الفلتر على الرسم ═══ */
  // نحتاج نعدّل drawImageInCell عشان يطبق الفلتر
  var _origDrawImageInCell = null;

  var patchAttempts = 0;
  var filterSupportWarned = false;
  function patchDrawFunction() {
    // montage.js يطبق الفلتر الجاهز + منزلقات الألوان داخل
    // drawImageInCell نفسه؛ التغليف هنا كان سيطبق الجاهز مرتين.
    if (window._reshaDrawHandlesFilter) return;
    if (typeof drawImageInCell === 'undefined') {
      if (++patchAttempts > 40) return;
      setTimeout(patchDrawFunction, 250);
      return;
    }
    if (_origDrawImageInCell) return; // تم بالفعل

    _origDrawImageInCell = drawImageInCell;

    window.drawImageInCell = function(ctx, item, x, y, w, h, opacity, animProgress) {
      // طبّق الفلتر قبل الرسم
      var filterCss = 'none';
      if (item.filter) {
        var f = FILTERS.find(function(fl) { return fl.id === item.filter; });
        if (f && f.css !== 'none') {
          filterCss = f.css;
        }
      }

      if (filterCss !== 'none' && typeof ctx.filter === 'undefined') {
        if (!filterSupportWarned) {
          filterSupportWarned = true;
          console.warn('هذا المتصفح لا يدعم ctx.filter؛ قد لا تظهر الفلاتر في التصدير');
          if (typeof showToast === 'function') showToast('تنبيه: متصفحك قد لا يُظهر الفلاتر في الفيديو المصدّر');
        }
        _origDrawImageInCell.apply(this, arguments);
      } else if (filterCss !== 'none') {
        ctx.save();
        ctx.filter = filterCss;
        _origDrawImageInCell.apply(this, arguments);
        ctx.filter = 'none';
        ctx.restore();
      } else {
        _origDrawImageInCell.apply(this, arguments);
      }
    };
  }

  patchDrawFunction();

  waitForMontage();

})();
