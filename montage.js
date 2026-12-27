// ============ شاشة الموافقة ============
(function initConsent() {
  function checkConsent() {
    var hasConsented = localStorage.getItem('resha-consent') === 'true';
    var consentOverlay = document.getElementById('consentOverlay');
    var authOverlay = document.getElementById('authOverlay');
    if (!consentOverlay) { setTimeout(checkConsent, 200); return; }
    if (hasConsented) {
      consentOverlay.style.display = 'none';
    } else {
      consentOverlay.style.display = 'flex';
      if (authOverlay) authOverlay.classList.add('hidden');
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkConsent);
  } else { checkConsent(); }
  setTimeout(checkConsent, 500);
})();

document.addEventListener('DOMContentLoaded', function() {
  var check = document.getElementById('consentCheck');
  var btn = document.getElementById('consentBtn');
  if (!check || !btn) return;
  check.addEventListener('change', function() {
    if (this.checked) { btn.disabled = false; btn.style.background = '#0f172a'; btn.style.cursor = 'pointer'; }
    else { btn.disabled = true; btn.style.background = '#cbd5e1'; btn.style.cursor = 'not-allowed'; }
  });
  btn.addEventListener('click', function() {
    if (!check.checked) return;
    localStorage.setItem('resha-consent', 'true');
    localStorage.setItem('resha-consent-date', new Date().toISOString());
    var overlay = document.getElementById('consentOverlay');
    if (overlay) overlay.style.display = 'none';
    var authOverlay = document.getElementById('authOverlay');
    if (authOverlay) authOverlay.classList.remove('hidden');
    if (typeof showToast === 'function') showToast('✅ شكراً لموافقتك');
  });
});

// ============ SUPABASE ============
const SUPABASE_URL='https://yleopsinexfenzfxvmlb.supabase.co';
const SUPABASE_KEY='sb_publishable_YQhUQbXOqkk5CDmhmOB5TQ_hpy-bisu';
if(typeof supabase==='undefined'||!supabase||typeof supabase.createClient!=='function'){
  var fatal=document.createElement('div');
  fatal.setAttribute('role','alert');
  fatal.style.cssText='position:fixed;inset:0;z-index:999999;background:#fff;color:#0f172a;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:Cairo,sans-serif;font-weight:800;line-height:1.9;';
  fatal.textContent='تعذّر تحميل مكتبة الاتصال بالخادم. تحقق من اتصالك بالإنترنت ثم حدّث الصفحة.';
  document.body.appendChild(fatal);
  throw new Error('Supabase library failed to load');
}
const sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);

let currentUser=null;
let authMode='login';
var lastKnownUserId=null; // آخر مستخدم معروف لمسح مسودته عند الخروج/الحذف

function trackEvent(n){
  if(typeof goatcounter!=='undefined'&&goatcounter.count){
    goatcounter.count({path:n,title:n,event:true});
  }
}

var toastTimer=null;
function hideToast(){
  var t=document.getElementById('toast');
  if(toastTimer){clearTimeout(toastTimer);toastTimer=null;}
  if(!t)return;
  t.classList.remove('active');
  t.style.opacity='0';
  t.style.pointerEvents='none';
  t.textContent='';
}
function showToast(m){
  var t=document.getElementById('toast');
  if(!t)return;
  if(toastTimer)clearTimeout(toastTimer);
  t.textContent=m;
  t.classList.add('active');
  t.style.opacity='1';
  t.style.pointerEvents='auto';
  t.onclick=hideToast;
  toastTimer=setTimeout(hideToast,2500);
}

function escapeHtml(s){
  return String(s).replace(/[&<>"']/g,function(m){
    return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m];
  });
}

// روابط الصور القادمة من قاعدة البيانات: https أو data:image فقط،
// حتى لا تُحقن روابط javascript: أو محتوى HTML في المعرض.
function safeImageUrl(url){
  if(typeof url!=='string')return '';
  var value=url.trim();
  if(/^https:\/\//i.test(value))return value;
  if(/^data:image\/(?:png|jpe?g|gif|webp);base64,[a-z0-9+/=\s]+$/i.test(value))return value;
  return '';
}
function safeMediaUrl(url){
  if(typeof url!=='string')return '';
  var value=url.trim();
  if(/^https:\/\//i.test(value))return value;
  if(/^data:(?:audio|video)\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]+$/i.test(value))return value;
  return '';
}
// جلب الوسائط المحفوظة مقصور على مضيف Supabase الخاص بهذا المشروع
// (روابط عامة/موقّعة حالية) أو Data URL محدود الحجم. أي مضيف خارجي
// في مشروع منسوخ/معدّ لا يُجلب ولا يُعرض، حتى لا يتحول فتح المشروع
// إلى طلبات لخادم غريب أو تنزيل ضخم للذاكرة أو تلوث Canvas.
function supabaseStorageHost(){
  try{return new URL(SUPABASE_URL).hostname;}catch(e){return '';}
}
function isSupabaseStorageUrl(url){
  if(typeof url!=='string')return false;
  try{
    var u=new URL(url.trim());
    // مضيف المشروع فقط، بلا منفذ/بيانات اعتماد، ومسار حاوية audio
    // العام/الموقّع فقط — لا أي مسار آخر على المضيف (REST/Auth/...).
    if(u.protocol!=='https:'||u.hostname!==supabaseStorageHost())return false;
    if(u.username||u.password)return false;
    if(u.port&&u.port!=='443')return false;
    if(!/^\/storage\/v1\/object\/(?:public|sign)\/audio\/[^/]/.test(u.pathname))return false;
    var decodedPath;
    try{decodedPath=decodeURIComponent(u.pathname);}catch(e){return false;}
    if(decodedPath.indexOf('\\')>-1||/%2e/i.test(url)||/\/(?:\.|\.\.)(?:\/|$|\?|#)/.test(url))return false;
    return decodedPath.split('/').every(function(seg){return seg!=='.'&&seg!=='..';});
  }catch(e){return false;}
}
// حجم تقريبي لفك ترميز Data URL دون فكّه فعليًا.
function dataUrlApproxBytes(url){
  var comma=String(url||'').indexOf(',');
  if(comma<0)return Infinity;
  return Math.floor((String(url).length-comma-1)*3/4);
}
function mediaKindLimit(kind){
  return (typeof FILE_LIMITS!=='undefined'&&FILE_LIMITS[kind])||50*1024*1024;
}
// هل يجوز جلب/عرض هذا الرابط المحفوظ لهذا النوع؟ يعيد الرابط أو ''.
function fetchableSavedUrl(url,kind){
  if(typeof url!=='string')return '';
  var value=url.trim();
  if(!value)return '';
  if(value.indexOf('data:')===0){
    var okSyntax=(kind==='image'||kind==='watermark')?safeImageUrl(value):safeMediaUrl(value);
    if(!okSyntax)return '';
    if(dataUrlApproxBytes(value)>mediaKindLimit(kind))return '';
    return value;
  }
  if(value.length>8192)return '';
  if(!isSupabaseStorageUrl(value))return '';
  return (kind==='image'||kind==='watermark')?(safeImageUrl(value)||value):(safeMediaUrl(value)||value);
}

// روابط الصوت/الفيديو المحفوظة الحالية على مضيف Supabase هذا تبقى
// تعمل كما هي؛ ما عداها لا يُجلب (انظر fetchableSavedUrl أعلاه).
// مصغّرات المعرض تُقيّد أدناه لأنها تُعرض تلقائيًا للزوار.
// مصغّرات المعرض/المشاريع: لا نقبل روابط خارجية عشوائية حتى لا
// يتتبّع مشروع عام زوار المعرض بصورة من خادم آخر. المصغّرات الحالية
// Data URL، وروابط Supabase مقبولة؛ أي مصدر آخر يُستبدل بفراغ.
var GALLERY_THUMB_MAX_BYTES=3*1024*1024;
function safeGalleryImageUrl(url){
  var value=safeImageUrl(url);
  if(!value)return '';
  if(value.indexOf('data:image/')===0){
    // مصغّرة Data URL محدودة الحجم؛ مصغّرة ضخمة من مشروع معدّ لا
    // تُعرض تلقائيًا على زوار المعرض.
    return dataUrlApproxBytes(value)<=GALLERY_THUMB_MAX_BYTES?value:'';
  }
  if(value.length>8192)return '';
  return isSupabaseStorageUrl(value)?value:'';
}
var MUSIC_VOLUME_WITH_VOICE=0.15;
var MUSIC_VOLUME_ALONE=0.6;
var TRANSITION_MAX_SEC=0.6;
function transitionDurationSec(sceneDuration){
  var d=parseFloat(sceneDuration);
  if(!isFinite(d)||d<=0)return 0;
  return Math.min(TRANSITION_MAX_SEC,Math.max(0.15,d*0.25));
}

// ===== جولة ضبط المونتاج: دوال نقية (قابلة للاختبار دون متصفح) =====
// __PURE_START__
function clampNumber(v,min,max,fallback){
  v=parseFloat(v);
  if(!isFinite(v))return fallback;
  return Math.min(max,Math.max(min,v));
}
function normalizeColorAdjust(input){
  input=input||{};
  return{
    brightness:Math.round(clampNumber(input.brightness,50,150,100)),
    contrast:Math.round(clampNumber(input.contrast,50,150,100)),
    saturation:Math.round(clampNumber(input.saturation,50,150,100))
  };
}
var PRESET_FILTER_CSS={
  grayscale:'grayscale(1) contrast(1.1)',
  warm:'saturate(1.3) hue-rotate(-10deg) brightness(1.05)',
  cold:'saturate(1.1) hue-rotate(20deg) brightness(1.02)',
  vintage:'sepia(0.6) saturate(1.2) contrast(1.1) brightness(0.95)',
  cinematic:'contrast(1.3) saturate(0.9) brightness(0.95)',
  hdr:'contrast(1.4) saturate(1.3) brightness(1.1)',
  pastel:'saturate(0.7) brightness(1.15) contrast(0.9)',
  vibrant:'saturate(1.6) contrast(1.15)',
  film:'sepia(0.3) saturate(1.4) contrast(1.2)',
  dark:'brightness(0.7) contrast(1.3) saturate(0.9)',
  bright:'brightness(1.25) contrast(1.05)'
};
// الفلتر الجاهز + منزلقات الألوان في سلسلة CSS واحدة، حتى تتطابق
// المعاينة والتصدير والمصغّرات. القيم الافتراضية 100 لا تضيف شيئًا.
function getItemFilterCss(item){
  if(!item)return '';
  var parts=[];
  if(item.filter&&item.filter!=='none'&&PRESET_FILTER_CSS[item.filter])parts.push(PRESET_FILTER_CSS[item.filter]);
  var c=normalizeColorAdjust(item.colorAdjust);
  if(c.brightness!==100)parts.push('brightness('+(c.brightness/100)+')');
  if(c.contrast!==100)parts.push('contrast('+(c.contrast/100)+')');
  if(c.saturation!==100)parts.push('saturate('+(c.saturation/100)+')');
  return parts.join(' ');
}
var SCENE_TRANSITIONS=['none','fade','slideRight','slideLeft','slideUp','zoom','rotate','book','fold'];
function normalizeSceneTransition(v){
  return SCENE_TRANSITIONS.indexOf(v)>=0?v:null;
}
// مستويات الصوت: التعليق والفيديو مطلقان 0..1، والموسيقى نسبة من
// مستواها التلقائي الحالي (0.15 مع تعليق، 0.6 وحدها) حتى لا تتغير
// المشاريع القديمة؛ 1 = السلوك الحالي تمامًا، والمدى 0..1.5.
function normalizeAudioVolumes(input){
  input=input||{};
  return{
    music:clampNumber(input.music,0,1.5,1),
    voice:clampNumber(input.voice,0,1,1),
    video:clampNumber(input.video,0,1,1)
  };
}
function effectiveMusicVolume(hasVoice,volumes){
  var v=normalizeAudioVolumes(volumes);
  var base=hasVoice?0.15:0.6;
  return Math.min(1,Math.max(0,base*v.music));
}
// نموذج الخط الزمني: بدايات المشاهد وعرض كل كتلة بنسبة مدتها.
function sceneTimelineModel(durations){
  var total=0,starts=[];
  (durations||[]).forEach(function(d){
    d=isFinite(parseFloat(d))&&parseFloat(d)>0?parseFloat(d):0;
    starts.push(total);total+=d;
  });
  return{
    total:total,starts:starts,
    widths:(durations||[]).map(function(d){
      d=isFinite(parseFloat(d))&&parseFloat(d)>0?parseFloat(d):0;
      return total>0?(d/total*100):0;
    })
  };
}
// اختيار نقطة تقسيم فيديو بزمن المصدر: موضع المعاينة إن كان داخل
// القص بهامش آمن من الطرفين، وإلا منتصف القص. null إن كان القص
// أقصر من أن ينقسم بأمان.
function chooseSplitTime(start,end,previewSourceTime){
  start=parseFloat(start);end=parseFloat(end);
  if(!isFinite(start)||!isFinite(end)||end-start<0.4)return null;
  var p=parseFloat(previewSourceTime);
  if(isFinite(p)&&p>=start+0.2&&p<=end-0.2)return p;
  return start+(end-start)/2;
}
// حساب قصّي التقسيم ومدتيهما. المدة المخصصة الصريحة تنقسم بنفس
// نسبة القص حتى يبقى مجموع مدة المشهدين كما كان.
function computeSplitTrim(start,end,split,playbackRate,customDuration){
  start=parseFloat(start);end=parseFloat(end);split=parseFloat(split);
  if(!isFinite(start)||!isFinite(end)||!isFinite(split))return null;
  if(split<=start||split>=end)return null;
  var rate=parseFloat(playbackRate);
  if(!isFinite(rate)||rate<=0)rate=1;
  var firstLen=split-start,secondLen=end-split,totalLen=end-start;
  var custom=parseFloat(customDuration);
  var hasCustom=isFinite(custom)&&custom>0;
  var firstCustom=hasCustom?Math.max(0.1,custom*firstLen/totalLen):null;
  return{
    firstTrim:{start:start,end:split,duration:firstLen},
    secondTrim:{start:split,end:end,duration:secondLen},
    firstDuration:firstLen/rate,
    secondDuration:secondLen/rate,
    firstCustomDuration:firstCustom,
    secondCustomDuration:hasCustom?Math.max(0.1,custom-firstCustom):null
  };
}
function hashSourceKey(str){
  str=String(str||'');
  var h=5381;
  for(var i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))>>>0;
  return 'src_'+h.toString(36)+'_'+str.length;
}
// هل يمكن دمج عنصرين متجاورين بأمان؟ نفس مصدر الفيديو، قصّان
// متصلان (نهاية الأول = بداية الثاني)، وسرعة تشغيل واحدة.
function canMergeVideoItems(a,b){
  if(!a||!b||a.type!=='video'||b.type!=='video')return{ok:false,reason:'الدمج للفيديو فقط'};
  var sameSource=(a.sourceId&&b.sourceId&&a.sourceId===b.sourceId)||
    (a.blob&&b.blob&&a.blob===b.blob)||
    (a.src&&b.src&&a.src===b.src&&a.src.indexOf('blob:')!==0);
  if(!sameSource)return{ok:false,reason:'العنصر التالي ليس من نفس الفيديو'};
  if(!a.trim||!b.trim)return{ok:false,reason:'الدمج يحتاج قصّين متصلين من تقسيم سابق'};
  if(Math.abs(a.trim.end-b.trim.start)>0.05)return{ok:false,reason:'قصّا العنصرين غير متصلين'};
  var ra=parseFloat(a.playbackRate!==undefined?a.playbackRate:a.speed);
  var rb=parseFloat(b.playbackRate!==undefined?b.playbackRate:b.speed);
  if(!isFinite(ra)||ra<=0)ra=1;
  if(!isFinite(rb)||rb<=0)rb=1;
  if(Math.abs(ra-rb)>0.001)return{ok:false,reason:'سرعتا تشغيل العنصرين مختلفتان'};
  var start=a.trim.start,end=b.trim.end;
  var customA=parseFloat(a.customDuration),customB=parseFloat(b.customDuration);
  var hasCustom=(isFinite(customA)&&customA>0)||(isFinite(customB)&&customB>0);
  var sceneA=(isFinite(customA)&&customA>0)?customA:(a.trim.end-a.trim.start)/ra;
  var sceneB=(isFinite(customB)&&customB>0)?customB:(b.trim.end-b.trim.start)/ra;
  return{
    ok:true,
    trim:{start:start,end:end,duration:end-start},
    duration:(end-start)/ra,
    customDuration:hasCustom?(sceneA+sceneB):null
  };
}
// __PURE_END__
var FILE_LIMITS={image:25*1024*1024,video:200*1024*1024,audio:50*1024*1024,watermark:10*1024*1024};
function formatBytes(n){
  if(n>=1024*1024)return (n/(1024*1024)).toFixed(n>=10*1024*1024?0:1)+' ميغابايت';
  return Math.max(1,Math.round(n/1024))+' كيلوبايت';
}
// أنواع مسموحة لكل مسار رفع: حدّ ونوع منفصلان للصورة والفيديو
// والصوت والشعار، تُفرض في الواجهة وقبل الرفع إلى Storage معًا.
// فرضها خادميًا (file_size_limit/allowed_mime_types وسياسات الحاوية)
// مرحلة Supabase لاحقة؛ التحقق العميل وحده لا يحمي التخزين.
var UPLOAD_TYPES={
  image:{exts:['png','jpg','jpeg','gif','webp'],mimes:['image/png','image/jpeg','image/gif','image/webp']},
  watermark:{exts:['png','jpg','jpeg','webp'],mimes:['image/png','image/jpeg','image/webp']},
  video:{exts:['mp4','webm','mov','m4v'],mimes:['video/mp4','video/webm','video/quicktime','video/x-m4v']},
  audio:{exts:['mp3','wav','ogg','m4a','webm','aac'],mimes:['audio/mpeg','audio/wav','audio/x-wav','audio/ogg','audio/mp4','audio/x-m4a','audio/webm','audio/aac']}
};
function validateUploadFile(file,kind){
  if(!file)return 'ملف غير موجود';
  var spec=UPLOAD_TYPES[kind];
  if(!spec)return 'نوع رفع غير معروف';
  var name=(file.name||'').toLowerCase();
  if(/\.(heic|heif)$/.test(name)||/image\/(heic|heif)/.test(file.type||'')){
    return 'صيغة HEIC/HEIF غير مدعومة في أغلب المتصفحات؛ حوّلها إلى JPG أو PNG أولًا';
  }
  var ext=name.indexOf('.')>-1?name.split('.').pop():'';
  if(ext&&spec.exts.indexOf(ext)<0)return 'امتداد الملف (.'+ext+') غير مسموح لهذا النوع؛ المسموح: '+spec.exts.join('، ');
  var mime=(file.type||'').split(';')[0].trim().toLowerCase();
  if(mime&&spec.mimes.indexOf(mime)<0)return 'نوع الملف ('+mime+') غير مسموح لهذا المسار';
  if(!mime&&!ext)return 'تعذّر التحقق من نوع الملف';
  var limit=FILE_LIMITS[kind];
  if(limit&&file.size>limit)return 'حجم الملف '+formatBytes(file.size)+' أكبر من حد هذا النوع '+formatBytes(limit);
  return '';
}
// فحص توقيع أساسي (magic bytes) حتى لا نعتمد على MIME المتصفح وحده.
// يعيد '' عند التطابق أو تعذّر القراءة، ورسالة عند تعارض واضح.
async function validateUploadSignature(file,kind){
  try{
    if(!file||!file.slice)return '';
    var buf=new Uint8Array(await file.slice(0,16).arrayBuffer());
    if(buf.length<4)return 'الملف فارغ أو تالف';
    function ascii(a,b){var t='';for(var i=a;i<b&&i<buf.length;i++)t+=String.fromCharCode(buf[i]);return t;}
    var isPng=buf[0]===0x89&&ascii(1,4)==='PNG';
    var isJpeg=buf[0]===0xFF&&buf[1]===0xD8;
    var isGif=ascii(0,3)==='GIF';
    var isWebp=ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP';
    var isWav=ascii(0,4)==='RIFF'&&ascii(8,12)==='WAVE';
    var isMp4=ascii(4,8)==='ftyp';
    var isWebm=buf[0]===0x1A&&buf[1]===0x45&&buf[2]===0xDF&&buf[3]===0xA3;
    var isMp3=ascii(0,3)==='ID3'||(buf[0]===0xFF&&(buf[1]&0xE0)===0xE0);
    var isOgg=ascii(0,4)==='OggS';
    if(kind==='image'||kind==='watermark'){
      if(isPng||isJpeg||isGif||isWebp)return '';
      return 'محتوى الملف لا يطابق صورة مدعومة (PNG/JPG/GIF/WebP)';
    }
    if(kind==='video'){
      if(isMp4||isWebm)return '';
      return 'محتوى الملف لا يطابق فيديو مدعومًا (MP4/WebM/MOV)';
    }
    if(kind==='audio'){
      if(isMp3||isWav||isOgg||isMp4||isWebm)return '';
      return 'محتوى الملف لا يطابق صوتًا مدعومًا (MP3/WAV/OGG/M4A/WebM)';
    }
    return '';
  }catch(e){return '';}
}

// ===== حوارات داخلية عربية بدل prompt/confirm/alert =====
var _appDialogState=null;
function showAppDialog(opts){
  opts=opts||{};
  return new Promise(function(resolve){
    if(_appDialogState){_appDialogState.finish(null);}
    var prevFocus=document.activeElement;
    var overlay=document.createElement('div');
    overlay.className='app-dialog-overlay';
    overlay.setAttribute('role','dialog');
    overlay.setAttribute('aria-modal','true');
    overlay.setAttribute('aria-label',opts.title||'حوار');
    var card=document.createElement('div');card.className='app-dialog-card';
    var title=document.createElement('div');title.className='app-dialog-title';title.textContent=opts.title||'';
    card.appendChild(title);
    if(opts.message){
      var msg=document.createElement('div');msg.className='app-dialog-message';msg.textContent=opts.message;
      card.appendChild(msg);
    }
    var inputs={};
    (opts.fields||[]).forEach(function(f){
      var wrap=document.createElement('div');wrap.className='app-dialog-field';
      var lab=document.createElement('label');lab.textContent=f.label||'';
      var input;
      if(f.type==='select'){
        input=document.createElement('select');
        (f.options||[]).forEach(function(o){
          var opt=document.createElement('option');
          opt.value=typeof o==='string'?o:o.value;
          opt.textContent=typeof o==='string'?o:o.label;
          input.appendChild(opt);
        });
        input.value=f.value||'';
      } else if(f.type==='radio'){
        input=document.createElement('div');input.className='app-dialog-radios';
        (f.options||[]).forEach(function(o,i){
          var row=document.createElement('label');row.className='app-dialog-radio';
          var r=document.createElement('input');
          r.type='radio';r.name='appDialog-'+f.name;r.value=typeof o==='string'?o:o.value;
          if((f.value!==undefined&&r.value===f.value)||(f.value===undefined&&i===0))r.checked=true;
          var span=document.createElement('span');span.textContent=typeof o==='string'?o:o.label;
          row.appendChild(r);row.appendChild(span);input.appendChild(row);
        });
      } else if(f.type==='textarea'){
        input=document.createElement('textarea');input.rows=f.rows||3;input.value=f.value||'';
      } else {
        input=document.createElement('input');input.type=f.type||'text';input.value=f.value||'';
        if(f.placeholder)input.placeholder=f.placeholder;
        if(f.autocomplete)input.autocomplete=f.autocomplete;
      }
      var fid='appDialogField-'+f.name;
      if(input.tagName!=='DIV'){input.id=fid;lab.htmlFor=fid;}
      inputs[f.name]={field:f,el:input};
      wrap.appendChild(lab);wrap.appendChild(input);card.appendChild(wrap);
    });
    var actions=document.createElement('div');actions.className='app-dialog-actions';
    var cancelBtn=document.createElement('button');
    cancelBtn.type='button';cancelBtn.className='app-dialog-btn cancel';
    cancelBtn.textContent=opts.cancelText||'إلغاء';
    var okBtn=document.createElement('button');
    okBtn.type='button';okBtn.className='app-dialog-btn ok'+(opts.danger?' danger':'');
    okBtn.textContent=opts.confirmText||'تأكيد';
    actions.appendChild(cancelBtn);actions.appendChild(okBtn);card.appendChild(actions);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    function collect(){
      var values={};
      Object.keys(inputs).forEach(function(name){
        var rec=inputs[name];
        if(rec.field.type==='radio'){
          var checked=rec.el.querySelector('input[type=radio]:checked');
          values[name]=checked?checked.value:'';
        } else values[name]=rec.el.value;
      });
      return values;
    }
    function finish(result){
      document.removeEventListener('keydown',onKey,true);
      if(overlay.parentNode)overlay.parentNode.removeChild(overlay);
      _appDialogState=null;
      if(prevFocus&&prevFocus.focus){try{prevFocus.focus();}catch(e){}}
      resolve(result);
    }
    function onKey(e){
      if(e.key==='Escape'){e.preventDefault();finish(null);return;}
      if(e.key==='Enter'&&opts.fields&&opts.fields.length===1&&inputs[opts.fields[0].name].el.tagName==='INPUT'){
        e.preventDefault();finish(collect());return;
      }
      if(e.key!=='Tab')return;
      var focusables=Array.prototype.slice.call(card.querySelectorAll('button,input,select,textarea,[tabindex]'))
        .filter(function(el){return !el.disabled&&el.offsetParent!==null;});
      if(!focusables.length)return;
      var first=focusables[0],last=focusables[focusables.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    }
    _appDialogState={finish:finish};
    document.addEventListener('keydown',onKey,true);
    overlay.addEventListener('mousedown',function(e){if(e.target===overlay)finish(null);});
    cancelBtn.onclick=function(){finish(null);};
    okBtn.onclick=function(){finish(opts.fields&&opts.fields.length?collect():true);};
    var firstInput=card.querySelector('input:not([type=radio]),select,textarea')||card.querySelector('input[type=radio]:checked')||okBtn;
    setTimeout(function(){try{firstInput.focus();if(firstInput.select)firstInput.select();}catch(e){}},30);
  });
}
function appConfirm(message,title,confirmText,danger){
  return showAppDialog({title:title||'تأكيد',message:message,confirmText:confirmText||'تأكيد',danger:!!danger})
    .then(function(v){return v===true;});
}
window.showAppDialog=showAppDialog;
window.appConfirm=appConfirm;
function setButtonLabel(btn,label){
  if(!btn)return;
  var span=btn.querySelector('span');
  if(!span){span=document.createElement('span');btn.appendChild(span);}
  span.textContent=label;
}

// ===== حالة التغييرات غير المحفوظة =====
var projectDirty=false;
var suppressDirtyTracking=false;
var _dirtyGeneration=0; // يزيد مع كل تعديل؛ يكشف تعديلًا أثناء التزام الحفظ
function updateDraftStatus(text){
  var el=document.getElementById('draftStatus');
  if(el)el.textContent=text||'';
}
function markProjectDirty(){
  if(suppressDirtyTracking||isRestoring)return;
  projectDirty=true;
  _dirtyGeneration++;
  // أي تعديل يبطل ملف التصدير السابق حتى لا يُشارك ناتج قديم.
  if(typeof lastExportedFile!=='undefined'&&lastExportedFile){
    lastExportedFile=null;
    var shareRow=document.getElementById('shareRow');
    if(shareRow)shareRow.classList.add('section-hidden');
  }
  updateDraftStatus('تغييرات غير محفوظة');
  if(typeof scheduleDraftSave==='function')scheduleDraftSave();
}
function markProjectClean(statusText){
  projectDirty=false;
  updateDraftStatus(statusText||'');
}
window.markProjectDirty=markProjectDirty;
async function confirmDiscardDirty(actionLabel){
  if(!projectDirty)return true;
  return appConfirm('عندك تغييرات غير محفوظة في المشروع الحالي. '+actionLabel+' قد يستبدلها، لكن مسودة محلية محفوظة على هذا الجهاز إن أمكن. هل تريد المتابعة؟','تغييرات غير محفوظة','متابعة',true);
}

// سرعة الحركة وسرعة تشغيل الفيديو شيئان مختلفان.
// المشاريع القديمة فيها speed واحد؛ نستخدمه للاثنين عند غياب الحقلين
// الجديدين حتى يبقى سلوكها كما كان، ومن أول حفظ جديد ينفصلان.
function getAnimationSpeed(item){
  if(!item)return 1;
  var v=item.animationSpeed!==undefined?item.animationSpeed:item.speed;
  v=parseFloat(v);
  return isFinite(v)&&v>0?v:1;
}
function getPlaybackRate(item){
  if(!item)return 1;
  var v=item.playbackRate!==undefined?item.playbackRate:item.speed;
  v=parseFloat(v);
  return isFinite(v)&&v>0?v:1;
}
function normalizeItemSpeeds(item,saved){
  saved=saved||{};
  item.animationSpeed=getAnimationSpeed(saved.animationSpeed!==undefined||saved.speed!==undefined?saved:item);
  item.playbackRate=getPlaybackRate(saved.playbackRate!==undefined||saved.speed!==undefined?saved:item);
  item.speed=item.type==='video'?item.playbackRate:item.animationSpeed;
  return item;
}

var MAX_MEDIA_ITEMS=30;
function finitePositive(v,fallback){
  v=parseFloat(v);
  return isFinite(v)&&v>0?v:fallback;
}
// مدة العنصر داخل المشهد فعليًا: القص مقسومًا على سرعة التشغيل،
// والمشاريع القديمة التي مدتها تساوي المدة الأصلية مع سرعة مختلفة.
function getItemSceneDuration(item){
  if(!item)return 3;
  // مدة مخصصة صريحة من المستخدم تتقدم على القص والسرعة، ولا
  // يطمسها تغيير السرعة أو القص لاحقًا بصمت.
  var custom=parseFloat(item.customDuration);
  if(isFinite(custom)&&custom>0)return Math.max(0.1,custom);
  if(item.type==='video'&&item.trim&&isFinite(item.trim.end)&&isFinite(item.trim.start)&&item.trim.end>item.trim.start){
    return Math.max(0.1,(item.trim.end-item.trim.start)/getPlaybackRate(item));
  }
  var d=finitePositive(item.duration,3);
  if(item.type==='video'&&getPlaybackRate(item)!==1&&item.originalDuration&&Math.abs(d-item.originalDuration)<0.01){
    return Math.max(0.1,d/getPlaybackRate(item));
  }
  return Math.max(0.1,d);
}
function resolveRecordedDuration(videoDuration,measuredSec,capSec){
  var cap=finitePositive(capSec,60);
  var measured=finitePositive(measuredSec,0);
  var d=parseFloat(videoDuration);
  if(isFinite(d)&&d>0){
    // تسجيل كاميرا: الزمن المقاس أصدق من بيانات ملف قد تكون ممتدة.
    if(measured>0)return Math.min(cap,Math.max(0.1,Math.min(d,measured+0.5)));
    return Math.min(cap,d);
  }
  if(measured>0)return Math.min(cap,measured);
  return Math.min(cap,5);
}
function scaledDimensions(w,h,maxSide){
  w=Math.max(1,Math.round(w||1));h=Math.max(1,Math.round(h||1));
  var scale=Math.min(1,maxSide/Math.max(w,h));
  return{width:Math.max(1,Math.round(w*scale)),height:Math.max(1,Math.round(h*scale)),scaled:scale<1};
}
function canAddMedia(count){
  return (count===undefined?images.length:count)<MAX_MEDIA_ITEMS;
}

function debounce(fn,delay){
  var t;
  return function(){
    clearTimeout(t);
    var args=arguments,ctx=this;
    t=setTimeout(function(){fn.apply(ctx,args);},delay);
  };
}

// ===== رمز عملية للإلغاء الفعلي (حفظ/تحميل/نسخ/استيراد) =====
// كل عملية لها رمزها؛ الإلغاء يعلّم الرمز الحالي ويوقف طلبات الجلب
// الجارية، ونقاط الفحص throwIfCancelled تُفحص قبل كل مرحلة وقبل
// الالتزام النهائي. بدء عملية جديدة يُبطل أي إكمال متأخر لسابقتها،
// وتحديث نص التقدم لا يصفّر الإلغاء أبدًا.
var _loadingCancelled=false;
var _activeOperation=null;
var _operationSeq=0;
function beginOperation(kind){
  var op={id:++_operationSeq,kind:kind||'loading',cancelled:false,finished:false,committing:false,
    userId:(typeof currentUser!=='undefined'&&currentUser)?currentUser.id:null,
    abortControllers:[]};
  _activeOperation=op;
  _loadingCancelled=false;
  return op;
}
function isSaveCommitting(){
  return !!(_activeOperation&&!_activeOperation.finished&&_activeOperation.committing);
}
function blockWhileCommitting(actionLabel){
  if(!isSaveCommitting())return false;
  showToast('الحفظ في مرحلة الالتزام بالخادم الآن؛ انتظر انتهاءه قبل '+actionLabel);
  return true;
}
function currentOperation(){return _activeOperation;}
function isOperationCancelled(op){
  if(!op)return _loadingCancelled;
  if(op.cancelled)return true;
  // عملية تجاوزتها عملية أحدث قبل أن تنتهي: إكمالها المتأخر مرفوض.
  if(!op.finished&&_activeOperation&&_activeOperation!==op)return true;
  // تبدّل المستخدم أثناء العملية يوقفها قبل أي التزام.
  if(op.userId&&typeof currentUser!=='undefined'&&(!currentUser||currentUser.id!==op.userId))return true;
  return false;
}
function cancelError(){
  var e=new Error('تم الإلغاء');
  e.code='OPERATION_CANCELLED';e.noRetry=true;
  return e;
}
function isCancelError(e){
  return !!e&&(e.code==='OPERATION_CANCELLED'||e.message==='تم الإلغاء');
}
function throwIfCancelled(op){
  if(isOperationCancelled(op))throw cancelError();
}
function showLoading(m,op){
  if(op&&typeof op==='object'){
    // تحديث تقدم عملية متجاوزة/منتهية/ملغاة لا يعيد تفعيلها ولا
    // يقلب رمز الإلغاء ولا يخفي/يظهر مؤشر العملية الأحدث.
    if(op.finished||op.cancelled||(_activeOperation&&_activeOperation!==op))return op;
    _activeOperation=op;
  }else if(!_activeOperation||_activeOperation.finished){
    // بلا رمز: لا نبدأ عملية جديدة فوق عملية ملغاة ما تزال تنتهي،
    // حتى لا ينقلب _loadingCancelled ويُبطل إلغاءً قائمًا.
    beginOperation('loading');
  }else if(_activeOperation.cancelled){
    return _activeOperation;
  }
  document.getElementById('loadingText').textContent=m||'جاري التحميل...';
  if(!_activeOperation||!_activeOperation.cancelled||_activeOperation.committing){
    document.getElementById('loadingOverlay').classList.add('active');
  }
  return _activeOperation;
}
function hideLoading(op) {
  // إنهاء عملية قديمة لا يخفي مؤشر عملية أحدث ما تزال جارية.
  if(op&&_activeOperation&&_activeOperation!==op)return;
  document.getElementById('loadingOverlay').classList.remove('active');
  if(_activeOperation&&(!op||_activeOperation===op)){
    _activeOperation.finished=true;
    _activeOperation=null;
    _loadingCancelled=false;
  }
}
window._cancelLoading=function(){
  var op=_activeOperation;
  if(!op||op.finished){showToast('لا توجد عملية جارية لإلغائها');return;}
  if(op.committing){
    // الالتزام وصل الخادم أو في طريقه: لا يمكن سحبه، ولا نخفي
    // المؤشر حتى لا يُبدَّل العمل/المستخدم أثناء انتظاره. نعلّم
    // الإلغاء فقط لنبلّغ بصدق بعد معرفة نتيجة الالتزام.
    if(!op.cancelled){op.cancelled=true;_loadingCancelled=true;}
    showToast('الحفظ في مرحلة الالتزام بالخادم ولا يمكن إلغاؤه الآن؛ انتظر النتيجة وسنخبرك إن حُفظ فعلًا');
    return;
  }
  if(op.cancelled){showToast('الإلغاء مطلوب أصلًا؛ ننتظر توقف العملية بأمان');return;}
  op.cancelled=true;
  _loadingCancelled=true;
  (op.abortControllers||[]).slice().forEach(function(c){try{c.abort();}catch(e){}});
  document.getElementById('loadingOverlay').classList.remove('active');
  // رسالة صادقة: الإلغاء طُلب، والتوقف الفعلي عند أقرب نقطة فحص
  // آمنة؛ إن كان الالتزام قد وصل الخادم فعلًا سنقول ذلك صراحة.
  showToast('جارٍ إلغاء العملية عند أقرب نقطة آمنة…');
};
function isCancelled(op){return isOperationCancelled(op||null);}

const authOverlay=document.getElementById('authOverlay');
const authForm=document.getElementById('authForm');
const authEmail=document.getElementById('authEmail');
const authPassword=document.getElementById('authPassword');
const authSubmitBtn=document.getElementById('authSubmitBtn');
const authError=document.getElementById('authError');
const authSuccess=document.getElementById('authSuccess');
const authSwitchEl=document.getElementById('authSwitch');
const authSubtitle=document.getElementById('authSubtitle');
const confirmPasswordField=document.getElementById('confirmPasswordField');
const authPassword2=document.getElementById('authPassword2');

function showAuthError(m){
  authError.textContent=m;
  authError.classList.add('show');
  authSuccess.classList.remove('show');
}
function showAuthSuccess(m){
  authSuccess.textContent=m;
  authSuccess.classList.add('show');
  authError.classList.remove('show');
}
function clearAuthMessages(){
  authError.classList.remove('show');
  authSuccess.classList.remove('show');
}

window.loginWithGitHub=async function(){
  const u=window.location.origin+window.location.pathname;
  const{data,error}=await sb.auth.signInWithOAuth({provider:'github',options:{redirectTo:u}});
  if(error)showToast('خطأ: '+error.message);
};
window.loginWithGoogle=async function(){
  const u=window.location.origin+window.location.pathname;
  const{data,error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:u,scopes:'email profile openid'}});
  if(error)showToast('خطأ: '+error.message);
};

function setAuthMode(mode){
  authMode=mode;
  clearAuthMessages();
  if(mode==='signup'){
    authSubtitle.textContent='أنشئ حسابك الجديد';
    authSubmitBtn.textContent='إنشاء حساب';
    authSwitchEl.innerHTML='عندك حساب؟ <button type="button" id="authToggleMode">سجّل دخول</button>';
    confirmPasswordField.style.display='block';
    authPassword2.required=true;
  } else {
    authSubtitle.textContent='سجّل دخولك للبدء';
    authSubmitBtn.textContent='دخول';
    authSwitchEl.innerHTML='ما عندك حساب؟ <button type="button" id="authToggleMode">أنشئ حساب</button>';
    confirmPasswordField.style.display='none';
    authPassword2.required=false;
    authPassword2.value='';
  }
  document.getElementById('authToggleMode').addEventListener('click',function(){
    setAuthMode(authMode==='login'?'signup':'login');
  });
}
setAuthMode('login');

authForm.addEventListener('submit',async function(e){
  e.preventDefault();
  clearAuthMessages();
  const email=authEmail.value.trim();
  const password=authPassword.value;
  if(!email||!password){showAuthError('عبّئ كل الحقول');return;}
  if(password.length<6){showAuthError('كلمة المرور 6 أحرف على الأقل');return;}
  authSubmitBtn.disabled=true;
  const orig=authSubmitBtn.textContent;
  authSubmitBtn.textContent='جاري...';
  try{
    if(authMode==='signup'){
      const p2=authPassword2.value;
      if(password!==p2){showAuthError('كلمتا المرور غير متطابقتين');authSubmitBtn.disabled=false;authSubmitBtn.textContent=orig;return;}
      const{data,error}=await sb.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin+window.location.pathname}});
      if(error)throw error;
      if(data.user&&!data.session){showAuthSuccess('✅ تم إنشاء الحساب! افتح بريدك واضغط رابط التأكيد.');}
      else if(data.session){onLoginSuccess(data.user);}
    } else {
      const{data,error}=await sb.auth.signInWithPassword({email,password});
      if(error)throw error;
      onLoginSuccess(data.user);
    }
  } catch(err){
    const msg=(err&&err.message)?err.message:'حدث خطأ';
    if(msg.includes('Invalid login'))showAuthError('البريد أو كلمة المرور غير صحيحة');
    else if(msg.includes('already registered'))showAuthError('هذا البريد مسجّل مسبقاً');
    else if(msg.includes('Email not confirmed'))showAuthError('لازم تأكيد البريد أولاً');
    else showAuthError(msg);
  } finally {
    authSubmitBtn.disabled=false;
    authSubmitBtn.textContent=orig;
  }
});

document.getElementById('logoutBtn').addEventListener('click',async function(){
  if(projectDirty&&!(await confirmDiscardDirty('تسجيل الخروج')))return;
  if(!(await appConfirm('تسجيل الخروج؟ ستُمسح مسودتك المحلية على هذا الجهاز.','الحساب','خروج')))return;
  var uid=currentUser?currentUser.id:lastKnownUserId;
  // مسح مسودة هذا المستخدم قبل الخروج وإعادة التحميل، حتى لا
  // يراها مستخدم تالٍ على جهاز مشترك.
  var cleared=true;
  if(uid&&typeof clearLocalDraftForUser==='function')cleared=await clearLocalDraftForUser(uid);
  if(!cleared){
    await showAppDialog({title:'تنبيه مسودة محلية',message:'تعذّر مسح المسودة المحلية من هذا الجهاز، لكنها مرتبطة بحسابك ولن تُعرض أو تُستعاد لأي مستخدم آخر. امسح بيانات الموقع من المتصفح إن كان الجهاز مشتركًا.',confirmText:'حسنًا',cancelText:'إغلاق'});
  }
  await sb.auth.signOut();
  currentUser=null;lastKnownUserId=null;
  location.reload();
});

function onLoginSuccess(user){
  // تبديل حساب دون حدث خروج واضح: مسودة السابق تُمسح ولا تُعرض.
  if(user&&lastKnownUserId&&lastKnownUserId!==user.id&&typeof clearLocalDraftForUser==='function'){
    clearLocalDraftForUser(lastKnownUserId);
  }
  currentUser=user;
  if(user)lastKnownUserId=user.id;
  authOverlay.classList.add('hidden');
  document.getElementById('appRoot').classList.add('ready');
  const chip=document.getElementById('userChip');
  if(chip&&user)chip.textContent=user.email||(user.user_metadata&&user.user_metadata.user_name)||'مستخدم';
  setTimeout(function(){suppressDirtyTracking=true;pushHistory();suppressDirtyTracking=false;maybeOfferDraftRestore();},600);
}

(async function initAuth(){
  try{
    if(window.location.hash&&window.location.hash.includes('access_token')){
      await new Promise(function(r){setTimeout(r,600);});
    }
    const{data:{session}}=await sb.auth.getSession();
    if(session&&session.user){
      onLoginSuccess(session.user);
      if(window.location.hash){
        setTimeout(function(){history.replaceState(null,'',window.location.pathname);},500);
      }
    } else {
      authOverlay.classList.remove('hidden');
    }
  } catch(e){
    console.error('Auth init error:',e);
    authOverlay.classList.remove('hidden');
  }
})();

sb.auth.onAuthStateChange(function(event,session){
  if(event==='SIGNED_OUT'||event==='USER_DELETED'){
    // خروج أو حذف حساب (من هذه الصفحة أو صفحة الحذف/تبويب آخر):
    // مسودة صاحب الحساب تُمسح من هذا الجهاز فورًا.
    var uid=(currentUser&&currentUser.id)||lastKnownUserId;
    currentUser=null;lastKnownUserId=null;
    if(uid&&typeof clearLocalDraftForUser==='function')clearLocalDraftForUser(uid);
    if(typeof draftOfferedForUserId!=='undefined')draftOfferedForUserId=null;
    authOverlay.classList.remove('hidden');
    document.getElementById('appRoot').classList.remove('ready');
  }
  if(event==='SIGNED_IN'&&session&&session.user){onLoginSuccess(session.user);}
  if(event==='PASSWORD_RECOVERY'){document.getElementById('resetOverlay').classList.add('active');}
});

document.getElementById('forgotBtn').addEventListener('click',async function(){
  // نستخدم بريد حقل الدخول نفسه؛ وإن كان فارغًا نطلب إدخاله هناك.
  const emailInput=document.getElementById('authEmail');
  const email=(emailInput.value||'').trim();
  if(!email){showAuthError('اكتب بريدك في حقل البريد أولًا ثم اضغط نسيت كلمة المرور');emailInput.focus();return;}
  if(!email.includes('@')){showToast('إيميل غير صحيح');return;}
  try{
    const{error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+window.location.pathname});
    if(error)throw error;
    showToast('✅ تم إرسال الرابط');
  } catch(err){
    showToast('فشل: '+(err.message||''));
  }
});

document.getElementById('resetForm').addEventListener('submit',async function(e){
  e.preventDefault();
  const p1=document.getElementById('resetPassword').value;
  const p2=document.getElementById('resetPassword2').value;
  const errEl=document.getElementById('resetError');
  errEl.classList.remove('show');
  if(p1.length<6){errEl.textContent='كلمة المرور 6 أحرف على الأقل';errEl.classList.add('show');return;}
  if(p1!==p2){errEl.textContent='كلمتا المرور غير متطابقتين';errEl.classList.add('show');return;}
  const btn=document.getElementById('resetBtn');
  btn.disabled=true;
  try{
    const{error}=await sb.auth.updateUser({password:p1});
    if(error)throw error;
    showToast('✅ تم التحديث');
    document.getElementById('resetOverlay').classList.remove('active');
    setTimeout(function(){window.location.hash='';window.location.reload();},1200);
  } catch(err){
    errEl.textContent=err.message||'فشل';
    errEl.classList.add('show');
  } finally {btn.disabled=false;}
});

var images=[];
var audioUpload=null,musicFile=null;
var currentSize='1080x1080',currentTransition='fade',currentLayout='single';
var selectedImageIndex=-1;
var isExporting=false,isPreviewing=false,previewAnimationId=null;
var mediaRecorder=null,audioChunks=[],recordedAudioBlob=null;
var recordingStartTime=0,recordingTimerInterval=null,recordingStream=null;
var selectedAudio=null;
var cropCanvas=null,cropRect=null,cropOriginalImage=null,cropScale=1;
var currentProjectId=null;
var textElements=[],stickers=[],watermark=null;
var currentTextPosition='mc',currentStickerPosition='mc';
var backgroundMode='color',backgroundCustomColor='#0f172a';
var audioVolumes=normalizeAudioVolumes(null);
var exportQuality='medium';
var BITRATE_MAP={'low':3000000,'medium':8000000,'high':15000000,'ultra':25000000};
var QUALITY_LABELS={'low':'منخفضة','medium':'متوسطة','high':'عالية','ultra':'فائقة'};

var historyArr=[];
var historyIndex=-1;
var MAX_HISTORY=30;
var isRestoring=false;
// مخزن وسائط بالذاكرة: يحتفظ بمرجع العنصر نفسه بـ _id حتى يستطيع
// التراجع استرجاع عنصر محذوف، لأن لقطة التاريخ لا تحمل src الطويل
// (Data URL / blob:) أصلًا. يُنظَّف في pushHistory ليبقى ما تشير
// إليه لقطات التاريخ الحالية فقط.
var mediaStore={};
var historyAudioByState={};
var lastLoadedAudioUrls={};
var lastLoadedVideoUrls={};
var lastLoadedStoragePaths={};

function rememberMedia(item){
  if(item&&item._id)mediaStore[item._id]=item;
}
function pruneMediaStore(){
  var keep={};
  images.forEach(function(i){if(i&&i._id)keep[i._id]=true;});
  historyArr.forEach(function(state){
    try{
      JSON.parse(state).images.forEach(function(i){if(i&&i._id)keep[i._id]=true;});
    }catch(e){}
  });
  Object.keys(mediaStore).forEach(function(id){
    if(!keep[id])delete mediaStore[id];
  });
  Object.keys(historyAudioByState).forEach(function(state){
    if(historyArr.indexOf(state)<0)delete historyAudioByState[state];
  });
}

// ✅ _id خفيفة بدل Base64 — تحسين الذاكرة والأداء
function _genId(prefix){
  return prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2,8);
}

function captureState(){
  return JSON.stringify({
    images:images.map(function(i){
      return{
        _id:i._id,
        src:(i.src && i.src.length < 500) ? i.src : null,
        type:i.type||'image',animation:i.animation,duration:i.duration,
        rotation:i.rotation,flipH:i.flipH,flipV:i.flipV,
        animationSpeed:getAnimationSpeed(i),playbackRate:getPlaybackRate(i),speed:i.speed,customDuration:i.customDuration||null,
        crop:i.crop,trim:i.trim,filter:i.filter,
        colorAdjust:normalizeColorAdjust(i.colorAdjust),
        sceneTransition:normalizeSceneTransition(i.sceneTransition),
        sourceId:i.sourceId||null,storagePath:i.storagePath||null
      };
    }),
    currentSize:currentSize,currentTransition:currentTransition,currentLayout:currentLayout,
    textElements:JSON.parse(JSON.stringify(textElements)),
    stickers:JSON.parse(JSON.stringify(stickers)),
    watermark:watermark?{enabled:watermark.enabled,type:watermark.type,text:watermark.text,color:watermark.color,size:watermark.size,position:watermark.position,opacity:watermark.opacity}:null,
    selectedAudio:selectedAudio,backgroundMode:backgroundMode,backgroundCustomColor:backgroundCustomColor,exportQuality:exportQuality,
    audioVolumes:normalizeAudioVolumes(audioVolumes)
  });
}

function pushHistory(){
  if(isRestoring)return;
  images.forEach(rememberMedia);
  var state=captureState();
  if(historyIndex>=0&&historyArr[historyIndex]===state){pruneMediaStore();return;}
  historyArr.splice(historyIndex+1);
  historyArr.push(state);
  historyAudioByState[state]={
    recordedAudioBlob:recordedAudioBlob,audioUpload:audioUpload,musicFile:musicFile,
    selectedAudio:selectedAudio,
    lastLoadedAudioUrls:Object.assign({},lastLoadedAudioUrls),
    lastLoadedVideoUrls:Object.assign({},lastLoadedVideoUrls),
    lastLoadedStoragePaths:JSON.parse(JSON.stringify(lastLoadedStoragePaths||{}))
  };
  if(historyArr.length>MAX_HISTORY)historyArr.shift();
  historyIndex=historyArr.length-1;
  pruneMediaStore();
  updateHistoryBtns();
  markProjectDirty();
  document.dispatchEvent(new CustomEvent('resha:historyChanged'));
}

function updateHistoryBtns(){
  var u=document.getElementById('undoBtn'),r=document.getElementById('redoBtn');
  if(u)u.disabled=historyIndex<=0;
  if(r)r.disabled=historyIndex>=historyArr.length-1;
}

async function undo(){
  if(blockWhileCommitting('التراجع'))return;
  if(historyIndex<=0){showToast('لا يوجد تراجع');return;}
  historyIndex--;
  await restoreState(historyArr[historyIndex]);
  updateHistoryBtns();
  showToast('↩️ تم التراجع');
}

async function redo(){
  if(blockWhileCommitting('الإعادة'))return;
  if(historyIndex>=historyArr.length-1){showToast('لا يوجد إعادة');return;}
  historyIndex++;
  await restoreState(historyArr[historyIndex]);
  updateHistoryBtns();
  showToast('↪️ تم الإعادة');
}

function syncAudioUI(){
  var recPlayer=document.getElementById('recordPlayer');
  var recActions=document.getElementById('recordActions');
  var recAudio=document.getElementById('recordAudio');
  if(recordedAudioBlob){
    if(recAudio)recAudio.src=URL.createObjectURL(recordedAudioBlob);
    if(recPlayer)recPlayer.classList.add('active');
    if(recActions)recActions.classList.remove('section-hidden');
    var rs=document.getElementById('recorderStatus');if(rs)rs.textContent='التسجيل جاهز';
  } else {
    if(recPlayer)recPlayer.classList.remove('active');
    if(recActions)recActions.classList.add('section-hidden');
  }
  var upInfo=document.getElementById('audioUploadInfo');
  if(upInfo)upInfo.classList.toggle('section-hidden',!(audioUpload||lastLoadedAudioUrls.upload));
  var musInfo=document.getElementById('musicInfo');
  if(musInfo)musInfo.classList.toggle('section-hidden',!(musicFile||lastLoadedAudioUrls.music));
}
function regenerateCroppedImage(item,crop){
  return new Promise(function(resolve){
    if(!item||item.type==='video'||!item.originalImg||!crop){resolve(null);return;}
    try{
      var orig=item.originalImg;
      var cx=Math.max(0,Math.min(crop.x||0,(orig.width||1)-1));
      var cy=Math.max(0,Math.min(crop.y||0,(orig.height||1)-1));
      var cw=Math.max(1,Math.min(crop.w||1,(orig.width||1)-cx));
      var ch=Math.max(1,Math.min(crop.h||1,(orig.height||1)-cy));
      var tc=document.createElement('canvas');tc.width=cw;tc.height=ch;
      tc.getContext('2d').drawImage(orig,cx,cy,cw,ch,0,0,cw,ch);
      var ni=new Image();
      ni.onload=function(){resolve(ni);};
      ni.onerror=function(){resolve(null);};
      ni.src=tc.toDataURL('image/jpeg',0.95);
    }catch(e){resolve(null);}
  });
}
// ✅ restoreState تعتمد على _id — أسرع 10-20x
async function restoreState(json){
  isRestoring=true;
  try{
    var d=JSON.parse(json);
    var oldImages=images;
    var newImages=[];
    
    for(var i=0;i<d.images.length;i++){
      var saved=d.images[i];
      // ابحث في العناصر الحالية ثم في مخزن الوسائط، حتى يرجع
      // العنصر المحذوف عند التراجع بدل أن يختفي نهائيًا.
      var existing=oldImages.find(function(o){return o._id===saved._id;})||mediaStore[saved._id];
      
      if(existing){
        // إعادة استخدام الكائن — فقط حدّث الخصائص المتغيرة
        existing.animation=saved.animation;
        existing.duration=saved.duration;
        existing.rotation=saved.rotation;
        existing.flipH=saved.flipH;
        existing.flipV=saved.flipV;
        normalizeItemSpeeds(existing,saved);
        existing.crop=saved.crop;
        existing.trim=saved.trim;
        existing.filter=saved.filter;
        existing.colorAdjust=normalizeColorAdjust(saved.colorAdjust);
        existing.sceneTransition=normalizeSceneTransition(saved.sceneTransition);
        if(saved.sourceId)existing.sourceId=saved.sourceId;
        existing.customDuration=saved.customDuration||null;
        if(existing.type!=='video'&&existing.originalImg){
          if(!saved.crop){
            existing.img=existing.originalImg;
            existing.media=existing.originalImg;
            delete existing._croppedImg;
          } else {
            // أعد توليد القص من الأصل والمستطيل المسترجَع نفسه؛
            // نسخة مقصوصة واحدة قديمة تعرض قصًا آخر عند التراجع.
            var regen=await regenerateCroppedImage(existing,saved.crop);
            if(regen){existing.img=regen;existing.media=regen;existing._croppedImg=regen;}
          }
        }
        rememberMedia(existing);
        newImages.push(existing);
      } else if(saved.src){
        // حالة نادرة: عنصر غير موجود
        await new Promise(function(res){
          if(saved.type==='video'){
            var v=document.createElement('video');
            v.src=saved.src;v.muted=false;v.playsInline=true;v.preload='metadata';
            v.onloadedmetadata=function(){
              var realDur=v.duration;
              if(!realDur||isNaN(realDur))realDur=saved.duration||18;
              newImages.push({
                _id:saved._id,type:'video',img:v,media:v,originalImg:v,src:saved.src,
                animation:saved.animation,duration:saved.duration||realDur,
                originalDuration:realDur,rotation:saved.rotation,flipH:saved.flipH,
                flipV:saved.flipV,animationSpeed:getAnimationSpeed(saved),playbackRate:getPlaybackRate(saved),speed:getPlaybackRate(saved),crop:saved.crop,trim:saved.trim,filter:saved.filter,colorAdjust:normalizeColorAdjust(saved.colorAdjust),sceneTransition:normalizeSceneTransition(saved.sceneTransition),sourceId:saved.sourceId||null,customDuration:saved.customDuration||null
              });
              res();
            };
            v.onerror=res;
          } else {
            var im=new Image();
            im.onload=function(){
              newImages.push({
                _id:saved._id,type:'image',img:im,media:im,originalImg:im,src:saved.src,
                animation:saved.animation,duration:saved.duration,rotation:saved.rotation,
                flipH:saved.flipH,flipV:saved.flipV,animationSpeed:getAnimationSpeed(saved),playbackRate:getPlaybackRate(saved),speed:getAnimationSpeed(saved),crop:saved.crop,
                trim:saved.trim,filter:saved.filter,colorAdjust:normalizeColorAdjust(saved.colorAdjust),sceneTransition:normalizeSceneTransition(saved.sceneTransition),sourceId:saved.sourceId||null,customDuration:saved.customDuration||null
              });
              res();
            };
            im.onerror=res;im.src=saved.src;
          }
        });
      }
    }
    
    images=newImages;
    currentSize=d.currentSize;currentTransition=d.currentTransition;currentLayout=d.currentLayout;
    textElements=d.textElements||[];stickers=d.stickers||[];
    if(d.backgroundMode)backgroundMode=d.backgroundMode;
    if(d.backgroundCustomColor)backgroundCustomColor=d.backgroundCustomColor;
    if(d.exportQuality)exportQuality=d.exportQuality;
    audioVolumes=normalizeAudioVolumes(d.audioVolumes);
    if(typeof syncAudioVolumeUI==='function')syncAudioVolumeUI();
    if(typeof applyLiveAudioVolumes==='function')applyLiveAudioVolumes();
    watermark=d.watermark?{enabled:d.watermark.enabled,type:d.watermark.type,text:d.watermark.text,color:d.watermark.color,size:d.watermark.size,position:d.watermark.position,opacity:d.watermark.opacity,img:window._wmImgCache||null}:null;
    document.querySelectorAll('#sizeOptions .opt-btn').forEach(function(b){b.classList.toggle('active',b.dataset.size===currentSize);});
    document.querySelectorAll('#transitionOptions .opt-btn').forEach(function(b){b.classList.toggle('active',b.dataset.transition===currentTransition);});
    document.querySelectorAll('#qualityOptions .opt-btn').forEach(function(b){b.classList.toggle('active',b.dataset.quality===exportQuality);});
    if(watermark&&watermark.enabled){
      document.getElementById('wmOn').classList.add('active');
      document.getElementById('wmOff').classList.remove('active');
      document.getElementById('wmContent').classList.remove('section-hidden');
    } else {
      document.getElementById('wmOn').classList.remove('active');
      document.getElementById('wmOff').classList.add('active');
      document.getElementById('wmContent').classList.add('section-hidden');
    }
    selectedAudio=d.selectedAudio||null;
    var audioSnap=historyAudioByState[json];
    if(audioSnap){
      recordedAudioBlob=audioSnap.recordedAudioBlob||null;
      audioUpload=audioSnap.audioUpload||null;
      musicFile=audioSnap.musicFile||null;
      selectedAudio=audioSnap.selectedAudio||selectedAudio;
      lastLoadedAudioUrls=Object.assign({},audioSnap.lastLoadedAudioUrls||{});
      lastLoadedVideoUrls=Object.assign({},audioSnap.lastLoadedVideoUrls||{});
      lastLoadedStoragePaths=JSON.parse(JSON.stringify(audioSnap.lastLoadedStoragePaths||{}));
      syncAudioUI();
    }
    renderImagesGrid();renderLayouts();renderElementsList();updateButtons();updateInfo();
    document.dispatchEvent(new CustomEvent('resha:selectionChanged'));
    if(typeof renderDraggableZones==='function')renderDraggableZones();
    if(typeof redrawStaticPreview==='function')redrawStaticPreview();
  } finally {isRestoring=false;}
}

document.addEventListener('keydown',function(e){
  if(typeof isExporting!=='undefined'&&isExporting)return;
  var t=e.target;
  if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.shiftKey){e.preventDefault();undo();}
  else if((e.ctrlKey||e.metaKey)&&(e.key.toLowerCase()==='y'||(e.shiftKey&&e.key.toLowerCase()==='z'))){e.preventDefault();redo();}
});

document.getElementById('undoBtn').addEventListener('click',undo);
document.getElementById('redoBtn').addEventListener('click',redo);

var POSITIONS={'tl':{x:0.15,y:0.15},'tc':{x:0.5,y:0.15},'tr':{x:0.85,y:0.15},'ml':{x:0.15,y:0.5},'mc':{x:0.5,y:0.5},'mr':{x:0.85,y:0.5},'bl':{x:0.15,y:0.85},'bc':{x:0.5,y:0.85},'br':{x:0.85,y:0.85}};
var POSITION_LABELS={'tl':'↖','tc':'↑','tr':'↗','ml':'←','mc':'●','mr':'→','bl':'↙','bc':'↓','br':'↘'};

var LAYOUTS=[
  {id:'single',name:'صورة واحدة',count:1,cells:[{x:0,y:0,w:1,h:1}]},
  {id:'splitH',name:'صورتان جنب',count:2,cells:[{x:0,y:0,w:0.5,h:1},{x:0.5,y:0,w:0.5,h:1}]},
  {id:'splitV',name:'صورتان فوق',count:2,cells:[{x:0,y:0,w:1,h:0.5},{x:0,y:0.5,w:1,h:0.5}]},
  {id:'triple',name:'3 صور',count:3,cells:[{x:0,y:0,w:0.5,h:0.5},{x:0.5,y:0,w:0.5,h:0.5},{x:0,y:0.5,w:1,h:0.5}]},
  {id:'grid4',name:'4 صور',count:4,cells:[{x:0,y:0,w:0.5,h:0.5},{x:0.5,y:0,w:0.5,h:0.5},{x:0,y:0.5,w:0.5,h:0.5},{x:0.5,y:0.5,w:0.5,h:0.5}]},
  {id:'overlay',name:'تراكب',count:2,cells:[{x:0,y:0,w:1,h:1},{x:0.65,y:0.65,w:0.3,h:0.3,overlay:true}]}
];

var TEMPLATE_CATEGORIES=[
  {id:'all',name:'الكل',emoji:'✨'},{id:'religious',name:'ديني',emoji:'🕌'},
  {id:'occasions',name:'مناسبات',emoji:'🎉'},{id:'national',name:'وطني',emoji:'🇸🇦'},
  {id:'travel',name:'سفر',emoji:'✈️'},{id:'business',name:'أعمال',emoji:'💼'},
  {id:'social',name:'سوشيال',emoji:'📱'},{id:'mood',name:'مشاعر',emoji:'❤️'},
  {id:'family',name:'عائلة',emoji:'👨‍👩‍👧'},{id:'shapes',name:'أشكال',emoji:'🎨'}
];
var currentTemplateCategory='all';

function T(id,cat,name,emoji,size,trans,layout,anim,bg,txt,tc,st,sp){
  return{id:id,cat:cat,name:name,emoji:emoji,size:size,transition:trans,layout:layout,animation:anim,bg:bg,bgMode:'color',text:txt,textColor:tc,sticker:st,stickerPos:sp||'tc'};
}

var TEMPLATES=[
  T('ramadan','religious','رمضان','🌙','1080x1920','zoom','single','pulse','#0c1445','رمضان كريم','#fbbf24','🌙','tc'),
  T('eid_fitr','religious','عيد فطر','✨','1080x1920','zoom','single','pulse','#064e3b','عيد فطر مبارك','#fde047','✨','tc'),
  T('eid_adha','religious','عيد أضحى','🐑','1080x1920','zoom','single','pulse','#451a03','عيد أضحى مبارك','#fef3c7','🐑','bc'),
  T('hajj','religious','حج','🕋','1080x1920','fade','single','kenRight','#000000','لبيك اللهم لبيك','#fbbf24','🕋','tc'),
  T('umrah','religious','عمرة','🕌','1080x1920','fade','single','kenRight','#0c4a6e','عمرة مقبولة','#e0f2fe','🕌','tc'),
  T('quran','religious','قرآن','📖','1080x1920','fade','single','kenRight','#14532d','بسم الله الرحمن الرحيم','#fde047','📖','bc'),
  T('jumuah','religious','جمعة','🕌','1080x1920','fade','single','kenRight','#0f172a','جمعة مباركة','#fef3c7','🕌','tc'),
  T('dua','religious','دعاء','🤲','1080x1920','fade','single','fadeIn','#1e1b4b','اللهم استجب','#e0e7ff','🤲','tc'),
  T('graduation','occasions','تخرج','🎓','1080x1920','zoom','single','zoomIn','#1e3a8a','مبارك التخرج','#fbbf24','🎓','tc'),
  T('wedding','occasions','زواج','💍','1080x1350','fade','single','kenRight','#831843','ألف مبروك','#fce7f3','💍','tc'),
  T('baby','occasions','مولود','👶','1080x1350','zoom','single','pulse','#0891b2','مبروك المولود','#cffafe','👶','tc'),
  T('birthday','occasions','عيد ميلاد','🎂','1080x1080','zoom','single','pulse','#7c3aed','كل عام وأنت بخير','#fde047','🎂','tc'),
  T('congrats','occasions','تهنئة','🎊','1080x1080','zoom','single','bounce','#ca8a04','ألف مبروك','#fef9c3','🎊','tc'),
  T('condolence','occasions','عزاء','🖤','1080x1350','fade','single','fadeIn','#0f172a','إنا لله وإنا إليه راجعون','#94a3b8','🖤','bc'),
  T('new_year','occasions','سنة جديدة','🎆','1080x1920','zoom','single','pulse','#4c1d95','سنة جديدة سعيدة','#fde047','🎆','tc'),
  T('success','occasions','نجاح','🏆','1080x1080','zoom','single','pulse','#065f46','مبروك النجاح','#fde047','🏆','tc'),
  T('promotion','occasions','ترقية','📈','1080x1080','slideUp','single','zoomIn','#0f172a','مبروك الترقية','#bae6fd','📈','tc'),
  T('national','national','يوم وطني','🇸🇦','1080x1920','zoom','single','zoomIn','#14532d','يومنا الوطني','#ffffff','🇸🇦','tc'),
  T('founding','national','يوم التأسيس','🏛️','1080x1920','fade','single','kenRight','#7c2d12','يوم التأسيس','#fef3c7','🏛️','tc'),
  T('flag_day','national','يوم العلم','🚩','1080x1920','zoom','single','pulse','#14532d','يوم العلم','#ffffff','🚩','tc'),
  T('travel','travel','سفر','✈️','1080x1080','slideRight','single','kenRight','#0c4a6e','رحلة سعيدة','#e0f2fe','✈️','tc'),
  T('beach','travel','شاطئ','🏖️','1080x1080','slideUp','single','panDown','#0891b2','شاطئ جميل','#cffafe','🏖️','bc'),
  T('mountains','travel','جبال','🏔️','1080x1350','slideRight','single','kenRight','#1e293b','قمم شاهقة','#e2e8f0','🏔️','tc'),
  T('desert','travel','صحراء','🏜️','1080x1080','fade','single','kenRight','#7c2d12','رمال ذهبية','#fed7aa','🏜️','bc'),
  T('nature','travel','طبيعة','🌿','1080x1080','fade','single','kenLeft','#14532d','جمال الطبيعة','#dcfce7','🌿','tc'),
  T('sunset','travel','غروب','🌅','1080x1920','fade','single','zoomIn','#7c2d12','غروب جميل','#fed7aa','🌅','bc'),
  T('city','travel','مدينة','🏙️','1080x1080','slideUp','single','zoomIn','#1e293b','أضواء المدينة','#e2e8f0','🏙️','tc'),
  T('business','business','إعلان','📢','1080x1080','slideUp','single','zoomIn','#0f172a','عرض خاص','#fbbf24','📢','tc'),
  T('product','business','منتج','🛍️','1080x1080','zoom','single','zoomIn','#3b0764','منتج جديد','#fde047','🛍️','tc'),
  T('sale','business','تخفيض','🏷️','1080x1080','zoom','single','pulse','#7f1d1d','تخفيضات','#fde047','🏷️','tc'),
  T('store','business','متجر','🏪','1080x1080','slideRight','single','zoomIn','#0c4a6e','افتتاح المتجر','#e0f2fe','🏪','tc'),
  T('restaurant','business','مطعم','🍽️','1080x1350','fade','single','kenRight','#7c2d12','ألذ طعام','#fed7aa','🍽️','bc'),
  T('cafe','business','مقهى','☕','1080x1080','fade','single','zoomIn','#292524','قهوة الصباح','#fef3c7','☕','tc'),
  T('realestate','business','عقار','🏠','1080x1080','slideUp','single','zoomIn','#14532d','عقار مميز','#dcfce7','🏠','tc'),
  T('car','business','سيارة','🚗','1080x1080','slideLeft','single','kenRight','#0f172a','سيارة الأحلام','#e2e8f0','🚗','tc'),
  T('services','business','خدمات','🛠️','1080x1080','fade','single','zoomIn','#475569','خدماتنا','#f1f5f9','🛠️','tc'),
  T('story','social','ستوري','📱','1080x1920','slideUp','single','zoomIn','#3b0764','ستوري','#e9d5ff','📱','tc'),
  T('reels','social','ريلز','🎞️','1080x1920','zoom','single','kenRight','#831843','ريلز','#fce7f3','🎞️','tc'),
  T('tiktok','social','تيك توك','🎵','1080x1920','slideUp','single','zoomIn','#0f172a','تيك توك','#fce7f3','🎵','tc'),
  T('youtube','social','يوتيوب','▶️','1920x1080','fade','single','kenRight','#7f1d1d','قناة جديدة','#ffffff','▶️','tc'),
  T('instagram','social','انستقرام','📷','1080x1350','fade','single','zoomIn','#831843','انستقرام','#fed7aa','📷','tc'),
  T('snapchat','social','سناب','👻','1080x1920','slideUp','single','pulse','#ca8a04','سناب','#fef9c3','👻','tc'),
  T('twitter','social','تويتر','🐦','1080x1080','fade','single','zoomIn','#0c4a6e','تغريدة','#e0f2fe','🐦','tc'),
  T('podcast','social','بودكاست','🎙️','1080x1080','fade','single','kenRight','#3b0764','بودكاست','#e9d5ff','🎙️','tc'),
  T('love','mood','حب','❤️','1080x1350','fade','single','pulse','#831843','أحبك','#fce7f3','❤️','tc'),
  T('sad','mood','حزن','💔','1080x1350','fade','single','fadeIn','#1e293b','حزين','#94a3b8','💔','bc'),
  T('joy','mood','فرح','😊','1080x1080','zoom','single','pulse','#ca8a04','فرحان','#fef9c3','😊','tc'),
  T('hope','mood','أمل','🌅','1080x1920','fade','single','kenRight','#7c2d12','تفاءل','#fed7aa','🌅','bc'),
  T('motivation','mood','تحفيز','💪','1080x1920','zoom','single','zoomIn','#7c2d12','أنت قادر','#fde047','💪','tc'),
  T('memory','mood','ذكرى','📸','1080x1080','fade','single','kenRight','#292524','ذكرى جميلة','#fef3c7','📸','bc'),
  T('friendship','mood','صداقة','🤝','1080x1080','zoom','single','zoomIn','#14532d','صديق وفي','#dcfce7','🤝','tc'),
  T('peace','mood','هدوء','🕊️','1080x1350','fade','single','fadeIn','#0c4a6e','سلام داخلي','#e0f2fe','🕊️','tc'),
  T('miss_you','mood','اشتقت','💭','1080x1350','fade','single','kenLeft','#475569','اشتقت لك','#f1f5f9','💭','tc'),
  T('dream','mood','حلم','✨','1080x1920','zoom','single','pulse','#3b0764','حلمي','#fde047','✨','tc'),
  T('football','mood','كرة قدم','⚽','1080x1080','slideLeft','single','kenRight','#14532d','هدف','#fde047','⚽','tc'),
  T('sport','mood','رياضة','🏃','1080x1920','slideUp','single','zoomIn','#14532d','رياضة','#dcfce7','🏃','tc'),
  T('smile','mood','ابتسامة','😄','1080x1080','zoom','single','bounce','#ca8a04','ابتسم','#fef9c3','😄','tc'),
  T('morning','mood','صباح','☀️','1080x1920','fade','single','zoomIn','#0c4a6e','صباح الخير','#fbbf24','☀️','tc'),
  T('night','mood','مساء','🌙','1080x1920','fade','single','fadeIn','#0f172a','مساء الخير','#e0e7ff','🌙','tc'),
  T('family','family','عائلة','👨‍👩‍👧','1080x1080','fade','grid4','zoomIn','#0f172a','عائلتي','#e0f2fe','👨‍👩‍👧','tc'),
  T('kids','family','أطفال','🧒','1080x1080','zoom','single','bounce','#0891b2','أطفال','#cffafe','🧒','tc'),
  T('school','family','مدرسة','📚','1080x1080','slideUp','single','zoomIn','#1e293b','مدرستي','#e2e8f0','📚','tc'),
  T('kindergarten','family','روضة','🧸','1080x1080','zoom','single','bounce','#ca8a04','روضتي','#fef9c3','🧸','tc'),
  T('mother','family','أمي','💐','1080x1350','fade','single','kenRight','#831843','أمي الغالية','#fce7f3','💐','tc'),
  T('father','family','أبي','👔','1080x1350','fade','single','kenRight','#1e3a8a','أبي العزيز','#dbeafe','👔','tc'),
  T('grid','shapes','شبكة','🎨','1080x1080','slideUp','grid4','zoomIn','#475569','شبكة','#f1f5f9','🎨','tc'),
  T('split','shapes','مقسّم','📐','1920x1080','slideLeft','splitH','panRight','#1e293b','مقسم','#e2e8f0','📐','tc'),
  T('triple_tpl','shapes','ثلاثي','🎯','1080x1080','zoom','triple','zoomIn','#3b0764','ثلاثي','#e9d5ff','🎯','tc'),
  T('overlay_tpl','shapes','تراكب','🖼️','1080x1920','fade','overlay','zoomIn','#0c4a6e','تراكب','#e0f2fe','🖼️','tc'),
  T('collage','shapes','كولاج','✨','1080x1080','zoom','grid4','pulse','#831843','كولاج','#fce7f3','✨','tc'),
  T('vertical_split','shapes','فوق وتحت','📏','1080x1080','slideUp','splitV','zoomIn','#14532d','فوق وتحت','#dcfce7','📏','tc'),
  T('before_after','shapes','قبل وبعد','🔀','1080x1080','slideRight','splitH','none','#475569','قبل وبعد','#f1f5f9','🔀','tc')
];

var EMOJIS=['😀','😂','😍','🥰','😎','🤩','😭','😱','🤔','🙄','😴','🤗','👍','👏','🙏','👌','✌️','🤝','💪','❤️','💕','💖','💔','✨','⭐','🌟','🔥','⚡','💫','🎉','🎊','🎈','🎁','🎂','🎓','👑','💎','🌸','🌹','🌺','🌻','🍀','🌈','☀️','🌙','⭐','🍕','🍔','☕','🍦','⚽','🏀','🎮','🎵','🎶','📱','💻','📸','💯','✅','❗','❓','💬','📍','🚀'];

window.switchTab=function(name,btn){
  document.querySelectorAll('.tab-btn').forEach(function(t){t.classList.remove('active');t.setAttribute('aria-selected','false');});
  document.querySelectorAll('.panel').forEach(function(p){p.classList.remove('active');});
  btn.classList.add('active');btn.setAttribute('aria-selected','true');
  document.getElementById('panel-'+name).classList.add('active');
  if(name==='animate')updateAnimateTab();
};

document.querySelectorAll('#qualityOptions .opt-btn').forEach(function(btn){
  btn.addEventListener('click',function(){
    document.querySelectorAll('#qualityOptions .opt-btn').forEach(function(b){b.classList.remove('active');});
    this.classList.add('active');
    exportQuality=this.dataset.quality;
    updateInfo();pushHistory();
    showToast('الجودة: '+QUALITY_LABELS[exportQuality]);
  });
});

document.getElementById('imageInput').addEventListener('change',async function(e){
  var files=Array.from(e.target.files);
  e.target.value='';
  if(files.length===0)return;
  var room=Math.max(0,MAX_MEDIA_ITEMS-images.length);
  if(room===0){showToast('وصلت للحد الأقصى '+MAX_MEDIA_ITEMS+' عنصر');return;}
  var skippedOverLimit=0;
  if(files.length>room){skippedOverLimit=files.length-room;files=files.slice(0,room);}
  var importOp=beginOperation('import');
  showLoading('جاري تحميل الوسائط...',importOp);
  var loaded=0;var failures=[];var warnings=[];
  for(var i=0;i<files.length;i++){
    if(isCancelled(importOp))break;
    var file=files[i];
    try{
      var kind=file.type.startsWith('image/')?'image':(file.type.startsWith('video/')?'video':null);
      if(!kind)throw new Error('نوع ملف غير مدعوم');
      var problem=validateUploadFile(file,kind);
      if(problem)throw new Error(problem);
      var sigProblem=await validateUploadSignature(file,kind);
      if(sigProblem)throw new Error(sigProblem);
      if(file.type==='image/gif')warnings.push(file.name+': GIF المتحرك سيُستخدم كصورة ثابتة (أول إطار)');
      if(file.type==='image/png'&&file.size>1500000)warnings.push(file.name+': PNG كبير سيُحوّل إلى JPEG وقد تفقد الشفافية');
      var countBefore=images.length;
      if(kind==='image'){await loadImageFile(file);}
      else{await loadVideoFile(file);}
      if(isCancelled(importOp)){
        // وصل الإلغاء أثناء تجهيز هذا العنصر: لا يُضاف للعمل.
        images.splice(countBefore);
        break;
      }
      loaded++;
    } catch(err){if(isCancelled(importOp))break;failures.push(file.name+': '+(err&&err.message?err.message:'تعذر التحميل'));}
  }
  var importCancelled=isCancelled(importOp);
  hideLoading(importOp);
  if(importCancelled){showToast('تم إلغاء الاستيراد؛ أُضيف '+loaded+' عنصر قبل الإلغاء');}
  if(!importCancelled){
    renderImagesGrid();renderLayouts();updateButtons();updateInfo();
    if(loaded>0)pushHistory();
    var summary='تمت إضافة '+loaded+' عنصر';
    if(skippedOverLimit>0)summary+='، وتجاوزنا '+skippedOverLimit+' ملف فوق حد '+MAX_MEDIA_ITEMS;
    showToast(summary);
    if(failures.length||warnings.length){
      var lines=[];
      if(warnings.length)lines.push('تنبيهات:\n'+warnings.join('\n'));
      if(failures.length)lines.push('ملفات لم تُضف:\n'+failures.join('\n'));
      showAppDialog({title:'نتيجة الاستيراد',message:lines.join('\n\n'),confirmText:'حسنًا',cancelText:'إغلاق'});
    }
  }
  if(selectedImageIndex<0&&images.length>0){selectImage(0);}
});

// ✅ أضفنا _id للصورة
function loadImageFile(file){
  return new Promise(function(resolve,reject){
    var reader=new FileReader();
    reader.onload=function(ev){
      var img=new Image();
      img.onload=function(){
        function pushItem(finalImg,finalSrc){
          images.push({
            _id:_genId('img'),
            type:'image',img:finalImg,media:finalImg,originalImg:finalImg,animation:'none',duration:3,
            rotation:0,flipH:false,flipV:false,src:finalSrc,speed:1,animationSpeed:1,playbackRate:1,
            crop:null,trim:null,filter:'none',colorAdjust:normalizeColorAdjust(null),sceneTransition:null,sourceId:_genId('src')
          });
          resolve();
        }
        // إعادة ترميز دائمة عبر canvas: تصغير لأطول ضلع 1920،
        // ضغط PNG الكبير أيضًا، وتجريد EXIF/GPS من الناتج.
        // PNG الصغير يبقى PNG حفاظًا على الشفافية؛ الكبير يتحول
        // JPEG (قد تفقد الشفافية، وننبّه المستخدم عند الاستيراد).
        // GIF المتحرك يصبح أول إطار ثابتًا.
        try{
          var dims=scaledDimensions(img.naturalWidth||img.width,img.naturalHeight||img.height,1920);
          var keepPng=file.type==='image/png'&&file.size<=1500000;
          var quality=0.85;var dataUrl='';var w=dims.width,h=dims.height;
          for(var attempt=0;attempt<5;attempt++){
            var c=document.createElement('canvas');
            c.width=w;c.height=h;
            var cx=c.getContext('2d');
            if(!keepPng){cx.fillStyle='#ffffff';cx.fillRect(0,0,w,h);}
            cx.drawImage(img,0,0,w,h);
            dataUrl=c.toDataURL(keepPng?'image/png':'image/jpeg',quality);
            // سقف تقريبي 2 ميغابايت للناتج المحفوظ داخل JSON.
            if(dataUrl.length<=2800000)break;
            if(keepPng){keepPng=false;continue;}
            quality=Math.max(0.5,quality-0.12);
            w=Math.max(320,Math.round(w*0.8));h=Math.max(240,Math.round(h*0.8));
          }
          var scaled=new Image();
          scaled.onload=function(){pushItem(scaled,dataUrl);};
          scaled.onerror=function(){reject(new Error('تعذر إعادة ترميز الصورة'));};
          scaled.src=dataUrl;
        }catch(e){reject(e);}
      };
      img.onerror=reject;
      img.src=ev.target.result;
    };
    reader.onerror=reject;
    reader.readAsDataURL(file);
  });
}

// ✅ أضفنا _id + timeout محسّن
function loadVideoFile(file){
  return new Promise(function(resolve,reject){
    var url=URL.createObjectURL(file);
    var video=document.createElement('video');
    var timer=setTimeout(function(){reject(new Error('انتهت المهلة'));},15000);
    video.src=url;
    video.muted=false;
    video.playsInline=true;
    video.preload='metadata';
    video.onloadedmetadata=function(){
      var realDuration=video.duration;
      if(!isFinite(realDuration)||realDuration<=0){
        var done=false;
        var finish=function(){
          if(done)return;done=true;
          realDuration=resolveRecordedDuration(video.duration,0,60);
          try{video.currentTime=0.1;}catch(e){}
          finishLoad(realDuration);
        };
        video.addEventListener('durationchange',finish);
        video.addEventListener('seeked',finish);
        try{video.currentTime=1e7;}catch(e){finish();}
        setTimeout(finish,1500);
        return;
      }
      finishLoad(realDuration);
    };
    function finishLoad(duration){
      video.currentTime=0.1;
      var done=false;
      var finish=function(){
        if(done)return;
        done=true;
        clearTimeout(timer);
        var dur=Math.min(duration,60);
        images.push({
          _id:_genId('vid'),
          type:'video',img:video,media:video,originalImg:video,blob:file,src:url,
          animation:'fadeIn',duration:dur,originalDuration:dur,rotation:0,
          flipH:false,flipV:false,speed:1,animationSpeed:1,playbackRate:1,crop:null,trim:null,filter:'none',colorAdjust:normalizeColorAdjust(null),sceneTransition:null,sourceId:_genId('src')
        });
        resolve();
      };
      video.onseeked=finish;
      setTimeout(finish,2000);
    }
    video.onerror=function(){clearTimeout(timer);reject(new Error('فشل تحميل الفيديو'));};
  });
}

function renderImagesGrid(){
  var grid=document.getElementById('imagesGrid');
  var emptyHint=document.getElementById('imagesEmpty');
  grid.innerHTML='';
  if(images.length===0){
    emptyHint.style.display='block';
    selectedImageIndex=-1;
    updateAnimateTab();
    if(typeof renderTimeline==='function')renderTimeline();
    return;
  }
  emptyHint.style.display='none';
  images.forEach(function(item,index){
    var el=document.createElement('div');
    el.className='image-item'+(index===selectedImageIndex?' selected':'');
    el.draggable=true;
    el.dataset.index=index;
    var mediaEl;
    if(item.type==='video'){
      mediaEl=document.createElement('video');
      mediaEl.src=item.src;
      mediaEl.muted=true;
      mediaEl.playsInline=true;
      mediaEl.preload='metadata';
      setTimeout(function(){try{mediaEl.currentTime=item.trim?item.trim.start:0.1;}catch(e){}},200);
    } else {
      mediaEl=document.createElement('img');
      mediaEl.src=item.src;
    }
    var transform='rotate('+item.rotation+'deg)';
    if(item.flipH)transform+=' scaleX(-1)';
    if(item.flipV)transform+=' scaleY(-1)';
    mediaEl.style.transform=transform;
    var thumbFilter=getItemFilterCss(item);
    if(thumbFilter)mediaEl.style.filter=thumbFilter;
    if(item.type==='video'){
      var vBadge=document.createElement('div');
      vBadge.className='image-badge';
      vBadge.style.background='rgba(239,68,68,0.9)';
      vBadge.textContent='🎥'+(item.trim?' ✂️':'');
      el.appendChild(vBadge);
    }
    var removeBtn=document.createElement('button');
    removeBtn.className='image-remove';
    removeBtn.textContent='×';
    removeBtn.onclick=function(e){e.stopPropagation();removeImage(index);};
    var order=document.createElement('div');
    order.className='image-order';
    order.textContent=index+1;
    if(item.animation!=='none'){
      var badge=document.createElement('div');
      badge.className='image-badge';
      badge.textContent=getAnimationLabel(item.animation);
      el.appendChild(badge);
    }
    var moveWrap=document.createElement('div');
    moveWrap.className='image-move-wrap';
    var moveEarlier=document.createElement('button');
    moveEarlier.className='image-move';moveEarlier.textContent='▲';
    moveEarlier.title='تقديم';moveEarlier.setAttribute('aria-label','تقديم العنصر');
    moveEarlier.disabled=index===0;
    moveEarlier.onclick=function(e){e.stopPropagation();moveImage(index,-1);};
    var moveLater=document.createElement('button');
    moveLater.className='image-move';moveLater.textContent='▼';
    moveLater.title='تأخير';moveLater.setAttribute('aria-label','تأخير العنصر');
    moveLater.disabled=index===images.length-1;
    moveLater.onclick=function(e){e.stopPropagation();moveImage(index,1);};
    moveWrap.appendChild(moveEarlier);moveWrap.appendChild(moveLater);
    el.appendChild(mediaEl);el.appendChild(removeBtn);el.appendChild(order);el.appendChild(moveWrap);
    el.addEventListener('click',function(){selectImage(index);});
    el.addEventListener('dragstart',handleDragStart);
    el.addEventListener('dragover',handleDragOver);
    el.addEventListener('drop',handleDrop);
    el.addEventListener('dragend',handleDragEnd);
    grid.appendChild(el);
  });
  document.dispatchEvent(new CustomEvent('resha:gridRendered'));
  if(typeof renderTimeline==='function')renderTimeline();
}

function getAnimationLabel(a){
  var l={'none':'ثابتة','zoomIn':'زوم+','zoomOut':'زوم-','panRight':'→','panLeft':'←','panUp':'↑','panDown':'↓','rotate':'↻','pulse':'◎','fadeIn':'ظهور','kenRight':'Ken→','kenLeft':'Ken←','shake':'اهتزاز','bounce':'قفز','flip':'انقلاب'};
  return l[a]||'';
}

function renderLayouts(){
  var grid=document.getElementById('layoutsGrid');
  if(!grid)return;
  grid.innerHTML='';
  LAYOUTS.forEach(function(layout){
    var card=document.createElement('div');
    card.className='layout-card'+(layout.id===currentLayout?' active':'');
    card.onclick=function(){selectLayout(layout.id);};
    var preview=document.createElement('div');
    preview.className='layout-preview layout-'+getPreviewClass(layout.id);
    layout.cells.forEach(function(){preview.appendChild(document.createElement('div'));});
    card.appendChild(preview);
    grid.appendChild(card);
  });
}

function getPreviewClass(id){
  var m={'single':'1','splitH':'2h','splitV':'2v','triple':'3','grid4':'4','overlay':'overlay'};
  return m[id]||'1';
}

function selectLayout(id){
  currentLayout=id;
  if(previewState.scene>=getSceneCount())previewState.scene=Math.max(0,getSceneCount()-1);
  renderLayouts();updateInfo();
  if(!isPreviewing&&images.length>0&&typeof showSceneStatic==='function')showSceneStatic(previewState.scene);
  pushHistory();
  var layout=LAYOUTS.find(function(l){return l.id===id;});
  if(layout)showToast('التخطيط: '+layout.name);
}

function selectImage(index){
  selectedImageIndex=index;
  document.querySelectorAll('.image-item').forEach(function(el,i){
    if(i===index)el.classList.add('selected');
    else el.classList.remove('selected');
  });
  updateAnimateTab();
  if(typeof syncMontageControls==='function')syncMontageControls();
  document.dispatchEvent(new CustomEvent('resha:selectionChanged'));
}

function updateAnimateTab(){
  var emptyEl=document.getElementById('animateEmpty');
  var contentEl=document.getElementById('animateContent');
  if((selectedImageIndex<0||selectedImageIndex>=images.length)&&images.length>0){
    selectedImageIndex=0;
    document.querySelectorAll('.image-item').forEach(function(el,i){
      if(i===0)el.classList.add('selected');
    });
  }
  if(selectedImageIndex<0||selectedImageIndex>=images.length){
    emptyEl.classList.remove('section-hidden');
    contentEl.classList.add('section-hidden');
    return;
  }
  emptyEl.classList.add('section-hidden');
  contentEl.classList.remove('section-hidden');
  var item=images[selectedImageIndex];
  document.querySelectorAll('#animationOptions .opt-btn').forEach(function(btn){
    btn.classList.toggle('active',btn.dataset.animation===item.animation);
  });
  document.querySelectorAll('#imageDurationOptions .opt-btn').forEach(function(btn){
    btn.classList.toggle('active',parseFloat(btn.dataset.duration)===getItemSceneDuration(item));
  });
  var speed=getAnimationSpeed(item);
  document.querySelectorAll('#speedOptions .opt-btn').forEach(function(btn){
    btn.classList.toggle('active',parseFloat(btn.dataset.speed)===speed);
  });
  document.getElementById('customDuration').value=getItemSceneDuration(item);
  if(typeof syncMontageControls==='function')syncMontageControls();
}

var dragIndex=null;
function handleDragStart(e){dragIndex=parseInt(this.dataset.index);e.dataTransfer.effectAllowed='move';}
function handleDragOver(e){e.preventDefault();}
function handleDrop(e){
  e.preventDefault();
  var dropIndex=parseInt(this.dataset.index);
  if(dragIndex===null||dragIndex===dropIndex)return;
  var m=images.splice(dragIndex,1)[0];
  images.splice(dropIndex,0,m);
  if(selectedImageIndex===dragIndex)selectedImageIndex=dropIndex;
  else if(selectedImageIndex===dropIndex)selectedImageIndex=dragIndex;
  renderImagesGrid();updateInfo();pushHistory();
}
function handleDragEnd(){dragIndex=null;}

function moveImage(index,dir){
  var target=index+dir;
  if(index<0||index>=images.length||target<0||target>=images.length)return;
  var m=images.splice(index,1)[0];
  images.splice(target,0,m);
  if(selectedImageIndex===index)selectedImageIndex=target;
  else if(selectedImageIndex===target)selectedImageIndex=index;
  renderImagesGrid();updateInfo();pushHistory();
}
window.moveImage=moveImage;

function removeImage(index){
  var removed=images[index];
  images.splice(index,1);
  if(removed&&removed.src&&removed.src.indexOf('blob:')===0){
    // لا نحرّر الرابط إن كان العنصر ما زال في مخزن التراجع.
    var kept=removed._id&&mediaStore[removed._id]===removed;
    if(!kept){try{URL.revokeObjectURL(removed.src);}catch(e){}}
  }
  if(selectedImageIndex===index)selectedImageIndex=-1;
  else if(selectedImageIndex>index)selectedImageIndex--;
  renderImagesGrid();updateButtons();updateInfo();updateAnimateTab();pushHistory();
}

function rotateImage(deg){
  if(selectedImageIndex<0)return;
  images[selectedImageIndex].rotation=(images[selectedImageIndex].rotation+deg)%360;
  renderImagesGrid();pushHistory();
}

function flipImage(dir){
  if(selectedImageIndex<0)return;
  if(dir==='h')images[selectedImageIndex].flipH=!images[selectedImageIndex].flipH;
  if(dir==='v')images[selectedImageIndex].flipV=!images[selectedImageIndex].flipV;
  renderImagesGrid();pushHistory();
}

function resetImageEdits(){
  if(selectedImageIndex<0)return;
  images[selectedImageIndex].rotation=0;
  images[selectedImageIndex].flipH=false;
  images[selectedImageIndex].flipV=false;
  images[selectedImageIndex].crop=null;
  delete images[selectedImageIndex]._croppedImg;
  images[selectedImageIndex].filter='none';
  images[selectedImageIndex].colorAdjust=normalizeColorAdjust(null);
  if(images[selectedImageIndex].type!=='video'){
    images[selectedImageIndex].img=images[selectedImageIndex].originalImg;
    images[selectedImageIndex].media=images[selectedImageIndex].originalImg;
  }
  renderImagesGrid();syncMontageControls();redrawStaticPreview();pushHistory();
  showToast('تم إعادة العنصر');
}

window.rotateImage=rotateImage;
window.flipImage=flipImage;
window.resetImageEdits=resetImageEdits;

window.applyCustomDuration=function(){
  if(selectedImageIndex<0)return;
  var val=parseFloat(document.getElementById('customDuration').value);
  if(!isFinite(val)||val<0.5||val>60){showToast('المدة: 0.5-60 ثانية');return;}
  images[selectedImageIndex].duration=val;
  images[selectedImageIndex].customDuration=val;
  document.querySelectorAll('#imageDurationOptions .opt-btn').forEach(function(btn){btn.classList.remove('active');});
  updateInfo();pushHistory();
  showToast('تم تحديث المدة');
};

document.querySelectorAll('#animationOptions .opt-btn').forEach(function(btn){
  btn.addEventListener('click',function(){
    if(selectedImageIndex<0)return;
    images[selectedImageIndex].animation=this.dataset.animation;
    document.querySelectorAll('#animationOptions .opt-btn').forEach(function(b){b.classList.remove('active');});
    this.classList.add('active');
    renderImagesGrid();pushHistory();
  });
});

document.querySelectorAll('#speedOptions .opt-btn').forEach(function(btn){
  btn.addEventListener('click',function(){
    if(selectedImageIndex<0)return;
    var item=images[selectedImageIndex];
    item.animationSpeed=parseFloat(this.dataset.speed);
    if(item.type!=='video')item.speed=item.animationSpeed;
    document.querySelectorAll('#speedOptions .opt-btn').forEach(function(b){b.classList.remove('active');});
    this.classList.add('active');
    pushHistory();
  });
});

document.querySelectorAll('#imageDurationOptions .opt-btn').forEach(function(btn){
  btn.addEventListener('click',function(){
    if(selectedImageIndex<0)return;
    var dur=parseFloat(this.dataset.duration);
    images[selectedImageIndex].duration=dur;
    images[selectedImageIndex].customDuration=dur;
    document.getElementById('customDuration').value=dur;
    document.querySelectorAll('#imageDurationOptions .opt-btn').forEach(function(b){b.classList.remove('active');});
    this.classList.add('active');
    updateInfo();pushHistory();
  });
});

document.querySelectorAll('#sizeOptions .opt-btn').forEach(function(btn){
  btn.addEventListener('click',function(){
    document.querySelectorAll('#sizeOptions .opt-btn').forEach(function(b){b.classList.remove('active');});
    this.classList.add('active');
    currentSize=this.dataset.size;
    updateInfo();
    if(!isPreviewing)redrawStaticPreview();
    pushHistory();
  });
});

document.querySelectorAll('#transitionOptions .opt-btn').forEach(function(btn){
  btn.addEventListener('click',function(){
    document.querySelectorAll('#transitionOptions .opt-btn').forEach(function(b){b.classList.remove('active');});
    this.classList.add('active');
    currentTransition=this.dataset.transition;
    updateInfo();pushHistory();
  });
});

document.querySelectorAll('#bgModeOptions .opt-btn').forEach(function(btn){
  btn.addEventListener('click',function(){
    document.querySelectorAll('#bgModeOptions .opt-btn').forEach(function(b){b.classList.remove('active');});
    this.classList.add('active');
    backgroundMode=this.dataset.bgmode;
    redrawStaticPreview();pushHistory();
  });
});

document.getElementById('bgCustomColor').addEventListener('input',function(){
  backgroundCustomColor=this.value;
  markProjectDirty();redrawStaticPreview();
});
document.getElementById('bgCustomColor').addEventListener('change',function(){
  backgroundCustomColor=this.value;
  pushHistory();
});

function updateButtons(){
  var h=images.length>0;
  document.getElementById('previewBtn').disabled=!h;
  document.getElementById('exportBtn').disabled=!h;
  var png=document.getElementById('exportPngBtn');
  var jpg=document.getElementById('exportJpgBtn');
  if(png)png.disabled=!h;
  if(jpg)jpg.disabled=!h;
}
window.exportImage=function(format){
  if(images.length===0)return;
  var sz=currentSize.split('x'),w=parseInt(sz[0]),h=parseInt(sz[1]);
  var c=document.createElement('canvas');c.width=w;c.height=h;
  var ctx=c.getContext('2d');
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  var layout=LAYOUTS.find(function(l){return l.id===currentLayout;});
  var ip=layout?layout.cells.length:1;
  var scene=isPreviewing?previewState.scene:Math.max(0,Math.floor(Math.max(0,selectedImageIndex)/ip));
  scene=Math.min(scene,Math.max(0,getSceneCount()-1));
  drawLayout(ctx,scene*ip,w,h,1,0.5);
  drawOverlays(ctx,w,h);
  var isPng=format==='png';
  var qualityMap={low:0.7,medium:0.85,high:0.92,ultra:0.98};
  c.toBlob(function(blob){
    if(!blob){showToast('تعذّر تصدير الصورة');return;}
    var url=URL.createObjectURL(blob);
    var link=document.createElement('a');
    link.href=url;
    link.download='resha-'+Date.now()+'.'+(isPng?'png':'jpg');
    document.body.appendChild(link);link.click();
    setTimeout(function(){if(link.parentNode)document.body.removeChild(link);URL.revokeObjectURL(url);},5000);
    showToast('✅ تم تصدير الصورة '+(isPng?'PNG':'JPG'));
  },isPng?'image/png':'image/jpeg',isPng?undefined:(qualityMap[exportQuality]||0.85));
};

function getTotalDuration(){
  var total=0,scenes=getSceneCount();
  for(var i=0;i<scenes;i++)total+=getSceneDuration(i);
  return total;
}
function updateInfo(){
  var td=getTotalDuration();
  var sz=currentSize.split('x');
  var layout=LAYOUTS.find(function(l){return l.id===currentLayout;});
  var bitrate=BITRATE_MAP[exportQuality]||8000000;
  document.getElementById('infoImages').textContent=images.length;
  document.getElementById('infoDuration').textContent=td.toFixed(1)+' ثانية';
  document.getElementById('infoSize').textContent='~'+((td*bitrate/8)/1000000).toFixed(1)+' MB';
  document.getElementById('infoDimensions').textContent=sz[0]+' × '+sz[1];
  var qEl=document.getElementById('infoQuality');
  if(qEl)qEl.textContent=QUALITY_LABELS[exportQuality]+' ('+Math.round(bitrate/1000000)+' Mbps)';
  document.getElementById('infoLayout').textContent=layout?layout.name:'صورة واحدة';
  var ln=document.getElementById('layoutName');
  if(ln)ln.textContent=layout?layout.name:'صورة واحدة';
  var tL={'fade':'تلاشي','slideRight':'انزلاق يمين','slideLeft':'انزلاق يسار','slideUp':'انزلاق فوق','zoom':'تكبير','rotate':'دوران','book':'فتح كتاب','fold':'طي','none':'بدون'};
  var sceneOverrides=0;
  for(var sci=0;sci<getSceneCount();sci++){
    var firstItem=images[sci*getItemsPerScene()];
    if(firstItem&&normalizeSceneTransition(firstItem.sceneTransition))sceneOverrides++;
  }
  document.getElementById('infoTransition').textContent=(tL[currentTransition]||currentTransition)+(sceneOverrides?' + '+sceneOverrides+' انتقال مشهد خاص':'');
  document.getElementById('infoTexts').textContent=textElements.length;
  document.getElementById('infoStickers').textContent=stickers.length;
  document.getElementById('infoWatermark').textContent=(watermark&&watermark.enabled)?'مفعّل':'معطّل';
  var al='بدون';
  if(selectedAudio==='record')al='تسجيل صوتي';
  else if(selectedAudio==='upload')al='ملف مرفوع';
  if(musicFile)al=al==='بدون'?'موسيقى':al+' + موسيقى';
  document.getElementById('infoAudio').textContent=al;
  if(typeof renderTimeline==='function')renderTimeline();
}

window._reshaDrawHandlesFilter=true;
var _filterSupportWarned=false;
function drawImageInCell(ctx,item,x,y,w,h,opacity,animProgress){
  if(opacity===undefined)opacity=1;
  if(animProgress===undefined)animProgress=0;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x,y,w,h);
  ctx.clip();
  var img=item.media||item.img;
  if(!img){ctx.restore();return;}
  var p=Math.min(1,Math.max(0,animProgress));
  var baseAlpha=ctx.globalAlpha;
  ctx.globalAlpha=baseAlpha*opacity;
  var iw=img.videoWidth||img.width||1;
  var ih=img.videoHeight||img.height||1;
  var ir=iw/ih,cr=w/h,dw,dh;
  if(ir>cr){dh=h;dw=iw*(h/ih);}
  else{dw=w;dh=ih*(w/iw);}
  var cx=x+w/2,cy=y+h/2;
  ctx.translate(cx,cy);
  if(item.rotation)ctx.rotate(item.rotation*Math.PI/180);
  if(item.flipH)ctx.scale(-1,1);
  if(item.flipV)ctx.scale(1,-1);
  var sp=Math.min(1,p*getAnimationSpeed(item));
  var scale=1,oX=0,oY=0,alpha=1;
  switch(item.animation){
    case 'zoomIn':scale=1+sp*0.3;break;
    case 'zoomOut':scale=1.3-sp*0.3;break;
    case 'panRight':scale=1.2;oX=(sp-0.5)*w*0.15;break;
    case 'panLeft':scale=1.2;oX=-(sp-0.5)*w*0.15;break;
    case 'panUp':scale=1.2;oY=-(sp-0.5)*h*0.15;break;
    case 'panDown':scale=1.2;oY=(sp-0.5)*h*0.15;break;
    case 'rotate':scale=1.1;ctx.rotate(sp*Math.PI*0.1);break;
    case 'pulse':scale=1+Math.sin(sp*Math.PI*2)*0.08;break;
    case 'fadeIn':alpha=Math.min(1,sp*1.5);break;
    case 'kenRight':scale=1+sp*0.25;oX=(sp-0.5)*w*0.1;break;
    case 'kenLeft':scale=1+sp*0.25;oX=-(sp-0.5)*w*0.1;break;
    case 'shake':oX=Math.sin(sp*Math.PI*20)*w*0.02*(1-sp);break;
    case 'bounce':oY=-Math.abs(Math.sin(sp*Math.PI*3))*h*0.05;break;
    case 'flip':ctx.scale(Math.cos(sp*Math.PI),1);break;
  }
  ctx.globalAlpha=baseAlpha*opacity*alpha;
  ctx.scale(scale,scale);
  ctx.translate(oX,oY);
  var filterCss=getItemFilterCss(item);
  if(filterCss&&typeof ctx.filter==='undefined'&&!_filterSupportWarned){
    _filterSupportWarned=true;
    console.warn('هذا المتصفح لا يدعم ctx.filter؛ قد لا تظهر الفلاتر والألوان في التصدير');
    if(typeof showToast==='function')showToast('تنبيه: متصفحك قد لا يُظهر الفلاتر والألوان في الفيديو المصدّر');
  }
  if(filterCss&&typeof ctx.filter!=='undefined'){
    try{ctx.filter=filterCss;}catch(e){}
  }
  try{ctx.drawImage(img,-dw/2,-dh/2,dw,dh);}catch(e){}
  if(filterCss&&typeof ctx.filter!=='undefined'){
    try{ctx.filter='none';}catch(e){}
  }
  ctx.restore();
}

var _blurCanvas=null;
function drawBlurBackground(ctx,startIndex,canvasW,canvasH,opacity){
  var item=images[startIndex]||images[0];
  var img=item&&(item.media||item.img);
  ctx.save();
  ctx.globalAlpha=ctx.globalAlpha*opacity;
  ctx.fillStyle='#000';ctx.fillRect(0,0,canvasW,canvasH);
  if(img&&(img.videoWidth||img.width)){
    try{
      // تصغير شديد ثم تكبير بتنعيم = ضبابية رخيصة ومتوافقة مع Safari
      // دون الاعتماد على ctx.filter.
      if(!_blurCanvas)_blurCanvas=document.createElement('canvas');
      var bw=48,bh=Math.max(8,Math.round(48*canvasH/canvasW));
      if(_blurCanvas.width!==bw||_blurCanvas.height!==bh){_blurCanvas.width=bw;_blurCanvas.height=bh;}
      var bctx=_blurCanvas.getContext('2d');
      var iw=img.videoWidth||img.width,ih=img.videoHeight||img.height;
      var scale=Math.max(bw/iw,bh/ih)*1.15;
      var dw=iw*scale,dh=ih*scale;
      bctx.clearRect(0,0,bw,bh);
      bctx.drawImage(img,(bw-dw)/2,(bh-dh)/2,dw,dh);
      ctx.imageSmoothingEnabled=true;
      try{ctx.filter='blur(18px) brightness(0.75)';}catch(e){}
      ctx.drawImage(_blurCanvas,-canvasW*0.05,-canvasH*0.05,canvasW*1.1,canvasH*1.1);
      try{ctx.filter='none';}catch(e){}
      ctx.fillStyle='rgba(0,0,0,0.25)';ctx.fillRect(0,0,canvasW,canvasH);
    }catch(e){}
  }
  ctx.restore();
}
function drawLayout(ctx,startIndex,canvasW,canvasH,opacity,animProgress){
  if(opacity===undefined)opacity=1;
  if(animProgress===undefined)animProgress=0;
  var layout=LAYOUTS.find(function(l){return l.id===currentLayout;});
  if(!layout)return;
  if(backgroundMode==='blur'){drawBlurBackground(ctx,startIndex,canvasW,canvasH,opacity);}
  else{
    ctx.save();ctx.globalAlpha=ctx.globalAlpha*opacity;
    ctx.fillStyle=backgroundMode==='color'?backgroundCustomColor:'#000';
    ctx.fillRect(0,0,canvasW,canvasH);ctx.restore();
  }
  layout.cells.forEach(function(cell,i){
    var imgIdx=startIndex+i;
    if(imgIdx>=images.length)return; // خلية فارغة: تظهر الخلفية، لا تكرار
    var item=images[imgIdx];
    if(!item)return;
    var x=cell.x*canvasW,y=cell.y*canvasH,w=cell.w*canvasW,h=cell.h*canvasH;
    if(cell.overlay){
      ctx.save();ctx.shadowColor='rgba(0,0,0,0.5)';ctx.shadowBlur=15;
      ctx.fillStyle='#fff';ctx.fillRect(x-5,y-5,w+10,h+10);ctx.restore();
    }
    drawImageInCell(ctx,item,x,y,w,h,opacity,animProgress);
  });
}

function drawTransition(ctx,prevStart,nextStart,canvasW,canvasH,progress,transitionType){
  var t=Math.min(1,Math.max(0,progress));
  var ease=1-Math.pow(1-t,3);
  drawLayout(ctx,prevStart,canvasW,canvasH,1,1);
  ctx.save();
  switch(normalizeSceneTransition(transitionType)||currentTransition){
    case 'fade':ctx.globalAlpha=ease;drawLayout(ctx,nextStart,canvasW,canvasH,1,0);break;
    case 'slideRight':ctx.translate(canvasW*(1-ease),0);drawLayout(ctx,nextStart,canvasW,canvasH,1,0);break;
    case 'slideLeft':ctx.translate(-canvasW*(1-ease),0);drawLayout(ctx,nextStart,canvasW,canvasH,1,0);break;
    case 'slideUp':ctx.translate(0,canvasH*(1-ease));drawLayout(ctx,nextStart,canvasW,canvasH,1,0);break;
    case 'zoom':var zs=0.3+ease*0.7;ctx.translate(canvasW/2,canvasH/2);ctx.scale(zs,zs);ctx.globalAlpha=ease;ctx.translate(-canvasW/2,-canvasH/2);drawLayout(ctx,nextStart,canvasW,canvasH,1,0);break;
    case 'rotate':ctx.translate(canvasW/2,canvasH/2);ctx.rotate(ease*Math.PI*2);var rs=0.2+ease*0.8;ctx.scale(rs,rs);ctx.globalAlpha=ease;ctx.translate(-canvasW/2,-canvasH/2);drawLayout(ctx,nextStart,canvasW,canvasH,1,0);break;
    case 'book':var ba=ease*Math.PI;ctx.translate(canvasW,canvasH/2);ctx.rotate(-Math.PI+ba);ctx.globalAlpha=ease;ctx.translate(-canvasW,-canvasH/2);drawLayout(ctx,nextStart,canvasW,canvasH,1,0);break;
    case 'fold':var fa=ease*Math.PI/2;ctx.translate(canvasW/2,canvasH/2);ctx.scale(Math.cos(fa),1);ctx.globalAlpha=ease;ctx.translate(-canvasW/2,-canvasH/2);drawLayout(ctx,nextStart,canvasW,canvasH,1,0);break;
    default:drawLayout(ctx,nextStart,canvasW,canvasH,1,0);break;
  }
  ctx.restore();
}

function drawTextElement(ctx,el,cw,ch){
  var fs=el.size*Math.min(cw,ch)/100;
  ctx.save();
  ctx.font='bold '+fs+'px '+el.font;
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.translate(el.x*cw,el.y*ch);
  if(el.rotation)ctx.rotate(el.rotation*Math.PI/180);
  if(el.shadow){ctx.shadowColor='rgba(0,0,0,0.85)';ctx.shadowBlur=fs*0.15;ctx.shadowOffsetX=2;ctx.shadowOffsetY=2;}
  ctx.fillStyle=el.color;
  var lines=el.text.split('\n');
  var lh=fs*1.2;
  var sy=-(lines.length-1)*lh/2;
  lines.forEach(function(line,i){ctx.fillText(line,0,sy+i*lh);});
  ctx.restore();
}

function drawStickerElement(ctx,el,cw,ch){
  var fs=el.size*Math.min(cw,ch)/100;
  ctx.save();
  ctx.font=fs+'px '+(el.font||'serif');
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.translate(el.x*cw,el.y*ch);
  if(el.rotation)ctx.rotate(el.rotation*Math.PI/180);
  ctx.fillText(el.emoji,0,0);
  ctx.restore();
}

function drawWatermark(ctx,cw,ch){
  if(!watermark||!watermark.enabled)return;
  var pad=Math.min(cw,ch)*0.03;
  var pos=watermark.position||'br',x,y;
  if(pos==='tl'){x=pad;y=pad;}
  else if(pos==='tr'){x=cw-pad;y=pad;}
  else if(pos==='bl'){x=pad;y=ch-pad;}
  else{x=cw-pad;y=ch-pad;}
  ctx.save();
  ctx.globalAlpha=watermark.opacity!==undefined?watermark.opacity:0.7;
  if(watermark.type==='text'&&watermark.text){
    var fs=(watermark.size||5)*Math.min(cw,ch)/100;
    ctx.font='bold '+fs+'px '+(watermark.font||"'Cairo',sans-serif");
    ctx.fillStyle=watermark.color||'#fff';
    ctx.textBaseline=(pos==='tl'||pos==='tr')?'top':'bottom';
    ctx.textAlign=(pos==='tl'||pos==='bl')?'left':'right';
    ctx.shadowColor='rgba(0,0,0,0.5)';ctx.shadowBlur=6;
    ctx.fillText(watermark.text,x,y);
  } else if(watermark.type==='image'&&watermark.img){
    var sz=(watermark.size||15)*Math.min(cw,ch)/100;
    var ratio=watermark.img.width/watermark.img.height;
    var w=sz,h=sz/ratio;
    if(ratio<1){h=sz;w=sz*ratio;}
    var dx=(pos==='tl'||pos==='bl')?x:x-w;
    var dy=(pos==='tl'||pos==='tr')?y:y-h;
    try{ctx.drawImage(watermark.img,dx,dy,w,h);}catch(e){}
  }
  ctx.restore();
}

function elementVisibleInScene(el,sceneIndex){
  if(el.scene===null||el.scene===undefined||el.scene===''||el.scene==='all')return true;
  if(sceneIndex===undefined||sceneIndex===null)return true;
  return parseInt(el.scene,10)===sceneIndex;
}
function drawOverlays(ctx,cw,ch,sceneIndex){
  var scene=sceneIndex;
  if(scene===undefined&&typeof previewState!=='undefined'&&previewState)scene=previewState.scene||0;
  textElements.forEach(function(el){if(elementVisibleInScene(el,scene))drawTextElement(ctx,el,cw,ch);});
  stickers.forEach(function(el){if(elementVisibleInScene(el,scene))drawStickerElement(ctx,el,cw,ch);});
  drawWatermark(ctx,cw,ch);
}

function getSceneCount(){
  var l=LAYOUTS.find(function(x){return x.id===currentLayout;});
  if(!l)return images.length;
  return Math.ceil(images.length/l.cells.length);
}

function getSceneDuration(si){
  var l=LAYOUTS.find(function(x){return x.id===currentLayout;});
  if(!l)return 3;
  var ip=l.cells.length;
  var md=0;
  for(var i=0;i<ip;i++){
    var idx=si*ip+i;
    if(images[idx])md=Math.max(md,getItemSceneDuration(images[idx]));
  }
  return md>0?md:3;
}

function getItemsPerScene(){
  var l=LAYOUTS.find(function(x){return x.id===currentLayout;});
  return l?l.cells.length:1;
}
function sceneIndexForItem(itemIndex){
  if(itemIndex<0)return -1;
  return Math.floor(itemIndex/getItemsPerScene());
}
function sceneStartTime(sceneIndex){
  var total=0;
  for(var i=0;i<sceneIndex;i++)total+=getSceneDuration(i);
  return total;
}
// انتقال المشهد: خاص بالمشهد إن حُدد على أول عنصر فيه، وإلا
// الافتراضي العام — فتبقى المشاريع القديمة بسلوكها نفسه.
function getSceneTransition(sceneIndex){
  var first=images[sceneIndex*getItemsPerScene()];
  var own=first?normalizeSceneTransition(first.sceneTransition):null;
  return own||normalizeSceneTransition(currentTransition)||'fade';
}
function activateCanvasForDrag(){
  if(images.length===0)return;
  var canvas=document.getElementById('previewCanvas');
  if(canvas.style.display==='none'){
    var sz=currentSize.split('x');
    var w=parseInt(sz[0]),h=parseInt(sz[1]);
    var ps=Math.min(400/w,400/h,1);
    canvas.width=w*ps;canvas.height=h*ps;
    canvas.style.display='block';
    document.getElementById('previewEmpty').style.display='none';
    var ctx=canvas.getContext('2d');
    drawLayout(ctx,0,canvas.width,canvas.height,1,0.5);
    drawOverlays(ctx,canvas.width,canvas.height);
  }
  setTimeout(function(){if(window._renderDraggableZones)window._renderDraggableZones();},100);
}

var previewState={scene:0,sceneStart:0,paused:false,pausedElapsed:0,total:0,audioEls:[],audioUrls:[]};
var _previewAudioGeneration=0;
function stopPreviewAudio(){
  _previewAudioGeneration++;
  previewState.audioEls.forEach(function(a){try{a.pause();a.src='';}catch(e){}});
  previewState.audioEls=[];
  previewState.audioUrls.forEach(function(u){try{URL.revokeObjectURL(u);}catch(e){}});
  previewState.audioUrls=[];
}
function startPreviewAudio(offsetSec){
  stopPreviewAudio();
  var sources=[];
  var volumes=normalizeAudioVolumes(audioVolumes);
  if(selectedAudio==='record'){
    if(recordedAudioBlob)sources.push({blob:recordedAudioBlob,loop:false,volume:volumes.voice,kind:'voice'});
    else if(fetchableSavedUrl(lastLoadedAudioUrls.record,'audio'))sources.push({url:fetchableSavedUrl(lastLoadedAudioUrls.record,'audio'),key:'record',loop:false,volume:volumes.voice,kind:'voice'});
  } else if(selectedAudio==='upload'){
    if(audioUpload)sources.push({blob:audioUpload,loop:false,volume:volumes.voice,kind:'voice'});
    else if(fetchableSavedUrl(lastLoadedAudioUrls.upload,'audio'))sources.push({url:fetchableSavedUrl(lastLoadedAudioUrls.upload,'audio'),key:'upload',loop:false,volume:volumes.voice,kind:'voice'});
  }
  var musicVolume=effectiveMusicVolume(sources.length>0,volumes);
  if(musicFile)sources.push({blob:musicFile,loop:true,volume:musicVolume,kind:'music'});
  else if(fetchableSavedUrl(lastLoadedAudioUrls.music,'audio'))sources.push({url:fetchableSavedUrl(lastLoadedAudioUrls.music,'audio'),key:'music',loop:true,volume:musicVolume,kind:'music'});
  var generation=_previewAudioGeneration;
  sources.forEach(function(src){
    // رابط محفوظ لا يُشغَّل مباشرة أبدًا (عنصر Audio يتبع إعادة
    // التوجيه وبلا حد حجم): يُجلب أولًا بجلب محدود مقيد المسار
    // وredirect:'error'، ثم يُشغَّل من Blob محلي إن بقيت المعاينة.
    if(!src.blob&&src.url){
      var srcUrl=src.url;
      fetchBlobFromSavedUrl(srcUrl,{kind:'audio'}).then(function(blob){
        if(generation!==_previewAudioGeneration)return;
        // خزّن المجلوب حتى لا يُعاد جلبه كل دورة معاينة، فقط إن
        // بقي الرابط نفسه هو الحالي ولم يُستبدل بملف محلي.
        if(src.key&&lastLoadedAudioUrls[src.key]===srcUrl){
          if(src.key==='record'&&!recordedAudioBlob)recordedAudioBlob=blob;
          else if(src.key==='upload'&&!audioUpload)audioUpload=blob;
          else if(src.key==='music'&&!musicFile)musicFile=blob;
        }
        src.blob=blob;src.url=null;
        addPreviewAudioSource(src,previewElapsedTotal());
      }).catch(function(){/* صوت معاينة متعذر: صمت بلا تشغيل غير مقيد */});
      return;
    }
    addPreviewAudioSource(src,offsetSec);
  });
  function addPreviewAudioSource(src,offsetSec){
    try{
      var url=URL.createObjectURL(src.blob);previewState.audioUrls.push(url);
      var a=new Audio(url);
      a.loop=src.loop;a.volume=src.volume;
      a._reshaOffset=offsetSec;a._reshaLoop=src.loop;a._reshaVolume=src.volume;a._reshaKind=src.kind;
      // صامت حتى يكتمل القفز للموضع المطلوب: لا بداية مسموعة من الصفر.
      a.muted=true;
      var unmute=function(){a.muted=false;};
      a.addEventListener('loadedmetadata',function(){
        try{
          if(isFinite(a.duration)&&a.duration>0&&offsetSec>0.05){
            a.currentTime=src.loop?(offsetSec%a.duration):Math.min(offsetSec,Math.max(0,a.duration-0.05));
            a.addEventListener('seeked',unmute,{once:true});
            setTimeout(unmute,800);
          } else unmute();
        }catch(e){unmute();}
      });
      a.addEventListener('error',unmute);
      previewState.audioEls.push(a);
      if(!previewState.paused){var pr=a.play();if(pr&&pr.catch)pr.catch(function(){});}
    }catch(e){}
  }
}
function previewElapsedTotal(){
  var before=0;
  for(var i=0;i<previewState.scene;i++)before+=getSceneDuration(i);
  var inScene=previewState.paused?previewState.pausedElapsed:(Date.now()-previewState.sceneStart)/1000;
  return before+Math.min(inScene,getSceneDuration(previewState.scene));
}
function correctPreviewAudioDrift(){
  if(!isPreviewing||previewState.paused)return;
  var now=Date.now();
  if(previewState.lastDriftCheck&&now-previewState.lastDriftCheck<1000)return;
  previewState.lastDriftCheck=now;
  var expected=previewElapsedTotal();
  previewState.audioEls.forEach(function(a){
    try{
      if(!isFinite(a.duration)||a.duration<=0||a.paused)return;
      var want=a._reshaLoop?(expected%a.duration):expected;
      if(!a._reshaLoop&&want>=a.duration)return;
      if(Math.abs(a.currentTime-want)>0.35)a.currentTime=want;
    }catch(e){}
  });
}
function updatePreviewProgressUI(){
  var bar=document.getElementById('previewProgress');
  var label=document.getElementById('previewTime');
  if(!bar||!label)return;
  var total=getTotalDuration()||0;
  var elapsed=images.length?previewElapsedTotal():0;
  bar.value=total>0?Math.round(Math.min(1,elapsed/total)*1000):0;
  label.textContent=elapsed.toFixed(1)+' / '+total.toFixed(1)+' ث';
}
window.previewSeek=function(fraction){
  if(images.length===0)return;
  var total=getTotalDuration();
  var target=Math.max(0,Math.min(total-0.01,fraction*total));
  var acc=0,scene=0;
  while(scene<getSceneCount()-1&&acc+getSceneDuration(scene)<=target){acc+=getSceneDuration(scene);scene++;}
  previewState.scene=scene;
  var offset=target-acc;
  previewState.sceneStart=Date.now()-offset*1000;
  previewState.pausedElapsed=offset;
  if(isPreviewing){
    if(window._previewPlayScene)window._previewPlayScene(scene,true);
    var now=Date.now();
    previewState.pendingAudioSeekTarget=target;
    if(!previewState.lastAudioSeek||now-previewState.lastAudioSeek>300){
      previewState.lastAudioSeek=now;
      startPreviewAudio(target);
    } else if(!previewState.audioSeekTimer){
      // نداء أخير بعد الخنق حتى يستقر الصوت على آخر موضع.
      previewState.audioSeekTimer=setTimeout(function(){
        previewState.audioSeekTimer=null;
        previewState.lastAudioSeek=Date.now();
        if(isPreviewing)startPreviewAudio(previewState.pendingAudioSeekTarget||0);
      },320);
    }
  } else {
    var canvas=document.getElementById('previewCanvas');
    if(canvas&&canvas.style.display!=='none'){
      var layout=LAYOUTS.find(function(l){return l.id===currentLayout;});
      var ip=layout?layout.cells.length:1;
      var ctx=canvas.getContext('2d');
      ctx.clearRect(0,0,canvas.width,canvas.height);
      drawLayout(ctx,scene*ip,canvas.width,canvas.height,1,getSceneDuration(scene)>0?offset/getSceneDuration(scene):0);
      drawOverlays(ctx,canvas.width,canvas.height,scene);
    }
  }
  updatePreviewProgressUI();
  if(typeof updateTimelineCurrent==='function')updateTimelineCurrent();
};
window.previewGoScene=function(dir){
  if(images.length===0)return;
  var scene=Math.max(0,Math.min(getSceneCount()-1,previewState.scene+dir));
  var before=0;
  for(var i=0;i<scene;i++)before+=getSceneDuration(i);
  window.previewSeek(getTotalDuration()>0?before/getTotalDuration():0);
};
window.togglePreviewPause=function(){
  if(!isPreviewing)return;
  if(previewState.paused){
    previewState.paused=false;
    previewState.sceneStart=Date.now()-previewState.pausedElapsed*1000;
    previewState.audioEls.forEach(function(a){var pr=a.play();if(pr&&pr.catch)pr.catch(function(){});});
    images.forEach(function(it){if(it.type==='video'&&it.media&&it._previewActive){var pr=it.media.play();if(pr&&pr.catch)pr.catch(function(){});}});
    document.getElementById('previewPauseBtn').textContent='⏸ إيقاف مؤقت';
  } else {
    previewState.pausedElapsed=(Date.now()-previewState.sceneStart)/1000;
    previewState.paused=true;
    previewState.audioEls.forEach(function(a){try{a.pause();}catch(e){}});
    images.forEach(function(it){if(it.type==='video'&&it.media){try{it.media.pause();}catch(e){}}});
    document.getElementById('previewPauseBtn').textContent='▶ استئناف';
  }
};
window.previewVideo=function(){
  if(images.length===0)return;
  var pc=document.getElementById('previewCard');
  if(pc&&!isPreviewing){setTimeout(function(){pc.scrollIntoView({behavior:'smooth',block:'start'});},100);}
  if(isPreviewing){
    isPreviewing=false;previewState.paused=false;
    if(previewAnimationId)cancelAnimationFrame(previewAnimationId);
    images.forEach(function(it){if(it.type==='video'&&it.media){try{it.media.pause();}catch(e){}}});
    stopPreviewAudio();
    setButtonLabel(document.getElementById('previewBtn'),'معاينة');
    var pauseBtn=document.getElementById('previewPauseBtn');
    if(pauseBtn)pauseBtn.textContent='⏸ إيقاف مؤقت';
    updatePreviewProgressUI();
    return;
  }
  isPreviewing=true;previewState.paused=false;previewState.scene=0;
  trackEvent('montage-معاينة');
  setButtonLabel(document.getElementById('previewBtn'),'إيقاف');
  var canvas=document.getElementById('previewCanvas');
  var ph=document.getElementById('previewEmpty');
  var sz=currentSize.split('x');
  var w=parseInt(sz[0]),h=parseInt(sz[1]);
  var ps=Math.min(400/w,400/h,1);
  canvas.width=w*ps;canvas.height=h*ps;
  canvas.style.display='block';ph.style.display='none';
  var ctx=canvas.getContext('2d');
  var ts=getSceneCount();
  previewState.sceneStart=Date.now();
  var lastScene=-1;
  function playSceneVideos(sceneIdx,force){
    if(lastScene===sceneIdx&&!force)return;
    lastScene=sceneIdx;
    var l=LAYOUTS.find(function(x){return x.id===currentLayout;});
    var ip=l?l.cells.length:1;
    var si=sceneIdx*ip;
    images.forEach(function(it){it._previewActive=false;if(it.type==='video'&&it.media){try{it.media.pause();}catch(e){}}});
    for(var k=0;k<ip;k++){
      var idx=si+k;
      if(idx>=images.length)break;
      var it=images[idx];
      if(it&&it.type==='video'&&it.media){
        it._previewActive=true;
        try{
          var startT=it.trim?it.trim.start:0;
          // عند القفز داخل المشهد نبدأ الفيديو من موضعه النسبي
          var inScene=previewState.paused?previewState.pausedElapsed:(Date.now()-previewState.sceneStart)/1000;
          it.media.currentTime=startT+Math.max(0,inScene)*getPlaybackRate(it);
          it.media.playbackRate=getPlaybackRate(it);
          it.media.muted=false;
          it.media.volume=normalizeAudioVolumes(audioVolumes).video;
          if(!previewState.paused){var pr=it.media.play();if(pr&&pr.catch)pr.catch(function(){});}
        } catch(e){}
      }
    }
  }
  window._previewPlayScene=playSceneVideos;
  playSceneVideos(0,true);
  startPreviewAudio(0);
  function animate(){
    if(!isPreviewing)return;
    var cs=previewState.scene;
    var d=getSceneDuration(cs);
    var el=previewState.paused?previewState.pausedElapsed:(Date.now()-previewState.sceneStart)/1000;
    var p=Math.min(1,el/d);
    var liveSz=currentSize.split('x');
    var livePs=Math.min(400/parseInt(liveSz[0]),400/parseInt(liveSz[1]),1);
    var liveW=Math.round(parseInt(liveSz[0])*livePs),liveH=Math.round(parseInt(liveSz[1])*livePs);
    if(canvas.width!==liveW||canvas.height!==liveH){canvas.width=liveW;canvas.height=liveH;}
    ctx.clearRect(0,0,canvas.width,canvas.height);
    var l=LAYOUTS.find(function(x){return x.id===currentLayout;});
    var ip=l?l.cells.length:1;
    var si=cs*ip;
    var td=transitionDurationSec(d);
    var sceneTrans=getSceneTransition(cs);
    if(sceneTrans!=='none'&&cs<ts-1&&el>d-td){
      var tp=Math.min(1,(el-(d-td))/td);var ns=(cs+1)*ip;
      drawTransition(ctx,si,ns,canvas.width,canvas.height,tp,sceneTrans);
    } else {
      drawLayout(ctx,si,canvas.width,canvas.height,1,p);
    }
    drawOverlays(ctx,canvas.width,canvas.height,cs);
    updatePreviewProgressUI();
    correctPreviewAudioDrift();
    if(p>=1&&!previewState.paused){
      cs++;
      if(cs>=ts){cs=0;startPreviewAudio(0);}
      previewState.scene=cs;
      previewState.sceneStart=Date.now();
      playSceneVideos(cs,true);
      if(typeof updateTimelineCurrent==='function')updateTimelineCurrent();
    }
    previewAnimationId=requestAnimationFrame(animate);
  }
  animate();
};

window.resetAll=async function(){
  if(blockWhileCommitting('بدء مشروع جديد'))return;
  if(!(await appConfirm('حذف كل شيء وبدء مشروع جديد؟ يمكنك التراجع بعدها ما دامت الصفحة مفتوحة، لكن المسودة المحلية ستُمسح.','مشروع جديد','حذف كل شيء',true)))return;
  images=[];audioUpload=null;musicFile=null;recordedAudioBlob=null;selectedAudio=null;
  audioVolumes=normalizeAudioVolumes(null);
  textElements=[];stickers=[];watermark=null;isPreviewing=false;selectedImageIndex=-1;
  currentLayout='single';currentProjectId=null;lastLoadedAudioUrls={};lastLoadedVideoUrls={};lastLoadedStoragePaths={};stopPreviewAudio();previewState.scene=0;
  if(previewAnimationId)cancelAnimationFrame(previewAnimationId);
  renderImagesGrid();renderLayouts();updateButtons();updateInfo();updateAnimateTab();renderElementsList();
  document.getElementById('musicInfo').classList.add('section-hidden');
  document.getElementById('audioUploadInfo').classList.add('section-hidden');
  document.getElementById('recordPlayer').classList.remove('active');
  document.getElementById('recordActions').classList.add('section-hidden');
  document.getElementById('previewCanvas').style.display='none';
  document.getElementById('previewEmpty').style.display='block';
  document.getElementById('progressContainer').classList.remove('active');
  document.getElementById('shareRow').classList.add('section-hidden');
  document.getElementById('wmPreviewInfo').classList.add('section-hidden');
  document.getElementById('wmContent').classList.add('section-hidden');
  document.getElementById('wmOff').classList.add('active');
  document.getElementById('wmOn').classList.remove('active');
  suppressDirtyTracking=true;pushHistory();suppressDirtyTracking=false;
  if(typeof clearLocalDraft==='function')clearLocalDraft();
  markProjectClean('');
  showToast('تم إعادة التعيين');
};

window.openCrop=function(){
  if(selectedImageIndex<0){showToast('اختر عنصراً أولاً');return;}
  var item=images[selectedImageIndex];
  if(item.type==='video'){showToast('استخدم زر ✂️ على بطاقة الفيديو');return;}
  cropOriginalImage=item.originalImg||item.img;
  document.getElementById('cropOverlay').classList.add('active');
  var canvas=document.getElementById('cropCanvas');
  cropCanvas=canvas;
  var mW=window.innerWidth-40,mH=window.innerHeight*0.6;
  var scale=Math.min(mW/cropOriginalImage.width,mH/cropOriginalImage.height,1);
  cropScale=scale;
  canvas.width=cropOriginalImage.width*scale;
  canvas.height=cropOriginalImage.height*scale;
  var ctx=canvas.getContext('2d');
  ctx.drawImage(cropOriginalImage,0,0,canvas.width,canvas.height);
  initCropRect(canvas);
};

function initCropRect(canvas){
  if(images[selectedImageIndex].crop){
    var c=images[selectedImageIndex].crop;
    cropRect={x:c.x*cropScale,y:c.y*cropScale,w:c.w*cropScale,h:c.h*cropScale};
  } else {
    var s=Math.min(canvas.width,canvas.height)*0.6;
    cropRect={x:(canvas.width-s)/2,y:(canvas.height-s)/2,w:s,h:s};
  }
  renderCrop();setupCropDrag(canvas);
}

function renderCrop(){
  var canvas=cropCanvas,ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(cropOriginalImage,0,0,canvas.width,canvas.height);
  ctx.fillStyle='rgba(0,0,0,0.6)';
  ctx.fillRect(0,0,canvas.width,cropRect.y);
  ctx.fillRect(0,cropRect.y+cropRect.h,canvas.width,canvas.height);
  ctx.fillRect(0,cropRect.y,cropRect.x,cropRect.h);
  ctx.fillRect(cropRect.x+cropRect.w,cropRect.y,canvas.width-cropRect.x-cropRect.w,cropRect.h);
  ctx.strokeStyle='#fff';ctx.lineWidth=3;
  ctx.strokeRect(cropRect.x,cropRect.y,cropRect.w,cropRect.h);
}

function setupCropDrag(canvas){
  var isDragging=false,isResizing=false,rc=null,sx,sy,sr={};
  function gp(e){var r=canvas.getBoundingClientRect();var cx=e.touches?e.touches[0].clientX:e.clientX;var cy=e.touches?e.touches[0].clientY:e.clientY;return{x:(cx-r.left)*(canvas.width/r.width),y:(cy-r.top)*(canvas.height/r.height)};}
  function fc(p){var cs=['tl','tr','bl','br'];var ps=[{x:cropRect.x,y:cropRect.y},{x:cropRect.x+cropRect.w,y:cropRect.y},{x:cropRect.x,y:cropRect.y+cropRect.h},{x:cropRect.x+cropRect.w,y:cropRect.y+cropRect.h}];for(var i=0;i<ps.length;i++){var d=Math.sqrt(Math.pow(p.x-ps[i].x,2)+Math.pow(p.y-ps[i].y,2));if(d<25)return cs[i];}return null;}
  function start(e){e.preventDefault();var p=gp(e);var c=fc(p);if(c){isResizing=true;rc=c;}else if(p.x>=cropRect.x&&p.x<=cropRect.x+cropRect.w&&p.y>=cropRect.y&&p.y<=cropRect.y+cropRect.h){isDragging=true;}else return;sx=p.x;sy=p.y;sr={x:cropRect.x,y:cropRect.y,w:cropRect.w,h:cropRect.h};}
  function move(e){if(!isDragging&&!isResizing)return;e.preventDefault();var p=gp(e);var dx=p.x-sx,dy=p.y-sy;if(isDragging){cropRect.x=Math.max(0,Math.min(canvas.width-cropRect.w,sr.x+dx));cropRect.y=Math.max(0,Math.min(canvas.height-cropRect.h,sr.y+dy));}else if(isResizing){var min=30;var x1=sr.x,y1=sr.y,x2=sr.x+sr.w,y2=sr.y+sr.h;if(rc==='br'){x2=Math.max(x1+min,Math.min(canvas.width,sr.x+sr.w+dx));y2=Math.max(y1+min,Math.min(canvas.height,sr.y+sr.h+dy));}else if(rc==='bl'){x1=Math.max(0,Math.min(x2-min,sr.x+dx));y2=Math.max(y1+min,Math.min(canvas.height,sr.y+sr.h+dy));}else if(rc==='tr'){x2=Math.max(x1+min,Math.min(canvas.width,sr.x+sr.w+dx));y1=Math.max(0,Math.min(y2-min,sr.y+dy));}else if(rc==='tl'){x1=Math.max(0,Math.min(x2-min,sr.x+dx));y1=Math.max(0,Math.min(y2-min,sr.y+dy));}cropRect={x:x1,y:y1,w:x2-x1,h:y2-y1};}renderCrop();}
  function end(){isDragging=false;isResizing=false;rc=null;}
  if(canvas._cc)canvas._cc();
  canvas.addEventListener('mousedown',start);canvas.addEventListener('mousemove',move);canvas.addEventListener('mouseup',end);
  canvas.addEventListener('touchstart',start,{passive:false});canvas.addEventListener('touchmove',move,{passive:false});canvas.addEventListener('touchend',end);
  canvas._cc=function(){canvas.removeEventListener('mousedown',start);canvas.removeEventListener('mousemove',move);canvas.removeEventListener('mouseup',end);canvas.removeEventListener('touchstart',start);canvas.removeEventListener('touchmove',move);canvas.removeEventListener('touchend',end);};
}

window.applyCrop=function(){
  if(!cropRect||selectedImageIndex<0)return;
  var item=images[selectedImageIndex],orig=item.originalImg;
  var rx=cropRect.x/cropScale,ry=cropRect.y/cropScale,rw=cropRect.w/cropScale,rh=cropRect.h/cropScale;
  var tc=document.createElement('canvas');
  tc.width=rw;tc.height=rh;
  var tctx=tc.getContext('2d');
  tctx.drawImage(orig,rx,ry,rw,rh,0,0,rw,rh);
  var ni=new Image();
  ni.onload=function(){
    item.img=ni;item.media=ni;item._croppedImg=ni;item.crop={x:rx,y:ry,w:rw,h:rh};
    renderImagesGrid();updateInfo();closeCrop();redrawStaticPreview();pushHistory();
    showToast('تم قص الصورة');
  };
  ni.src=tc.toDataURL('image/jpeg',0.95);
};

window.closeCrop=function(){
  document.getElementById('cropOverlay').classList.remove('active');
  cropRect=null;cropOriginalImage=null;
};

function renderPositionGrid(gridId,currentVar,onSelect){
  var grid=document.getElementById(gridId);
  if(!grid)return;
  grid.innerHTML='';
  Object.keys(POSITIONS).forEach(function(key){
    var cell=document.createElement('button');
    cell.className='position-cell'+(key===currentVar?' active':'');
    cell.textContent=POSITION_LABELS[key];
    cell.onclick=function(){onSelect(key);};
    grid.appendChild(cell);
  });
}

function onTextPosition(k){currentTextPosition=k;renderPositionGrid('textPositionGrid',k,onTextPosition);}
function onStickerPosition(k){currentStickerPosition=k;renderPositionGrid('stickerPositionGrid',k,onStickerPosition);}
renderPositionGrid('textPositionGrid','mc',onTextPosition);
renderPositionGrid('stickerPositionGrid','mc',onStickerPosition);

(function(){var g=document.getElementById('emojiGrid');EMOJIS.forEach(function(e){var b=document.createElement('button');b.className='emoji-btn';b.textContent=e;b.onclick=function(){addSticker(e);};g.appendChild(b);});})();

document.getElementById('textSize').addEventListener('input',function(){document.getElementById('textSizeLabel').textContent=this.value;});

window.addTextElement=function(){
  var txt=document.getElementById('textContent').value.trim();
  if(!txt){showToast('اكتب نصاً أولاً');return;}
  var pos=POSITIONS[currentTextPosition];
  textElements.push({id:'t'+Date.now(),text:txt,x:pos.x,y:pos.y,size:parseInt(document.getElementById('textSize').value),color:document.getElementById('textColor').value,font:document.getElementById('textFont').value,shadow:document.getElementById('textShadow').checked,rotation:0});
  document.getElementById('textContent').value='';
  renderElementsList();updateInfo();pushHistory();activateCanvasForDrag();
  showToast('تم إضافة النص ✋ اسحبه بالمعاينة');
};

function addSticker(emoji){
  var pos=POSITIONS[currentStickerPosition];
  stickers.push({id:'s'+Date.now(),emoji:emoji,x:pos.x,y:pos.y,size:15,rotation:0});
  renderElementsList();updateInfo();pushHistory();activateCanvasForDrag();
  showToast('تم إضافة الملصق ✋ اسحبه بالمعاينة');
}

var ELEMENT_FONTS=[
  {value:"'Cairo',sans-serif",label:'Cairo'},
  {value:"'Tajawal',sans-serif",label:'Tajawal'},
  {value:"'Amiri',serif",label:'Amiri'},
  {value:"'Reem Kufi',sans-serif",label:'Reem Kufi'},
  {value:"'Lalezar',cursive",label:'Lalezar'},
  {value:'serif',label:'افتراضي'}
];
function renderElementsList(){
  var list=document.getElementById('elementList');
  var empty=document.getElementById('elementsEmpty');
  if(!list)return;
  list.innerHTML='';
  var all=[];
  textElements.forEach(function(t){all.push({type:'text',data:t});});
  stickers.forEach(function(st){all.push({type:'sticker',data:st});});
  if(all.length===0){if(empty)empty.style.display='block';return;}
  if(empty)empty.style.display='none';
  var sceneCount=Math.max(1,getSceneCount());
  all.forEach(function(item){
    var d=item.data;
    var el=document.createElement('div');el.className='element-item';
    var head=document.createElement('div');head.className='element-item-head';
    var pv=document.createElement('div');pv.className='element-item-preview';
    pv.textContent=item.type==='text'?('📝 '+d.text):(d.emoji+' ملصق');
    var acts=document.createElement('div');acts.className='element-actions';
    var copyBtn=document.createElement('button');
    copyBtn.type='button';copyBtn.className='el-copy';copyBtn.textContent='نسخ';
    copyBtn.setAttribute('aria-label','نسخ العنصر');
    copyBtn.onclick=function(){
      var clone=JSON.parse(JSON.stringify(d));
      clone.id=(item.type==='text'?'t':'s')+Date.now();
      clone.x=Math.min(0.95,(clone.x||0.5)+0.05);
      clone.y=Math.min(0.95,(clone.y||0.5)+0.05);
      if(item.type==='text')textElements.push(clone);else stickers.push(clone);
      renderElementsList();updateInfo();pushHistory();activateCanvasForDrag();redrawStaticPreview();
    };
    var delBtn=document.createElement('button');
    delBtn.type='button';delBtn.className='el-del';delBtn.textContent='حذف';
    delBtn.setAttribute('aria-label','حذف العنصر');
    delBtn.onclick=function(){
      if(item.type==='text')textElements=textElements.filter(function(x){return x.id!==d.id;});
      else stickers=stickers.filter(function(x){return x.id!==d.id;});
      renderElementsList();updateInfo();pushHistory();activateCanvasForDrag();redrawStaticPreview();
    };
    acts.appendChild(copyBtn);acts.appendChild(delBtn);
    head.appendChild(pv);head.appendChild(acts);el.appendChild(head);

    var controls=document.createElement('div');controls.className='element-controls';
    function labeled(labelText,control){
      var wrap=document.createElement('label');wrap.className='element-control';
      var span=document.createElement('span');span.textContent=labelText;
      wrap.appendChild(span);wrap.appendChild(control);controls.appendChild(wrap);
      return control;
    }
    function live(control,apply){
      control.addEventListener('input',function(){apply();markProjectDirty();redrawStaticPreview();renderDraggableZones();});
      control.addEventListener('change',function(){apply();pushHistory();redrawStaticPreview();renderDraggableZones();});
    }
    var contentInput=document.createElement('input');
    contentInput.type='text';
    contentInput.value=item.type==='text'?d.text:d.emoji;
    contentInput.setAttribute('aria-label',item.type==='text'?'نص العنصر':'رمز الملصق');
    labeled(item.type==='text'?'النص':'الملصق',contentInput);
    live(contentInput,function(){
      if(item.type==='text'){d.text=contentInput.value;pv.textContent='📝 '+d.text;}
      else{d.emoji=contentInput.value;pv.textContent=d.emoji+' ملصق';}
    });
    var sizeInput=document.createElement('input');
    sizeInput.type='range';sizeInput.min='3';sizeInput.max='30';sizeInput.step='1';
    sizeInput.value=d.size||10;
    labeled('الحجم',sizeInput);
    live(sizeInput,function(){d.size=parseFloat(sizeInput.value);});
    var rotationInput=document.createElement('input');
    rotationInput.type='range';rotationInput.min='-180';rotationInput.max='180';rotationInput.step='1';
    rotationInput.value=d.rotation||0;
    labeled('الدوران',rotationInput);
    live(rotationInput,function(){d.rotation=parseFloat(rotationInput.value);});
    if(item.type==='text'){
      var colorInput=document.createElement('input');
      colorInput.type='color';colorInput.value=d.color||'#ffffff';
      labeled('اللون',colorInput);
      live(colorInput,function(){d.color=colorInput.value;});
    }
    var fontSelect=document.createElement('select');
    ELEMENT_FONTS.forEach(function(f){
      var opt=document.createElement('option');opt.value=f.value;opt.textContent=f.label;fontSelect.appendChild(opt);
    });
    fontSelect.value=d.font||(item.type==='text'?"'Cairo',sans-serif":'serif');
    labeled('الخط',fontSelect);
    live(fontSelect,function(){d.font=fontSelect.value;});
    var sceneSelect=document.createElement('select');
    var allOpt=document.createElement('option');allOpt.value='all';allOpt.textContent='كل المشاهد';sceneSelect.appendChild(allOpt);
    for(var si=0;si<sceneCount;si++){
      var so=document.createElement('option');so.value=String(si);so.textContent='المشهد '+(si+1);sceneSelect.appendChild(so);
    }
    sceneSelect.value=(d.scene===null||d.scene===undefined)?'all':String(d.scene);
    labeled('الظهور',sceneSelect);
    live(sceneSelect,function(){d.scene=sceneSelect.value==='all'?null:parseInt(sceneSelect.value,10);});
    el.appendChild(controls);
    list.appendChild(el);
  });
}
renderElementsList();

window.toggleWatermark=function(on){
  if(on){if(!watermark)watermark={enabled:true,type:'text',text:'@mybrand',color:'#ffffff',size:5,position:'br',opacity:0.7};watermark.enabled=true;document.getElementById('wmOn').classList.add('active');document.getElementById('wmOff').classList.remove('active');document.getElementById('wmContent').classList.remove('section-hidden');}
  else{if(watermark)watermark.enabled=false;document.getElementById('wmOff').classList.add('active');document.getElementById('wmOn').classList.remove('active');document.getElementById('wmContent').classList.add('section-hidden');}
  updateInfo();pushHistory();
};

window.setWmType=function(t){
  if(!watermark)watermark={enabled:true,type:t,position:'br',opacity:0.7};
  watermark.type=t;
  document.getElementById('wmTextBtn').classList.toggle('active',t==='text');
  document.getElementById('wmImageBtn').classList.toggle('active',t==='image');
  document.getElementById('wmTextSection').classList.toggle('section-hidden',t!=='text');
  document.getElementById('wmImageSection').classList.toggle('section-hidden',t!=='image');
};

window.setWmPos=function(pos,btn){
  if(!watermark)watermark={enabled:true,type:'text',position:pos,opacity:0.7};
  watermark.position=pos;
  document.querySelectorAll('[data-wm-pos]').forEach(function(b){b.classList.remove('active');});
  btn.classList.add('active');
};

document.getElementById('wmImageInput').addEventListener('change',async function(e){
  var file=e.target.files[0];e.target.value='';if(!file)return;
  var wmProblem=validateUploadFile(file,'watermark')||await validateUploadSignature(file,'watermark');
  if(wmProblem){showToast(wmProblem);return;}
  var reader=new FileReader();
  reader.onload=function(ev){
    var img=new Image();
    img.onload=function(){
      var ww=img.naturalWidth||img.width,hh=img.naturalHeight||img.height;
      if(!ww||!hh||ww>8192||hh>8192||(ww*hh)>40000000){showToast('أبعاد صورة الشعار أكبر من الحد المسموح؛ صغّرها ثم أعد رفعها');return;}
      if(!watermark)watermark={enabled:true,type:'image',position:'br',opacity:0.7,size:15};
      watermark.img=img;watermark.type='image';delete watermark.imageUrl;window._wmImgCache=img;
      document.getElementById('wmPreviewInfo').classList.remove('section-hidden');
      setWmType('image');updateInfo();pushHistory();
      showToast('تم رفع الشعار');
    };
    img.src=ev.target.result;
  };
  reader.onerror=function(){showToast('تعذر قراءة صورة الشعار');};
  reader.readAsDataURL(file);
});

window.removeWmImage=function(){
  if(watermark){delete watermark.img;delete watermark.imageUrl;}
  window._wmImgCache=null;
  document.getElementById('wmPreviewInfo').classList.add('section-hidden');
  updateInfo();
};

['wmText','wmColor','wmSize','wmOpacity'].forEach(function(id){
  var el=document.getElementById(id);
  if(el)el.addEventListener('input',function(){
    if(!watermark)watermark={enabled:true,type:'text',position:'br',opacity:0.7};
    if(id==='wmText')watermark.text=this.value;
    if(id==='wmColor')watermark.color=this.value;
    if(id==='wmSize')watermark.size=parseInt(this.value);
    if(id==='wmOpacity')watermark.opacity=parseInt(this.value)/100;
    markProjectDirty();
  });
});

(function(){
  var catsBar=document.getElementById('templateCategories');
  catsBar.innerHTML='';
  TEMPLATE_CATEGORIES.forEach(function(cat){
    var btn=document.createElement('button');
    btn.className='tab-btn'+(cat.id==='all'?' active':'');
    btn.innerHTML=cat.emoji+' '+cat.name;
    btn.onclick=function(){
      currentTemplateCategory=cat.id;
      catsBar.querySelectorAll('.tab-btn').forEach(function(b){b.classList.remove('active');});
      btn.classList.add('active');renderTemplates();
    };
    catsBar.appendChild(btn);
  });
  renderTemplates();
})();

function renderTemplates(){
  var g=document.getElementById('templatesGrid');
  g.innerHTML='';
  var filtered=currentTemplateCategory==='all'?TEMPLATES:TEMPLATES.filter(function(t){return t.cat===currentTemplateCategory;});
  filtered.forEach(function(t){
    var card=document.createElement('div');
    card.className='template-card';
    card.innerHTML='<div class="template-emoji">'+t.emoji+'</div><div class="template-name">'+t.name+'</div>';
    card.onclick=function(){applyTemplate(t);};
    g.appendChild(card);
  });
}

async function applyTemplate(t){
  if((textElements.length>0||stickers.length>0)&&!(await appConfirm('تطبيق هذا القالب سيستبدل النصوص والملصقات الحالية. هل تريد المتابعة؟','تطبيق قالب','تطبيق',true)))return;
  currentSize=t.size;currentTransition=t.transition;currentLayout=t.layout;
  images.forEach(function(img){img.animation=t.animation;img.sceneTransition=null;});
  if(t.bg){
    backgroundMode='color';backgroundCustomColor=t.bg;
    document.querySelectorAll('#bgModeOptions .opt-btn').forEach(function(b){b.classList.toggle('active',b.dataset.bgmode==='color');});
    var bgColorInput=document.getElementById('bgCustomColor');if(bgColorInput)bgColorInput.value=t.bg;
  }
  document.querySelectorAll('#sizeOptions .opt-btn').forEach(function(b){b.classList.toggle('active',b.dataset.size===currentSize);});
  document.querySelectorAll('#transitionOptions .opt-btn').forEach(function(b){b.classList.toggle('active',b.dataset.transition===currentTransition);});
  stickers=[];textElements=[];
  if(t.sticker){
    var sp=POSITIONS[t.stickerPos||'tc']||POSITIONS['tc'];
    stickers.push({id:'s'+Date.now(),emoji:t.sticker,x:sp.x,y:sp.y,size:18,rotation:0});
  }
  if(t.text){
    var tp=POSITIONS['mc'];
    textElements.push({id:'t'+Date.now(),text:t.text,x:tp.x,y:tp.y,size:10,color:t.textColor||'#ffffff',font:"'Cairo',sans-serif",shadow:true,rotation:0});
    var txtArea=document.getElementById('textContent');if(txtArea)txtArea.value=t.text;
    var colorInput=document.getElementById('textColor');if(colorInput&&t.textColor)colorInput.value=t.textColor;
  }
  renderImagesGrid();renderLayouts();renderElementsList();updateInfo();pushHistory();activateCanvasForDrag();
  showToast('تم تطبيق قالب: '+t.name);
}

window.switchAudioTab=function(tab,btn){
  document.querySelectorAll('.audio-tab').forEach(function(b){b.classList.remove('active');});
  btn.classList.add('active');
  document.querySelectorAll('#audioTab-record,#audioTab-upload,#audioTab-music').forEach(function(el){el.classList.add('section-hidden');});
  document.getElementById('audioTab-'+tab).classList.remove('section-hidden');
};

window.toggleRecording=function(){
  if(mediaRecorder&&mediaRecorder.state==='recording')stopRecording();
  else startRecording();
};

function startRecording(){
  navigator.mediaDevices.getUserMedia({audio:true}).then(function(stream){
    recordingStream=stream;
    var mt='audio/webm;codecs=opus';
    if(!MediaRecorder.isTypeSupported(mt))mt='audio/webm';
    if(!MediaRecorder.isTypeSupported(mt))mt='';
    var opts=mt?{mimeType:mt}:{};
    mediaRecorder=new MediaRecorder(stream,opts);
    audioChunks=[];
    mediaRecorder.ondataavailable=function(e){if(e.data.size>0)audioChunks.push(e.data);};
    mediaRecorder.onstop=function(){
      recordedAudioBlob=new Blob(audioChunks,{type:'audio/webm'});
      var url=URL.createObjectURL(recordedAudioBlob);
      document.getElementById('recordAudio').src=url;
      document.getElementById('recordPlayer').classList.add('active');
      document.getElementById('recordActions').classList.remove('section-hidden');
      document.getElementById('recorderStatus').textContent='التسجيل جاهز';
      if(recordingStream)recordingStream.getTracks().forEach(function(t){t.stop();});
    };
    mediaRecorder.start();
    recordingStartTime=Date.now();
    document.getElementById('recorderDot').classList.add('recording');
    document.getElementById('recorderStatus').textContent='جاري التسجيل';
    document.getElementById('recordBtn').textContent='إيقاف التسجيل';
    document.getElementById('recordBtn').classList.remove('record');
    document.getElementById('recordBtn').classList.add('stop');
    recordingTimerInterval=setInterval(updateTimer,100);
  }).catch(function(err){console.error(err);showToast('لم يتم السماح للميكروفون');});
}

function stopRecording(){
  if(mediaRecorder&&mediaRecorder.state==='recording')mediaRecorder.stop();
  if(recordingTimerInterval){clearInterval(recordingTimerInterval);recordingTimerInterval=null;}
  document.getElementById('recorderDot').classList.remove('recording');
  document.getElementById('recordBtn').textContent='بدء التسجيل';
  document.getElementById('recordBtn').classList.remove('stop');
  document.getElementById('recordBtn').classList.add('record');
}

function updateTimer(){
  var el=Math.floor((Date.now()-recordingStartTime)/1000);
  var m=Math.floor(el/60).toString().padStart(2,'0');
  var s=(el%60).toString().padStart(2,'0');
  document.getElementById('recorderTimer').textContent=m+':'+s;
}

window.useRecording=function(){if(!recordedAudioBlob)return;selectedAudio='record';updateInfo();pushHistory();showToast('سيتم استخدام التسجيل');};

window.deleteRecording=function(){
  recordedAudioBlob=null;selectedAudio=null;delete lastLoadedAudioUrls.record;
  document.getElementById('recordPlayer').classList.remove('active');
  document.getElementById('recordActions').classList.add('section-hidden');
  document.getElementById('recorderStatus').textContent='جاهز للتسجيل';
  document.getElementById('recorderTimer').textContent='00:00';
  document.getElementById('recordAudio').src='';
  updateInfo();pushHistory();showToast('تم حذف التسجيل');
};

document.getElementById('audioInput').addEventListener('change',async function(e){
  var f=e.target.files[0];e.target.value='';if(!f)return;
  var problem=validateUploadFile(f,'audio')||await validateUploadSignature(f,'audio');
  if(problem){showToast(problem);return;}
  audioUpload=f;selectedAudio='upload';
  document.getElementById('audioUploadName').textContent=f.name;
  document.getElementById('audioUploadInfo').classList.remove('section-hidden');
  updateInfo();pushHistory();showToast('تم رفع الملف');
});

window.removeAudioUpload=function(){
  audioUpload=null;delete lastLoadedAudioUrls.upload;if(selectedAudio==='upload')selectedAudio=null;
  document.getElementById('audioUploadInfo').classList.add('section-hidden');
  document.getElementById('audioInput').value='';
  updateInfo();pushHistory();
};

document.getElementById('musicInput').addEventListener('change',async function(e){
  var f=e.target.files[0];e.target.value='';if(!f)return;
  var problem=validateUploadFile(f,'audio')||await validateUploadSignature(f,'audio');
  if(problem){showToast(problem);return;}
  musicFile=f;
  document.getElementById('musicName').textContent=f.name;
  document.getElementById('musicInfo').classList.remove('section-hidden');
  updateInfo();pushHistory();showToast('تم رفع الموسيقى');
});

window.removeMusic=function(){
  musicFile=null;delete lastLoadedAudioUrls.music;
  document.getElementById('musicInfo').classList.add('section-hidden');
  document.getElementById('musicInput').value='';
  updateInfo();pushHistory();
};

var lastExportedFile=null;
// جلب وسائط محفوظة بحدود صارمة: مضيف Supabase هذا فقط (أو Data URL
// محدود)، حد حجم يُفحص من Content-Length وأثناء البث فلا يدخل
// تنزيل ضخم للذاكرة، نوع محتوى متوافق مع النوع المطلوب، ومهلة
// وإلغاء فعلي عبر AbortController مرتبط برمز العملية.
async function fetchBlobFromSavedUrl(url,opts){
  opts=opts||{};
  var kind=opts.kind||'audio';
  var limit=opts.maxBytes||mediaKindLimit(kind);
  var timeoutMs=opts.timeoutMs||40000;
  var op=opts.operation||null;
  throwIfCancelled(op);
  var safe=fetchableSavedUrl(url,kind);
  if(!safe){
    var blocked=new Error('رابط الوسائط محظور: ليس من تخزين ريشة أو أكبر من حد '+formatBytes(limit));
    blocked.noRetry=true;throw blocked;
  }
  if(safe.indexOf('data:')===0){
    if(dataUrlApproxBytes(safe)>limit){
      var preErr=new Error('حجم الملف أكبر من حد '+formatBytes(limit));preErr.noRetry=true;throw preErr;
    }
    var dataRes=await fetch(safe,{redirect:'error'});
    var dataBlob=await dataRes.blob();
    throwIfCancelled(op);
    if(dataBlob.size>limit){var de=new Error('حجم الملف أكبر من حد '+formatBytes(limit));de.noRetry=true;throw de;}
    return dataBlob;
  }
  var controller=(typeof AbortController!=='undefined')?new AbortController():null;
  var timedOut=false;
  var timer=null;
  if(controller){
    if(op&&op.abortControllers)op.abortControllers.push(controller);
    timer=setTimeout(function(){timedOut=true;try{controller.abort();}catch(e){}},timeoutMs);
  }
  try{
    // redirect:'error': إعادة توجيه من مسار التخزين لأي مضيف آخر
    // تُفشل الجلب بدل تتبّعها خارج تخزين ريشة.
    var fetchOpts={redirect:'error'};
    if(controller)fetchOpts.signal=controller.signal;
    var res=await fetch(safe,fetchOpts);
    throwIfCancelled(op);
    if(!res.ok){
      var httpErr=new Error('HTTP '+res.status);
      if(res.status>=400&&res.status<500)httpErr.noRetry=true;
      throw httpErr;
    }
    var ctype=((res.headers&&res.headers.get('content-type'))||'').split(';')[0].trim().toLowerCase();
    var family=kind==='image'||kind==='watermark'?'image/':(kind==='video'?'video/':'audio/');
    // octet-stream/فارغ قد يكون ملفًا قديمًا مخزنًا بلا نوع؛ يُقبل
    // ويُفحص توقيعه عند إعادة الرفع. نوع غريب صريح يُرفض.
    if(ctype&&ctype!=='application/octet-stream'&&ctype.indexOf(family)!==0){
      var typeErr=new Error('نوع الملف المجلوب ('+ctype+') لا يطابق '+kind);
      typeErr.noRetry=true;throw typeErr;
    }
    var declared=parseInt((res.headers&&res.headers.get('content-length'))||'',10);
    if(isFinite(declared)&&declared>limit){
      if(controller)try{controller.abort();}catch(e){}
      var sizeErr=new Error('حجم الملف '+formatBytes(declared)+' أكبر من حد '+formatBytes(limit));
      sizeErr.noRetry=true;throw sizeErr;
    }
    if(res.body&&typeof res.body.getReader==='function'){
      var reader=res.body.getReader();
      var chunks=[];var total=0;
      while(true){
        var part=await reader.read();
        throwIfCancelled(op);
        if(part.done)break;
        total+=part.value?part.value.byteLength:0;
        if(total>limit){
          try{await reader.cancel();}catch(e){}
          if(controller)try{controller.abort();}catch(e){}
          var overErr=new Error('حجم الملف أكبر من حد '+formatBytes(limit)+'؛ أُوقف الجلب');
          overErr.noRetry=true;throw overErr;
        }
        if(part.value)chunks.push(part.value);
      }
      return new Blob(chunks,{type:ctype||'application/octet-stream'});
    }
    var blob=await res.blob();
    throwIfCancelled(op);
    if(blob.size>limit){var be=new Error('حجم الملف أكبر من حد '+formatBytes(limit));be.noRetry=true;throw be;}
    return blob;
  }catch(e){
    if(isOperationCancelled(op))throw cancelError();
    if(timedOut){var te=new Error('انتهت مهلة جلب الملف');te.code='FETCH_TIMEOUT';throw te;}
    throw e;
  }finally{
    if(timer)clearTimeout(timer);
    if(controller&&op&&op.abortControllers){
      var idx=op.abortControllers.indexOf(controller);
      if(idx>=0)op.abortControllers.splice(idx,1);
    }
  }
}
var _exportLockedEls=[];
function lockEditingDuringExport(lock){
  if(lock){
    _exportLockedEls=[];
    document.querySelectorAll('#appRoot button,#appRoot input,#appRoot select,#appRoot textarea').forEach(function(el){
      if(el.id==='cancelExportBtn')return;
      if(!el.disabled){el.disabled=true;_exportLockedEls.push(el);}
    });
    document.body.classList.add('exporting');
  } else {
    _exportLockedEls.forEach(function(el){el.disabled=false;});
    _exportLockedEls=[];
    document.body.classList.remove('exporting');
  }
}
var sharedExportAudioContext=null;
var exportCancelRequested=false;
window.cancelExport=function(reason){
  if(!isExporting)return;
  exportCancelRequested=true;
  if(window._activeExportCancel)window._activeExportCancel(reason||'تم إلغاء التصدير');
};
window.exportVideo=async function(){
  if(images.length===0||isExporting)return;
  // مشروع محفوظ أعيد فتحه: اجلب الصوت/الموسيقى من الروابط المحفوظة
  // عند التصدير إن لم تكن الملفات المحلية موجودة، وحذّر قبل أي صمت.
  var savedVoiceUrl=selectedAudio==='record'?lastLoadedAudioUrls.record:(selectedAudio==='upload'?lastLoadedAudioUrls.upload:null);
  var localVoice=selectedAudio==='record'?recordedAudioBlob:(selectedAudio==='upload'?audioUpload:null);
  var missing=[];
  if(selectedAudio&&!localVoice&&savedVoiceUrl){
    try{
      var fetchedVoice=await fetchBlobFromSavedUrl(savedVoiceUrl,{kind:'audio'});
      if(selectedAudio==='record')recordedAudioBlob=fetchedVoice;else audioUpload=fetchedVoice;
    }catch(e){missing.push('الصوت المختار');}
  } else if(selectedAudio&&!localVoice&&!savedVoiceUrl)missing.push('الصوت المختار');
  if(!musicFile&&lastLoadedAudioUrls.music){
    try{musicFile=await fetchBlobFromSavedUrl(lastLoadedAudioUrls.music,{kind:'audio'});}
    catch(e){missing.push('الموسيقى');}
  }
  if(missing.length){
    var proceed=await appConfirm('تعذّر جلب '+missing.join(' و')+' من الرابط المحفوظ. التصدير الآن سيكون دونها. هل تريد المتابعة؟','تنبيه صوت التصدير','تصدير دونها',true);
    if(!proceed)return;
  }
  isExporting=true;exportCancelRequested=false;
  stopPreviewAudio();
  var pc=document.getElementById('progressContainer');
  var pf=document.getElementById('progressFill');
  var pt=document.getElementById('progressText');
  var eb=document.getElementById('exportBtn');
  var pb=document.getElementById('previewBtn');
  var cancelBtn=document.getElementById('cancelExportBtn');
  pc.classList.add('active');isPreviewing=false;setButtonLabel(pb,'معاينة');lockEditingDuringExport(true);
  if(cancelBtn)cancelBtn.classList.remove('section-hidden');
  trackEvent('montage-تصدير');
  var sz=currentSize.split('x'),w=parseInt(sz[0]),h=parseInt(sz[1]);
  var selectedBitrate=BITRATE_MAP[exportQuality]||8000000;
  var ec=document.createElement('canvas');ec.width=w;ec.height=h;
  var ctx=ec.getContext('2d');
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  var stream=ec.captureStream(30);
  var ac=null,as=[],aft=null;
  var audioWarnings=[];
  var rec=null,chunks=[],fileExt='webm',isMP4=false,finished=false;
  if(selectedAudio==='record'&&recordedAudioBlob)aft=recordedAudioBlob;
  else if(selectedAudio==='upload'&&audioUpload)aft=audioUpload;
  var hasVideoAudio=images.some(function(it){return it.type==='video';});

  function cleanup(cancelled,reason){
    if(finished)return;
    finished=true;
    document.removeEventListener('visibilitychange',onVisibility);
    window._activeExportCancel=null;
    images.forEach(function(it){if(it.type==='video'&&it.media){try{it.media.pause();it.media.muted=true;it.media.playbackRate=1;}catch(e){}}});
    as.forEach(function(src){try{src.stop();}catch(e){}});
    // مصدر صوت كل فيديو موصول بمخرجات السماعة أيضًا، ولا نعلّق
    // السياق المشترك، حتى لا يختفي صوت المعاينة بعد التصدير.
    images.forEach(function(it){
      if(it._audioDestGain){try{it._audioDestGain.gain.value=1;}catch(e){}}
    });
    if(ac&&ac.state==='suspended'){var rp=ac.resume();if(rp&&rp.catch)rp.catch(function(){});}
    pc.classList.remove('active');lockEditingDuringExport(false);isExporting=false;
    if(cancelBtn)cancelBtn.classList.add('section-hidden');
    if(cancelled)showToast(reason||'تم إلغاء التصدير');
  }
  function onVisibility(){
    if(document.hidden&&isExporting){
      window.cancelExport('أُوقف التصدير لأن التبويب أُخفي؛ أبقِ الصفحة ظاهرة أثناء التصدير');
    }
  }
  document.addEventListener('visibilitychange',onVisibility);
  window._activeExportCancel=function(reason){
    exportCancelRequested=true;
    if(rec&&rec.state==='recording'){try{rec.stop();}catch(e){cleanup(true,reason);}}
    else cleanup(true,reason);
    window._exportCancelReason=reason;
  };

  var sa=Promise.resolve();
  if(aft||musicFile||hasVideoAudio){
    sa=(async function(){
      if(!sharedExportAudioContext||sharedExportAudioContext.state==='closed'){
        sharedExportAudioContext=new (window.AudioContext||window.webkitAudioContext)();
      }
      ac=sharedExportAudioContext;
      if(ac.state==='suspended')await ac.resume();
      var ad=ac.createMediaStreamDestination();
      var ps=[];
      function addBufferSource(file,loop,volume,label){
        return file.arrayBuffer()
          .then(function(b){return ac.decodeAudioData(b);})
          .then(function(ab){
            var src=ac.createBufferSource();src.buffer=ab;src.loop=loop;
            if(volume!==1){var g=ac.createGain();g.gain.value=volume;src.connect(g);g.connect(ad);}
            else src.connect(ad);
            as.push(src);
          })
          .catch(function(err){
            console.warn('تعذّر فك '+label,err);
            audioWarnings.push(label);
          });
      }
      var exportVolumes=normalizeAudioVolumes(audioVolumes);
      if(aft)ps.push(addBufferSource(aft,false,exportVolumes.voice,'ملف الصوت'));
      if(musicFile)ps.push(addBufferSource(musicFile,true,effectiveMusicVolume(!!aft,exportVolumes),'الموسيقى'));
      return Promise.all(ps).then(function(){
        images.forEach(function(it){
          if(it.type==='video'&&it.media){
            try{
              it.media.muted=false;it.media.volume=1;
              if(!it._audioSource){
                it._audioSource=ac.createMediaElementSource(it.media);
                it._audioSourceContext=ac;
              }
              if(it._audioSourceContext===ac){
                if(!it._audioDestGain){
                  it._audioDestGain=ac.createGain();
                  it._audioSource.connect(it._audioDestGain);
                  it._audioDestGain.connect(ac.destination);
                }
                // صامت للسماعة أثناء التصدير، ويعود في cleanup.
                it._audioDestGain.gain.value=0;
                // مستوى صوت الفيديو عبر Gain خاص بالتصدير، مع فك أي
                // توصيل مباشر قديم حتى لا يمر الصوت مرتين.
                if(!it._audioExportGain){
                  it._audioExportGain=ac.createGain();
                  it._audioSource.connect(it._audioExportGain);
                }
                it._audioExportGain.gain.value=normalizeAudioVolumes(audioVolumes).video;
                try{it._audioSource.disconnect(ad);}catch(e){}
                try{it._audioExportGain.disconnect();}catch(e){}
                it._audioExportGain.connect(ad);
              } else if(it.media.captureStream){
                // مصدر قديم مرتبط بسياق آخر: نلتقط مسار الصوت مباشرة
                it.media.volume=normalizeAudioVolumes(audioVolumes).video;
                var cs=it.media.captureStream();
                cs.getAudioTracks().forEach(function(t){stream.addTrack(t);});
              }
            } catch(e){console.warn('صوت فيديو غير متاح للتصدير',e);}
          }
        });
        ad.stream.getAudioTracks().forEach(function(t){stream.addTrack(t);});
      });
    })();
  }
  sa.then(function(){
    if(exportCancelRequested){cleanup(true,window._exportCancelReason);return;}
    var mt='video/mp4;codecs=avc1.42E01E,mp4a.40.2';
    if(!MediaRecorder.isTypeSupported(mt))mt='video/mp4;codecs=avc1';
    if(!MediaRecorder.isTypeSupported(mt))mt='video/mp4';
    if(!MediaRecorder.isTypeSupported(mt))mt='video/webm;codecs=h264';
    if(!MediaRecorder.isTypeSupported(mt))mt='video/webm;codecs=vp9';
    if(!MediaRecorder.isTypeSupported(mt))mt='video/webm;codecs=vp8';
    if(!MediaRecorder.isTypeSupported(mt))mt='video/webm';
    isMP4=mt.indexOf('mp4')>-1;
    fileExt=isMP4?'mp4':'webm';
    rec=new MediaRecorder(stream,{mimeType:mt,videoBitsPerSecond:selectedBitrate});
    chunks=[];
    rec.ondataavailable=function(e){if(e.data.size>0)chunks.push(e.data);};
    rec.onstop=function(){
      if(exportCancelRequested){cleanup(true,window._exportCancelReason);return;}
      var outType=isMP4?'video/mp4':'video/webm';
      var blob=new Blob(chunks,{type:outType});
      var fileName='resha-montage-'+Date.now()+'.'+fileExt;
      try{lastExportedFile=new File([blob],fileName,{type:outType});}
      catch(e){lastExportedFile=null;}
      var url=URL.createObjectURL(blob);
      var link=document.createElement('a');
      link.href=url;
      link.download=fileName;
      link.style.display='none';
      document.body.appendChild(link);
      link.click();
      setTimeout(function(){if(link.parentNode)document.body.removeChild(link);URL.revokeObjectURL(url);},30000);
      cleanup(false);
      document.getElementById('shareRow').classList.remove('section-hidden');
      if(audioWarnings.length)showToast('✅ تم التصدير دون '+audioWarnings.join(' و')+' لتعذّر قراءته');
      else showToast('✅ تم التصدير — الفيديو في مجلد التنزيلات');
    };
    rec.start();
    as.forEach(function(src){try{src.start(0);}catch(e){}});
    var l=LAYOUTS.find(function(x){return x.id===currentLayout;});
    var ip=l?l.cells.length:1;
    var ts=Math.ceil(images.length/ip);
    var cs=0;
    var totalExportDuration=getTotalDuration()||1;
    var fst=performance.now();
    var lastExpScene=-1;
    function playSceneVideosForExport(sceneIdx){
      if(lastExpScene===sceneIdx)return;
      lastExpScene=sceneIdx;
      var si=sceneIdx*ip;
      images.forEach(function(it){if(it.type==='video'&&it.media){try{it.media.pause();}catch(e){}}});
      for(var k=0;k<ip;k++){
        var idx=si+k;
        if(idx>=images.length)break;
        var it=images[idx];
        if(it&&it.type==='video'&&it.media){
          try{
            var startT=it.trim?it.trim.start:0;
            it.media.currentTime=startT;
            it.media.playbackRate=getPlaybackRate(it);
            var pr=it.media.play();
            if(pr&&pr.catch)pr.catch(function(){});
          } catch(e){}
        }
      }
    }
    playSceneVideosForExport(0);
    function rf(){
      if(exportCancelRequested)return;
      var now=performance.now();
      var d=getSceneDuration(cs);
      var el=(now-fst)/1000,p=el/d;
      ctx.clearRect(0,0,w,h);
      var si=cs*ip;
      var td=transitionDurationSec(d);
      var exportTrans=getSceneTransition(cs);
      if(exportTrans!=='none'&&cs<ts-1&&el>d-td){var tp=Math.min(1,(el-(d-td))/td);var ns=(cs+1)*ip;drawTransition(ctx,si,ns,w,h,tp,exportTrans);}
      else{drawLayout(ctx,si,w,h,1,p);}
      drawOverlays(ctx,w,h,cs);
      if(p>=1){
        cs++;fst=now;
        if(cs>=ts){images.forEach(function(it){if(it.type==='video'&&it.media){try{it.media.pause();}catch(e){}}});rec.stop();return;}
        else{playSceneVideosForExport(cs);}
      }
      var elapsedBefore=0;for(var q=0;q<cs;q++)elapsedBefore+=getSceneDuration(q);
      var tpr=Math.min(1,(elapsedBefore+Math.min(el,d))/totalExportDuration);
      pf.style.width=(tpr*100)+'%';
      pt.textContent='جاري التصدير '+Math.round(tpr*100)+'% ('+fileExt+' • '+QUALITY_LABELS[exportQuality]+') — أبقِ الصفحة ظاهرة';
      requestAnimationFrame(rf);
    }
    rf();
  }).catch(function(err){
    console.error('خطأ:',err);
    if(!exportCancelRequested)showToast('حدث خطأ أثناء التصدير');
    cleanup(exportCancelRequested,window._exportCancelReason);
  });
};

function getShareText(){return 'شاهد الفيديو الذي أنشأته من موقع ريشة 🎬';}
function getShareUrl(){return window.location.origin+window.location.pathname;}

window.shareExportedFile=async function(){
  if(!lastExportedFile){showToast('صدّر الفيديو أولاً ثم شارك ملفه');return;}
  var file=lastExportedFile;
  if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){
    try{
      await navigator.share({files:[file],title:'ريشة',text:getShareText()});
      return;
    }catch(err){
      if(err&&err.name==='AbortError')return;
      console.warn('فشلت مشاركة الملف',err);
    }
  }
  // بديل صادق: تنزيل الملف نفسه بدل مشاركة رابط الصفحة على أنه الفيديو
  var url=URL.createObjectURL(file);
  var link=document.createElement('a');
  link.href=url;link.download=file.name;
  document.body.appendChild(link);link.click();
  setTimeout(function(){if(link.parentNode)document.body.removeChild(link);URL.revokeObjectURL(url);},5000);
  showToast('مشاركة الملف غير مدعومة هنا؛ نزّلت الفيديو لتشاركه يدويًا');
};
// أزرار الشبكات تشارك رابط الصفحة، لا ملف الفيديو؛ زر «مشاركة الملف» للملف نفسه.
window.shareWhatsApp=function(){window.open('https://wa.me/?text='+encodeURIComponent(getShareText()+' '+getShareUrl()),'_blank');};
window.shareTwitter=function(){window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent(getShareText())+'&url='+encodeURIComponent(getShareUrl()),'_blank');};
window.shareTelegram=function(){window.open('https://t.me/share/url?url='+encodeURIComponent(getShareUrl())+'&text='+encodeURIComponent(getShareText()),'_blank');};
window.copyShareLink=function(){
  var url=getShareUrl();
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(url).then(function(){showToast('✅ تم نسخ رابط الصفحة');}).catch(function(){showToast('تعذّر النسخ');});
  } else {
    var ta=document.createElement('textarea');ta.value=url;document.body.appendChild(ta);ta.select();
    try{document.execCommand('copy');showToast('✅ تم نسخ رابط الصفحة');}catch(e){showToast('تعذّر النسخ');}
    document.body.removeChild(ta);
  }
};

// ============ STORAGE PATHS (منقولة من إصلاح surah PR #1) ============
// __PURE_START__
// استخراج مسار ملف داخل حاوية Storage من رابط عام أو موقّع.
// يعيد null لأي رابط خارجي أو مسار مشبوه (../ أو فراغات).
function storagePathFromUrl(url,bucket){
  if(typeof url!=='string')return null;
  bucket=bucket||'audio';
  var value=url.trim();
  var pathname=null;
  if(/^https:\/\//i.test(value)){
    // رابط على مضيف/منفذ/مسار غريب يحمل شكل مسار التخزين لا يُعد
    // مسارًا عندنا.
    if(typeof SUPABASE_URL!=='undefined'&&!isSupabaseStorageUrl(value))return null;
    try{pathname=new URL(value).pathname;}catch(e){return null;}
  }else if(value.indexOf('/storage/v1/object/')===0){
    pathname=value.split(/[?#]/)[0];
  }else return null;
  var prefix='/storage/v1/object/';
  var rest=pathname.indexOf(prefix)===0?pathname.slice(prefix.length):null;
  if(!rest)return null;
  var m=rest.match(new RegExp('^(?:public|sign)/'+bucket+'/(.+)$'));
  if(!m)return null;
  var path;
  try{path=decodeURIComponent(m[1]);}catch(e){return null;}
  if(!path||path.length>512||path.charAt(0)==='/'||path.indexOf('\\')>-1||/[\s\u0000-\u001f]/.test(path))return null;
  var segments=path.split('/');
  for(var si=0;si<segments.length;si++){
    if(!segments[si]||segments[si]==='.'||segments[si]==='..')return null;
  }
  return path;
}
// جمع مسارات ملفات مشروع من بياناته (روابط قديمة أو storagePaths)،
// مقيدة بملكية صاحب المشروع حتى لا يُحذف ملف مستخدم آخر.
function collectProjectStoragePaths(data,ownerId){
  var found={},out=[];
  function add(path){
    if(!path||typeof path!=='string')return;
    if(ownerId&&path.indexOf(ownerId+'/')!==0)return;
    if(path.indexOf('..')>-1)return;
    if(!found[path]){found[path]=true;out.push(path);}
  }
  function addUrl(url){add(storagePathFromUrl(url,'audio'));}
  if(!data||typeof data!=='object')return out;
  var sp=data.storagePaths||{};
  // يشمل storagePaths.image صراحة (جرد حذف مشروع/حساب) سواء كان
  // كائنًا مفهرسًا أو مصفوفة.
  ['audio','video','image'].forEach(function(k){
    var group=sp[k]||{};
    if(Array.isArray(group)){group.forEach(function(v){add(v);});return;}
    if(typeof group==='string'){add(group);return;}
    Object.keys(group).forEach(function(key){add(group[key]);});
  });
  add(sp.watermark);
  var au=data.audioUrls||{};
  Object.keys(au).forEach(function(k){addUrl(au[k]);});
  var vu=data.videoUrls||{};
  Object.keys(vu).forEach(function(k){addUrl(vu[k]);});
  if(data.watermark)addUrl(data.watermark.imageUrl);
  (Array.isArray(data.images)?data.images:[]).forEach(function(im){
    if(!im)return;
    add(im.storagePath);
    addUrl(im.src);
  });
  return out;
}
// مسارات قديمة لم تعد مرتبطة بعد تحديث ناجح: القديم ناقص الجديد،
// مقيدة بملكية صاحب المشروع حتى لا يُحذف ملف مشروع/مستخدم آخر.
function staleStoragePaths(oldPaths,newPaths,ownerId){
  var keep={};
  (newPaths||[]).forEach(function(x){keep[x]=true;});
  var seen={},out=[];
  (oldPaths||[]).forEach(function(x){
    if(!x||keep[x]||seen[x])return;
    if(ownerId&&x.indexOf(ownerId+'/')!==0)return;
    if(x.indexOf('..')>-1)return;
    seen[x]=true;out.push(x);
  });
  return out;
}
// __PURE_END__

// حذف مجموعة مسارات من Storage مع تحقق من العدد المحذوف فعليًا.
async function removeStoragePaths(paths){
  var unique=Array.from(new Set((paths||[]).filter(Boolean)));
  if(!unique.length)return {removed:0,failed:[]};
  var removedNames={};
  for(var i=0;i<unique.length;i+=100){
    var chunk=unique.slice(i,i+100);
    var r=await sb.storage.from('audio').remove(chunk);
    if(r.error)throw r.error;
    (r.data||[]).forEach(function(f){if(f&&f.name)removedNames[f.name]=true;});
  }
  var failed=unique.filter(function(x){return !removedNames[x];});
  return {removed:unique.length-failed.length,failed:failed};
}

// حل رابط ملف محفوظ: نفضّل رابطًا موقّعًا قصير العمر متى عرفنا
// المسار، ونسقط للرابط العام القديم عند أي فشل حتى لا تنكسر
// المشاريع المحفوظة قبل ترحيل الحاوية الخاصة.
async function resolveStorageUrl(url,path){
  var p=path||storagePathFromUrl(url,'audio');
  if(p&&typeof sb!=='undefined'&&sb&&sb.storage){
    try{
      var r=await sb.storage.from('audio').createSignedUrl(p,3600);
      if(!r.error&&r.data&&r.data.signedUrl&&isSupabaseStorageUrl(r.data.signedUrl))return r.data.signedUrl;
    }catch(e){/* نسقط للرابط القديم إن كان من مضيفنا */}
  }
  // لا سقوط لرابط خارجي أبدًا؛ فراغ يعني فشلًا صريحًا عند المستدعي.
  if(typeof url==='string'&&(isSupabaseStorageUrl(url)||url.indexOf('data:')===0))return url;
  return '';
}
// رابط عام من مسار معروف، لاستبدال رابط خارجي/منتهٍ بمسار مملوك.
function publicStorageUrl(path){
  if(!path||typeof sb==='undefined'||!sb.storage)return '';
  try{return sb.storage.from('audio').getPublicUrl(path).data.publicUrl||'';}catch(e){return '';}
}
// أول مسار مملوك للمستخدم من مرشحين (مسار محفوظ أو مستخرج من رابط).
function ownedStoragePath(ownerId){
  if(!ownerId)return null;
  for(var i=1;i<arguments.length;i++){
    var cand=arguments[i];
    if(typeof cand==='string'&&cand.indexOf(ownerId+'/')===0&&cand.indexOf('..')<0)return cand;
  }
  return null;
}
// رابط يُبقى فقط إن طابق مساره المستخرج المسار المملوك نفسه؛
// رابط غريب/لغيره بجانب مسار مملوك يُستبدل برابط المسار المملوك
// ولا يُحفظ ولا يُشغَّل كما هو.
function matchedOwnedUrl(url,ownedPath,kind){
  if(!ownedPath)return '';
  if(typeof url==='string'&&url.indexOf('data:')!==0&&
     storagePathFromUrl(url,'audio')===ownedPath&&fetchableSavedUrl(url,kind)){
    return url.trim();
  }
  return publicStorageUrl(ownedPath);
}
function urlMatchesOwnedPath(url,ownedPath){
  return !!ownedPath&&typeof url==='string'&&storagePathFromUrl(url,'audio')===ownedPath;
}
// نفس الرفع لكن يعيد المسار بجانب الرابط لحفظه في بيانات المشروع.
async function uploadFileToStorageWithPath(fileOrBlob,prefix,kind,expectedUserId){
  var url=await uploadFileToStorage(fileOrBlob,prefix,kind,expectedUserId);
  return {url:url,path:storagePathFromUrl(url,'audio')};
}
// جلب Blob مع إعادة محاولة واحدة بعد فشل عابر فقط؛ الحظر والحجم
// والنوع و4xx والإلغاء لا تُعاد محاولتها.
async function fetchBlobWithRetry(url,label,kind,operation,maxBytes){
  var lastErr=null;
  for(var attempt=0;attempt<2;attempt++){
    throwIfCancelled(operation||null);
    try{return await fetchBlobFromSavedUrl(url,{kind:kind||'audio',operation:operation||null,maxBytes:maxBytes||undefined});}
    catch(e){
      if(isCancelError(e)||isOperationCancelled(operation||null))throw cancelError();
      lastErr=e;
      if(e&&e.noRetry)break;
    }
  }
  throw lastErr||new Error('تعذر جلب '+(label||'الملف'));
}

async function uploadFileToStorage(fileOrBlob,prefix,kind,expectedUserId){
  if(!fileOrBlob)return null;
  // حدّ ونوع بحسب مسار الرفع نفسه، لا حد الفيديو لكل الأنواع.
  kind=kind||(prefix==='wm'?'watermark':(String(prefix).indexOf('video')===0?'video':(String(prefix).indexOf('image')===0?'image':'audio')));
  var problem=validateUploadFile(fileOrBlob,kind);
  if(problem)throw new Error(problem);
  var sigProblem=await validateUploadSignature(fileOrBlob,kind);
  if(sigProblem)throw new Error(sigProblem);
  var extByMime={'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','audio/mpeg':'mp3','audio/wav':'wav','audio/x-wav':'wav','audio/ogg':'ogg','audio/mp4':'m4a','audio/x-m4a':'m4a','audio/webm':'webm','audio/aac':'aac'};
  var ext=extByMime[(fileOrBlob.type||'').split(';')[0].trim().toLowerCase()]||'bin';
  if(expectedUserId&&(!currentUser||currentUser.id!==expectedUserId)){
    throw new Error('تبدّل المستخدم أثناء الحفظ؛ أُوقف الرفع حتى لا يُرفع تحت حساب آخر');
  }
  var fn=(expectedUserId||currentUser.id)+'/'+prefix+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,10)+'.'+ext;
  var r=await sb.storage.from('audio').upload(fn,fileOrBlob,{contentType:fileOrBlob.type||'application/octet-stream',upsert:false});
  if(r.error)throw r.error;
  return sb.storage.from('audio').getPublicUrl(fn).data.publicUrl;
}

function getProjectData(){
  return{
    images:images.map(function(i){
      return{
        _id:i._id,
        src:i.src,type:i.type||'image',animation:i.animation,
        duration:i.duration,originalDuration:i.originalDuration,
        rotation:i.rotation,flipH:i.flipH,flipV:i.flipV,
        animationSpeed:getAnimationSpeed(i),playbackRate:getPlaybackRate(i),speed:i.type==='video'?getPlaybackRate(i):getAnimationSpeed(i),
        crop:i.crop,trim:i.trim,filter:i.filter,customDuration:i.customDuration||null,
        colorAdjust:normalizeColorAdjust(i.colorAdjust),
        sceneTransition:normalizeSceneTransition(i.sceneTransition),
        sourceId:i.sourceId||null
      };
    }),
    currentSize:currentSize,currentTransition:currentTransition,currentLayout:currentLayout,
    selectedAudio:selectedAudio,hasRecordedAudio:!!recordedAudioBlob,
    hasAudioUpload:!!audioUpload,hasMusic:!!musicFile,
    textElements:textElements.map(function(t){return{id:t.id,text:t.text,x:t.x,y:t.y,size:t.size,color:t.color,font:t.font,shadow:t.shadow,rotation:t.rotation||0,scene:(t.scene===undefined?null:t.scene)};}),
    stickers:stickers.map(function(s){return{id:s.id,emoji:s.emoji,x:s.x,y:s.y,size:s.size,rotation:s.rotation||0,color:s.color||null,font:s.font||null,scene:(s.scene===undefined?null:s.scene)};}),
    watermark:watermark?{enabled:watermark.enabled,type:watermark.type,text:watermark.text,color:watermark.color,size:watermark.size,position:watermark.position,opacity:watermark.opacity,hasImage:!!watermark.img,imageUrl:watermark.imageUrl||null}:null,
    backgroundMode:backgroundMode,backgroundCustomColor:backgroundCustomColor,exportQuality:exportQuality,
    audioVolumes:normalizeAudioVolumes(audioVolumes)
  };
}

function makeProjectThumbnail(){
  var item=images[0];
  if(!item)return null;
  var img=item.media||item.img;
  var iw=img&&(img.videoWidth||img.width),ih=img&&(img.videoHeight||img.height);
  if(!iw||!ih)return null; // لا نستخدم الصورة الكاملة كمصغّرة احتياطية
  try{
    var size=320;
    var c=document.createElement('canvas');c.width=size;c.height=size;
    var ctx=c.getContext('2d');
    ctx.fillStyle='#000';ctx.fillRect(0,0,size,size);
    var scale=Math.max(size/iw,size/ih);
    var dw=iw*scale,dh=ih*scale;
    var thumbCss=getItemFilterCss(item);
    if(thumbCss&&typeof ctx.filter!=='undefined'){try{ctx.filter=thumbCss;}catch(e){}}
    ctx.drawImage(img,(size-dw)/2,(size-dh)/2,dw,dh);
    if(thumbCss&&typeof ctx.filter!=='undefined'){try{ctx.filter='none';}catch(e){}}
    return c.toDataURL('image/jpeg',0.7);
  }catch(e){
    return null;
  }
}
// إعادة قراءة الخادم قبل تنظيف ملفات محاولة فاشلة: ما التزم به
// الخادم فعلًا (رغم غموض الشبكة) لا يُحذف أبدًا. يعيد المسارات
// المرتبطة حاليًا بالمشروع، ومعرّف الصف إن وُجدت نسخة مدخلة حديثة
// تشير لملفات هذه المحاولة. يرمي عند تعذر التحقق.
function canonicalJson(v){
  if(v===undefined)return 'null';
  if(v===null||typeof v!=='object')return JSON.stringify(v);
  if(Array.isArray(v))return '['+v.map(canonicalJson).join(',')+']';
  // مفاتيح undefined تُسقط عند الإرسال JSON فلا تدخل المقارنة.
  return '{'+Object.keys(v).filter(function(k){return v[k]!==undefined;}).sort().map(function(k){
    return JSON.stringify(k)+':'+canonicalJson(v[k]);
  }).join(',')+'}';
}
async function readCommittedProjectPaths(projectId,ownerId,uploadedPaths,expected){
  uploadedPaths=uploadedPaths||[];
  function rowCommitted(row,paths){
    // مطابقة دقيقة: مسار مرفوع في هذه المحاولة بعينه داخل بيانات
    // الصف، أو بيانات مطابقة تمامًا لما حاولنا التزامه (حالة بلا
    // ملفات مرفوعة) مع مطابقة الاسم إن عُرف.
    if(paths.some(function(pth){return uploadedPaths.indexOf(pth)>=0;}))return true;
    if(expected&&expected.data&&row.data){
      if(expected.name&&row.name!==undefined&&row.name!==expected.name)return false;
      return canonicalJson(row.data)===canonicalJson(expected.data);
    }
    return false;
  }
  if(projectId){
    var r=await sb.from('projects').select('id,name,data')
      .eq('id',projectId).eq('user_id',ownerId).maybeSingle();
    if(r.error)throw r.error;
    if(!r.data)return {paths:[],projectId:null,committed:false};
    var rowPaths=collectProjectStoragePaths(r.data.data,ownerId);
    return {paths:rowPaths,projectId:r.data.id,committed:rowCommitted(r.data,rowPaths)};
  }
  // إدخال غامض: بحث مُصفّح في كل مشاريع المستخدم (لا أحدث 20 فقط)
  // بمطابقة دقيقة لمسارات هذه المحاولة/بياناتها. إن تجاوز العدد
  // سقف الفحص نرمي، فلا يُحذف شيء دون تحقق كامل.
  var all=[],foundId=null,offset=0,batch=100,maxScan=2000,exhausted=false;
  while(offset<maxScan){
    var list=await sb.from('projects').select('id,name,data,created_at')
      .eq('user_id',ownerId).order('created_at',{ascending:false}).order('id',{ascending:true})
      .range(offset,offset+batch-1);
    if(list.error)throw list.error;
    var rows=list.data||[];
    rows.forEach(function(row){
      var paths=collectProjectStoragePaths(row.data,ownerId);
      paths.forEach(function(pth){if(all.indexOf(pth)<0)all.push(pth);});
      if(!foundId&&rowCommitted(row,paths))foundId=row.id;
    });
    offset+=rows.length;
    if(rows.length<batch){exhausted=true;break;}
  }
  if(!exhausted)throw new Error('عدد المشاريع أكبر من سقف التحقق؛ لم يكتمل فحص الالتزام');
  return {paths:all,projectId:foundId,committed:!!foundId};
}
async function saveProject(){
  if(blockWhileCommitting('حفظ آخر'))return;
  if(!currentUser){showToast('سجّل دخول أولاً');return;}
  if(images.length===0){showToast('أضف وسائط أولاً');return;}
  var saveValues=await showAppDialog({
    title:'حفظ المشروع',confirmText:'حفظ',
    fields:[
      {name:'name',label:'اسم المشروع',type:'text',value:'مشروع '+new Date().toLocaleDateString('ar')},
      {name:'category',label:'التصنيف',type:'select',value:'عام',
       options:['عام','ريلز','ستوري','منشور','إعلان','مناسبات']}
    ]
  });
  if(!saveValues)return;
  var name=(saveValues.name||'').trim().slice(0,120);
  if(!name){showToast('اكتب اسمًا للمشروع');return;}
  var category=['عام','ريلز','ستوري','منشور','إعلان','مناسبات'].indexOf(saveValues.category)>=0?saveValues.category:'عام';
  var btn=document.getElementById('saveProjectBtn');
  var btnOriginalHTML=btn.innerHTML;
  btn.disabled=true;btn.setAttribute('aria-busy','true');
  var op=beginOperation('save');
  var saveUserId=currentUser.id;
  var projectIdAtStart=currentProjectId;
  showLoading('جاري رفع الملفات...',op);
  var uploadedPaths=[];      // ملفات رُفعت في هذه المحاولة فقط
  var oldProjectPaths=[];    // مسارات المشروع قبل التحديث
  var prevWatermarkUrl=watermark?watermark.imageUrl:null;
  var saveCommitted=false;
  var commitAttempted=false;
  var saveImagesRef=images;
  var saveWatermarkRef=watermark;
  var commitDirtyGen=null;
  var payloadData=null,payloadName=name,payloadCategory=category;
  try{
    throwIfCancelled(op);
    // قبل أي رفع: اجرد مسارات النسخة المحفوظة الحالية حتى نحذف
    // القديمة بعد نجاح التحديث فقط، ولا نمس ملفات مشاريع أخرى.
    if(projectIdAtStart){
      var existing=await sb.from('projects').select('data')
        .eq('id',projectIdAtStart).eq('user_id',saveUserId).single();
      throwIfCancelled(op);
      if(existing.error)throw new Error('تعذّر قراءة بيانات المشروع الحالي قبل التحديث: '+existing.error.message);
      oldProjectPaths=collectProjectStoragePaths(existing.data&&existing.data.data,saveUserId);
    }
    // أي فشل رفع يوقف الحفظ برسالة واضحة بدل حفظ مشروع ناقص بصمت.
    var audioUrls={},audioPaths={};
    async function uploadAudioWithPath(kind,blob,prefix){
      throwIfCancelled(op);
      var up=await uploadFileToStorageWithPath(blob,prefix,undefined,saveUserId);
      if(up.path)uploadedPaths.push(up.path);
      audioUrls[kind]=up.url;audioPaths[kind]=up.path;
      throwIfCancelled(op);
    }
    // صوت محفوظ: يُبقى فقط إن كان مملوكًا للحالي؛ غير المملوك
    // (نسخة مشروع غيرك) يُعاد رفعه تحت حسابك من نسخة مجلوبة
    // بحدود، أو يوقف الحفظ برسالة — لا إبقاء لرابط الغير أبدًا.
    async function ensureLoadedAudio(kind,prefix,label){
      throwIfCancelled(op);
      var url=lastLoadedAudioUrls[kind];
      if(!url)throw new Error(label+' المختار غير موجود');
      var storedPath=(lastLoadedStoragePaths.audio||{})[kind];
      var owned=ownedStoragePath(saveUserId,storedPath,storagePathFromUrl(url,'audio'));
      if(owned){
        audioUrls[kind]=matchedOwnedUrl(url,owned,'audio');
        if(!audioUrls[kind])throw new Error(label+' المحفوظ بمسار مملوك لكن تعذّر بناء رابطه؛ أعد رفعه ثم احفظ');
        audioPaths[kind]=owned;
        return;
      }
      var resolved=await resolveStorageUrl(url,storedPath);
      throwIfCancelled(op);
      if(!resolved||!fetchableSavedUrl(resolved,'audio')){
        throw new Error(label+' المحفوظ ليس مملوكًا لحسابك ولا يمكن نسخه بأمان من مصدره؛ أعد رفعه ثم احفظ');
      }
      showLoading('نسخ '+label+' إلى حسابك...',op);
      var blob;
      try{blob=await fetchBlobWithRetry(resolved,label,'audio',op);}
      catch(e){
        if(isCancelError(e))throw e;
        throw new Error('تعذّر نسخ '+label+' غير المملوك إلى حسابك ('+((e&&e.message)||'خطأ')+')؛ أعد رفعه ثم احفظ');
      }
      await uploadAudioWithPath(kind,blob,prefix);
    }
    if(selectedAudio==='record'){
      if(recordedAudioBlob)await uploadAudioWithPath('record',recordedAudioBlob,'record');
      else await ensureLoadedAudio('record','record','التسجيل الصوتي');
    }
    if(selectedAudio==='upload'){
      if(audioUpload)await uploadAudioWithPath('upload',audioUpload,'voice');
      else await ensureLoadedAudio('upload','voice','الملف الصوتي');
    }
    if(musicFile)await uploadAudioWithPath('music',musicFile,'music');
    else if(lastLoadedAudioUrls.music)await ensureLoadedAudio('music','music','الموسيقى');
    throwIfCancelled(op);
    // الصور إلى Storage بدل تضمين Data URL في JSON المشروع:
    // صورة جديدة/قديمة مضمّنة تُرفع، وصورة محفوظة بمسار مملوك
    // تبقى برابط من مضيفنا، وصورة منسوخة من مستخدم آخر تُنسخ
    // لملكية الحالي أو يوقف الحفظ.
    var imageUrls={},imagePaths={};
    for(var ii=0;ii<images.length;ii++){
      var iit=images[ii];
      if(iit.type==='video')continue;
      throwIfCancelled(op);
      var ownedPath=ownedStoragePath(saveUserId,iit.storagePath,storagePathFromUrl(iit.src,'audio'));
      if(ownedPath&&iit.src&&iit.src.indexOf('data:')!==0){
        imageUrls[ii]=matchedOwnedUrl(iit.src,ownedPath,'image');
        if(!imageUrls[ii])throw new Error('الصورة رقم '+(ii+1)+' بمسار مملوك لكن تعذّر بناء رابطها؛ أعد إضافتها ثم احفظ');
        imagePaths[ii]=ownedPath;continue;
      }
      showLoading('رفع صورة '+(ii+1)+'...',op);
      try{
        var imgBlob;
        if(iit.src&&iit.src.indexOf('data:image/')===0){
          imgBlob=await fetchBlobFromSavedUrl(iit.src,{kind:'image',operation:op});
        }else if(iit.src){
          var resolvedImg=await resolveStorageUrl(iit.src,iit.storagePath);
          throwIfCancelled(op);
          if(!resolvedImg||!fetchableSavedUrl(resolvedImg,'image'))throw new Error('رابط الصورة خارج تخزين ريشة أو غير صالح');
          imgBlob=await fetchBlobWithRetry(resolvedImg,'الصورة','image',op);
        }else throw new Error('رابط الصورة غير صالح');
        throwIfCancelled(op);
        var iup=await uploadFileToStorageWithPath(imgBlob,'image-'+ii,'image',saveUserId);
        if(iup.path)uploadedPaths.push(iup.path);
        imageUrls[ii]=iup.url;imagePaths[ii]=iup.path;
        throwIfCancelled(op);
      }catch(e){
        if(isCancelError(e))throw e;
        throw new Error('فشل رفع الصورة رقم '+(ii+1)+': '+((e&&e.message)||'خطأ في الرفع')+' — لم يُحفظ المشروع، أعد المحاولة');
      }
    }
    var videoUrls={},videoPaths={};
    for(var i=0;i<images.length;i++){
      throwIfCancelled(op);
      var it=images[i];
      if(it.type!=='video')continue;
      if(it.blob){
        showLoading('رفع فيديو '+(i+1)+'...',op);
        try{
          var vup=await uploadFileToStorageWithPath(it.blob,'video-'+i,undefined,saveUserId);
          if(vup.path)uploadedPaths.push(vup.path);
          videoUrls[i]=vup.url;videoPaths[i]=vup.path;
          throwIfCancelled(op);
        } catch(e){
          if(isCancelError(e))throw e;
          throw new Error('فشل رفع الفيديو رقم '+(i+1)+': '+((e&&e.message)||'خطأ في الرفع')+' — لم يُحفظ المشروع، أعد المحاولة');
        }
      } else {
        // بلا ملف محلي: مملوك يبقى، وغير المملوك يُنسخ لحسابك
        // بجلب محدود أو يوقف الحفظ — كالصوت والصور تمامًا.
        var savedVideoUrl=lastLoadedVideoUrls[i]||it.src;
        var savedVideoPath=(lastLoadedStoragePaths.video||{})[i];
        var ownedVideo=ownedStoragePath(saveUserId,savedVideoPath,storagePathFromUrl(savedVideoUrl,'audio'));
        if(ownedVideo){
          videoUrls[i]=matchedOwnedUrl(savedVideoUrl,ownedVideo,'video');
          if(!videoUrls[i])throw new Error('الفيديو رقم '+(i+1)+' بمسار مملوك لكن تعذّر بناء رابطه؛ أعد إضافته ثم احفظ');
          videoPaths[i]=ownedVideo;
        } else if(savedVideoUrl){
          var resolvedVideo=await resolveStorageUrl(savedVideoUrl,savedVideoPath);
          throwIfCancelled(op);
          if(!resolvedVideo||!fetchableSavedUrl(resolvedVideo,'video')){
            throw new Error('الفيديو رقم '+(i+1)+' ليس مملوكًا لحسابك ولا يمكن نسخه بأمان؛ أعد إضافته ثم احفظ');
          }
          showLoading('نسخ فيديو '+(i+1)+' إلى حسابك...',op);
          try{
            var copiedBlob=await fetchBlobWithRetry(resolvedVideo,'الفيديو','video',op);
            throwIfCancelled(op);
            var cup=await uploadFileToStorageWithPath(copiedBlob,'video-'+i,undefined,saveUserId);
            if(cup.path)uploadedPaths.push(cup.path);
            videoUrls[i]=cup.url;videoPaths[i]=cup.path;
            throwIfCancelled(op);
          }catch(e){
            if(isCancelError(e))throw e;
            throw new Error('تعذّر نسخ الفيديو رقم '+(i+1)+' إلى حسابك: '+((e&&e.message)||'خطأ')+' — لم يُحفظ المشروع');
          }
        } else {
          throw new Error('الفيديو رقم '+(i+1)+' غير متاح للرفع، أعد إضافته ثم احفظ');
        }
      }
    }
    throwIfCancelled(op);
    var wmImgUrl=null,wmPath=null;
    if(watermark&&watermark.type==='image'&&(watermark.enabled||watermark.img||watermark.imageUrl)){
      var ownedWm=ownedStoragePath(saveUserId,(lastLoadedStoragePaths||{}).watermark,storagePathFromUrl(watermark.imageUrl,'audio'));
      if(ownedWm&&watermark.imageUrl){
        wmImgUrl=matchedOwnedUrl(watermark.imageUrl,ownedWm,'watermark');
        if(!wmImgUrl)throw new Error('شعار الصورة بمسار مملوك لكن تعذّر بناء رابطه؛ أعد رفعه ثم احفظ');
        wmPath=ownedWm;
      } else if(watermark.img){
        showLoading('جاري رفع الشعار...',op);
        // watermark.img عنصر صورة وليس Canvas؛ نرسمه على Canvas
        // مؤقت أولًا حتى تعمل toBlob فعليًا.
        var wmCanvas=document.createElement('canvas');
        wmCanvas.width=watermark.img.naturalWidth||watermark.img.width;
        wmCanvas.height=watermark.img.naturalHeight||watermark.img.height;
        if(!wmCanvas.width||!wmCanvas.height)throw new Error('صورة الشعار غير جاهزة، أعد رفعها');
        if(wmCanvas.width>8192||wmCanvas.height>8192)throw new Error('أبعاد صورة الشعار أكبر من الحد المسموح؛ صغّرها ثم أعد رفعها');
        wmCanvas.getContext('2d').drawImage(watermark.img,0,0);
        var blob=await new Promise(function(res){wmCanvas.toBlob(function(b){res(b);},'image/png');});
        throwIfCancelled(op);
        if(!blob)throw new Error('تعذّر تجهيز صورة الشعار للحفظ');
        var wup=await uploadFileToStorageWithPath(blob,'wm',undefined,saveUserId);
        if(wup.path)uploadedPaths.push(wup.path);
        wmImgUrl=wup.url;wmPath=wup.path;
        watermark.imageUrl=wmImgUrl;
        throwIfCancelled(op);
      } else if(watermark.imageUrl){
        var resolvedWm=await resolveStorageUrl(watermark.imageUrl,(lastLoadedStoragePaths||{}).watermark);
        throwIfCancelled(op);
        if(!resolvedWm||!fetchableSavedUrl(resolvedWm,'watermark')){
          throw new Error('شعار الصورة ليس مملوكًا لحسابك ولا يمكن نسخه بأمان؛ أعد رفعه ثم احفظ');
        }
        showLoading('نسخ الشعار إلى حسابك...',op);
        var wmBlob=await fetchBlobWithRetry(resolvedWm,'الشعار','watermark',op);
        throwIfCancelled(op);
        var wup2=await uploadFileToStorageWithPath(wmBlob,'wm',undefined,saveUserId);
        if(wup2.path)uploadedPaths.push(wup2.path);
        wmImgUrl=wup2.url;wmPath=wup2.path;
        watermark.imageUrl=wmImgUrl;
        throwIfCancelled(op);
      } else {
        throw new Error('شعار الصورة مفعّل لكن صورته غير موجودة، أعد رفعها');
      }
    } else if(watermark&&watermark.imageUrl){
      // شعار نصي يحمل imageUrl: لا يُبقى إلا إن طابق مسارًا مملوكًا
      // بعينه؛ رابط غيره يُسقط من بيانات الحفظ ولا يبقى محفوظًا.
      var ownedTextWm=ownedStoragePath(saveUserId,(lastLoadedStoragePaths||{}).watermark,storagePathFromUrl(watermark.imageUrl,'audio'));
      if(ownedTextWm&&urlMatchesOwnedPath(watermark.imageUrl,ownedTextWm)){
        wmPath=ownedTextWm;wmImgUrl=publicStorageUrl(ownedTextWm);
      }else{wmPath=null;wmImgUrl=null;}
    }
    // فحص أخير قبل الالتزام النهائي بالخادم.
    throwIfCancelled(op);
    document.getElementById('loadingText').textContent='جاري حفظ المشروع...';
    commitDirtyGen=_dirtyGeneration;
    var data=getProjectData();
    data.audioUrls=audioUrls;data.videoUrls=videoUrls;
    data.images.forEach(function(saved,i){
      if(saved.type!=='video'&&imageUrls[i]){saved.src=imageUrls[i];saved.storagePath=imagePaths[i]||null;}
    });
    data.storagePaths={audio:audioPaths,video:videoPaths,image:imagePaths,watermark:wmPath};
    if(data.watermark)data.watermark.imageUrl=wmImgUrl||null;
    var thumbnail=makeProjectThumbnail();
    var payload={name:name,data:data,thumbnail:thumbnail,category:category};
    payloadData=data;
    throwIfCancelled(op);
    commitAttempted=true;
    op.committing=true;
    var r;
    try{
      if(projectIdAtStart){
        // تحديث المشروع الحالي نفسه بدل إنشاء نسخة جديدة كل حفظ.
        r=await sb.from('projects').update(payload)
          .eq('id',projectIdAtStart).eq('user_id',saveUserId)
          .select().single();
      } else {
        payload.user_id=saveUserId;
        r=await sb.from('projects').insert(payload).select().single();
      }
    }finally{op.committing=false;}
    if(r.error)throw r.error;
    saveCommitted=true;
    var cancelledAfterCommit=!!op.cancelled;
    // لا لمس لحالة/مسودة/نظافة بعد الالتزام إلا إن بقيت العملية
    // هي النشطة ونفس المستخدم ونفس المشروع ونفس مصفوفة العمل.
    function computeStillCurrent(){
      return (_activeOperation===op&&!op.finished&&
        !!currentUser&&currentUser.id===saveUserId&&images===saveImagesRef&&
        (projectIdAtStart?currentProjectId===projectIdAtStart:currentProjectId===null));
    }
    var stillCurrent=computeStillCurrent();
    var editedDuringCommit=(_dirtyGeneration!==commitDirtyGen);
    // نجح تحديث البيانات: الآن فقط احذف ملفات النسخة القديمة التي
    // لم تعد مرتبطة بالمشروع، وبجلسة صاحب الحفظ نفسه فقط.
    var stale=staleStoragePaths(oldProjectPaths,collectProjectStoragePaths(data,saveUserId),saveUserId);
    var staleWarning='';
    if(stale.length){
      if(currentUser&&currentUser.id===saveUserId){
        try{
          var cleanup=await removeStoragePaths(stale);
          if(cleanup.failed.length)staleWarning='حُفظ المشروع، لكن تعذّر حذف '+cleanup.failed.length+' ملف قديم من التخزين؛ قد تتراكم ملفات يتيمة.';
        }catch(cleanupErr){
          staleWarning='حُفظ المشروع، لكن تعذّر حذف ملفاته القديمة من التخزين: '+((cleanupErr&&cleanupErr.message)||'خطأ');
        }
      }else{
        staleWarning='حُفظ المشروع في حساب صاحبه، لكن تبدّل المستخدم فلم نحذف ملفاته القديمة من هذه الجلسة؛ قد تبقى يتيمة.';
      }
    }
    // إعادة فحص بعد انتظار تنظيف الملفات القديمة: قد يتبدل العمل
    // أو المستخدم أثناءه فلا نلمس الحالة الجديدة.
    stillCurrent=computeStillCurrent();
    editedDuringCommit=(_dirtyGeneration!==commitDirtyGen);
    if(stillCurrent){
      currentProjectId=r.data.id;
      images.forEach(function(it,i){
        if(it.type!=='video'&&imageUrls[i]){it.src=imageUrls[i];it.storageUrl=imageUrls[i];it.storagePath=imagePaths[i]||null;}
      });
      lastLoadedAudioUrls=audioUrls;
      lastLoadedVideoUrls=videoUrls;
      lastLoadedStoragePaths=data.storagePaths;
      if(!editedDuringCommit&&watermark&&watermark===saveWatermarkRef){
        watermark.imageUrl=wmImgUrl||null;
      }
      if(!editedDuringCommit){
        var draftCleared=true;
        if(typeof clearLocalDraftForUser==='function')draftCleared=await clearLocalDraftForUser(saveUserId);
        if(_dirtyGeneration===commitDirtyGen&&currentUser&&currentUser.id===saveUserId&&images===saveImagesRef){
          markProjectClean('محفوظ في حسابك');
        }else{
          editedDuringCommit=true;
          updateDraftStatus('تغييرات جديدة غير محفوظة');
          if(typeof scheduleDraftSave==='function')scheduleDraftSave();
        }
        if(!draftCleared&&!staleWarning)staleWarning='حُفظ المشروع، لكن تعذّر مسح المسودة المحلية من هذا الجهاز.';
      }else{
        updateDraftStatus('تغييرات جديدة غير محفوظة');
        if(typeof scheduleDraftSave==='function')scheduleDraftSave();
      }
    }
    if(!stillCurrent){
      showToast(staleWarning||'حُفظ المشروع فعلًا في حساب صاحبه، لكن عملك الحالي تغيّر أثناء الحفظ فلم نلمس حالته ولا مسودته');
    }else if(cancelledAfterCommit){
      showToast(staleWarning||'وصل الإلغاء بعد أن التزم الخادم بالحفظ؛ المشروع محفوظ فعلًا في حسابك');
    }else if(editedDuringCommit){
      showToast(staleWarning||'تم حفظ المشروع ✅ وبقيت تعديلات أحدث غير محفوظة');
    }else{
      showToast(staleWarning||'تم حفظ المشروع ✅');
    }
  } catch(err){
    op.committing=false;
    // فشلت المحاولة أو غمضت نتيجتها: commitAttempted يُقرأ فعلًا.
    // قبل أي التزام، الملفات المرفوعة غير ملتزم بها قطعًا فتُنظَّف.
    // بعد بدء الالتزام، نعيد قراءة الخادم (ومرة ثانية بعد مهلة
    // لسباق المعالجة) ولا نحذف ما التزم به، ونصالح الحالة إن ثبت
    // الالتزام رغم الخطأ/الإلغاء — حتى بلا ملفات مرفوعة.
    var orphanWarning='';
    var serverCommitted=false;
    var reconciled=false;
    var sameUserNow=!!(currentUser&&currentUser.id===saveUserId);
    function restoreWatermarkUrl(){
      if(watermark&&watermark===saveWatermarkRef&&watermark.imageUrl!==prevWatermarkUrl){
        watermark.imageUrl=prevWatermarkUrl;
      }
    }
    if(!saveCommitted&&(commitAttempted||uploadedPaths.length)){
      if(!commitAttempted){
        restoreWatermarkUrl();
        if(uploadedPaths.length&&sameUserNow){
          var earlyOrphans=staleStoragePaths(uploadedPaths,oldProjectPaths,saveUserId);
          if(earlyOrphans.length){
            try{
              var eoc=await removeStoragePaths(earlyOrphans);
              if(eoc.failed.length)orphanWarning=' وتعذّر تنظيف '+eoc.failed.length+' ملف من المحاولة الملغاة/الفاشلة.';
            }catch(eocErr){orphanWarning=' وتعذّر تنظيف ملفات المحاولة من التخزين.';}
          }
        }else if(uploadedPaths.length){
          orphanWarning=' لم نحذف ملفات المحاولة لأن المستخدم تبدّل؛ قد تبقى يتيمة في تخزين صاحب الحفظ.';
        }
      }else if(!sameUserNow){
        orphanWarning=' تعذّر التحقق من التزام الخادم لأن المستخدم تبدّل، فلم نحذف شيئًا؛ قد يكون الحفظ التزم فعلًا في حساب صاحبه.';
      }else{
        var committed=null;
        try{
          committed=await readCommittedProjectPaths(projectIdAtStart,saveUserId,uploadedPaths,
            {data:payloadData,name:payloadName,category:payloadCategory});
          if(committed&&!committed.committed){
            // سباق توقيت: الالتزام قد يكون قيد المعالجة لحظة القراءة.
            await new Promise(function(res){setTimeout(res,1200);});
            committed=await readCommittedProjectPaths(projectIdAtStart,saveUserId,uploadedPaths,
              {data:payloadData,name:payloadName,category:payloadCategory});
          }
        }catch(verifyErr){committed=null;}
        if(!committed){
          orphanWarning=' لم نحذف ملفات المحاولة لأننا تعذّرنا التحقق من حالة الخادم؛ قد تبقى ملفات يتيمة في تخزينك.';
          console.warn('تعذر التحقق من التزام الخادم قبل تنظيف ملفات الحفظ الفاشل؛ لم يُحذف شيء',uploadedPaths);
        }else{
          serverCommitted=!!committed.committed;
          var keepPaths=oldProjectPaths.concat(committed.paths);
          var orphans=staleStoragePaths(uploadedPaths,keepPaths,saveUserId);
          if(orphans.length){
            try{
              var oc=await removeStoragePaths(orphans);
              if(oc.failed.length)orphanWarning=' وتعذّر تنظيف '+oc.failed.length+' ملف من المحاولة الفاشلة.';
            }catch(ocErr){orphanWarning=' وتعذّر تنظيف ملفات المحاولة الفاشلة من التخزين.';}
          }
          if(serverCommitted){
            // تنظيف قديم النسخة السابقة بعد ثبوت الالتزام.
            var staleOld=staleStoragePaths(oldProjectPaths,committed.paths,saveUserId);
            if(staleOld.length){
              try{
                var soc=await removeStoragePaths(staleOld);
                if(soc.failed.length)orphanWarning+=' وتعذّر حذف '+soc.failed.length+' ملف قديم.';
              }catch(socErr){orphanWarning+=' وتعذّر حذف ملفات النسخة القديمة.';}
            }
            var stillCurrentCatch=(_activeOperation===op&&!op.finished&&sameUserNow&&
              images===saveImagesRef&&!!committed.projectId&&
              (projectIdAtStart?currentProjectId===projectIdAtStart:currentProjectId===null));
            if(stillCurrentCatch){
              reconciled=true;
              currentProjectId=committed.projectId;
              if(typeof imageUrls!=='undefined'&&imageUrls){
                images.forEach(function(it,i){
                  if(it.type!=='video'&&imageUrls[i]){it.src=imageUrls[i];it.storageUrl=imageUrls[i];it.storagePath=(typeof imagePaths!=='undefined'&&imagePaths)?(imagePaths[i]||null):it.storagePath;}
                });
              }
              if(typeof audioUrls!=='undefined'&&audioUrls)lastLoadedAudioUrls=audioUrls;
              if(typeof videoUrls!=='undefined'&&videoUrls)lastLoadedVideoUrls=videoUrls;
              if(payloadData&&payloadData.storagePaths)lastLoadedStoragePaths=payloadData.storagePaths;
              var editedCatch=(commitDirtyGen!==null&&_dirtyGeneration!==commitDirtyGen);
              if(!editedCatch&&watermark&&watermark===saveWatermarkRef&&payloadData&&payloadData.watermark){
                watermark.imageUrl=payloadData.watermark.imageUrl||null;
              }
              if(!editedCatch){
                if(typeof clearLocalDraftForUser==='function')await clearLocalDraftForUser(saveUserId);
                if(commitDirtyGen!==null&&_dirtyGeneration===commitDirtyGen&&
                   currentUser&&currentUser.id===saveUserId&&images===saveImagesRef){
                  markProjectClean('محفوظ في حسابك');
                }else{
                  updateDraftStatus('تغييرات جديدة غير محفوظة');
                  if(typeof scheduleDraftSave==='function')scheduleDraftSave();
                }
              }else{
                updateDraftStatus('تغييرات جديدة غير محفوظة');
                if(typeof scheduleDraftSave==='function')scheduleDraftSave();
              }
            }
            orphanWarning=' تبيّن من الخادم أن الحفظ التزم فعلًا رغم الخطأ/الإلغاء، فلم نحذف ملفاته.'+
              (reconciled?'':' ولم نلمس عملك الحالي لأنه تغيّر أثناء الحفظ.')+orphanWarning;
          }else{
            restoreWatermarkUrl();
          }
        }
      }
    }else if(!saveCommitted){
      restoreWatermarkUrl();
    }
    if(serverCommitted){
      showToast('المشروع محفوظ فعلًا في حسابك رغم '+(isCancelError(err)?'الإلغاء المتأخر':'خطأ الاتصال')+orphanWarning);
    }else if(isCancelError(err)){
      showToast((commitAttempted?'طُلب الإلغاء أثناء الالتزام ولم يثبت التزام الخادم بعد التحقق':'تم إلغاء الحفظ قبل الالتزام بالخادم')+orphanWarning);
    }else{
      showToast('فشل الحفظ: '+((err&&err.message)||'خطأ')+orphanWarning);
    }
  } finally {
    hideLoading(op);btn.disabled=false;btn.removeAttribute('aria-busy');btn.innerHTML=btnOriginalHTML;
  }
}

async function openProjects(){
  if(!currentUser)return;
  document.getElementById('projectsOverlay').classList.add('active');
  var list=document.getElementById('projectsList');
  list.innerHTML='<div class="empty-hint">جاري التحميل...</div>';
  try{
    var r=await sb.from('projects').select('id,name,thumbnail,created_at,is_public').eq('user_id',currentUser.id).order('created_at',{ascending:false});
    if(r.error)throw r.error;
    var data=r.data;
    if(!data||data.length===0){list.innerHTML='<div class="empty-hint">لا توجد مشاريع محفوظة</div>';return;}
    list.innerHTML='';
    data.forEach(function(p){
      var el=document.createElement('div');el.className='project-item';
      var thumb=document.createElement('img');thumb.className='project-thumb';thumb.alt='';
      var safeThumb=safeGalleryImageUrl(p.thumbnail);
      if(safeThumb)thumb.src=safeThumb;
      var info=document.createElement('div');info.className='project-info';
      var nameEl=document.createElement('div');nameEl.className='project-name';nameEl.textContent=p.name||'';
      var dateEl=document.createElement('div');dateEl.className='project-date';dateEl.textContent=new Date(p.created_at).toLocaleString('ar');
      info.appendChild(nameEl);info.appendChild(dateEl);
      var acts=document.createElement('div');acts.className='project-actions';
      var lb=document.createElement('button');lb.className='project-load';lb.textContent='فتح';lb.setAttribute('aria-label','فتح مشروع '+(p.name||''));lb.onclick=function(){loadProjectById(p.id);};
      var pubBtn=document.createElement('button');
      pubBtn.className='project-pub'+(p.is_public?' on':'');
      pubBtn.textContent=p.is_public?'🌐 عام':'نشر';
      pubBtn.onclick=function(){togglePublic(p.id,!p.is_public);};
      var db=document.createElement('button');db.className='project-del';db.textContent='حذف';db.onclick=function(){deleteProjectById(p.id);};
      acts.appendChild(lb);acts.appendChild(pubBtn);acts.appendChild(db);
      el.appendChild(thumb);el.appendChild(info);el.appendChild(acts);
      list.appendChild(el);
    });
  } catch(err){console.error(err);list.innerHTML='<div class="empty-hint">فشل التحميل</div>';}
}

async function togglePublic(id,makePublic){
  if(makePublic){
    var ok=await appConfirm('نشر المشروع يجعله ظاهرًا في المعرض، وروابط وسائطه الحالية عامة لمن يملك الرابط. لا تنشر ما لا تريد مشاركته.','نشر المشروع','نشر');
    if(!ok)return;
  }
  try{
    var r=await sb.from('projects').update({is_public:makePublic})
      .eq('id',id).eq('user_id',currentUser.id).select('id');
    if(r.error)throw r.error;
    if(!r.data||r.data.length!==1)throw new Error('لم يتغير أي مشروع؛ ربما لست المالك أو منعت الصلاحيات التعديل');
    showToast(makePublic?'تم نشر المشروع 🌐':'تم إخفاؤه من المعرض');
    openProjects();
  } catch(err){showToast('فشل: '+(err.message||'خطأ'));}
}

async function loadProjectById(id){
  if(blockWhileCommitting('فتح مشروع آخر'))return;
  if(!(await confirmDiscardDirty('فتح مشروع آخر')))return;
  closeProjects();
  var op=beginOperation('load');
  showLoading('جاري تحميل المشروع...',op);
  try{
    var r=await sb.from('projects').select('*').eq('id',id).eq('user_id',currentUser.id).single();
    throwIfCancelled(op);
    if(r.error)throw r.error;
    await loadProjectData(r.data.data,{projectId:r.data.id,operation:op});
  } catch(err){
    console.error(err);
    showToast(isCancelError(err)?'تم إلغاء فتح المشروع؛ بقي عملك الحالي كما هو':'فشل فتح المشروع: '+(err.message||'خطأ'));
  }
  finally{hideLoading(op);}
}

async function deleteProjectById(id){
  if(blockWhileCommitting('حذف مشروع'))return;
  if(!currentUser){showToast('سجّل دخول أولاً');return;}
  try{
    // اجمع مسارات الملفات قبل حذف الصف، وتحقق من الملكية أولًا
    // (منقول من إصلاح surah PR #1).
    var q=await sb.from('projects').select('id,user_id,data').eq('id',id).eq('user_id',currentUser.id).single();
    if(q.error)throw q.error;
    var paths=collectProjectStoragePaths(q.data.data,currentUser.id);
    var msg='حذف المشروع نهائيًا من حسابك؟'+(paths.length?' سيُحذف معه '+paths.length+' ملف وسائط من التخزين.':'');
    if(!(await appConfirm(msg,'حذف المشروع','حذف',true)))return;
    var r=await sb.from('projects').delete().eq('id',id).eq('user_id',currentUser.id).select('id');
    if(r.error)throw r.error;
    if(!r.data||r.data.length!==1)throw new Error('لم يُحذف أي مشروع؛ ربما لست المالك أو منعت الصلاحيات الحذف');
    if(currentProjectId===id)currentProjectId=null;
    // مسودة محلية لهذا المشروع بعينه تُمسح معه حتى لا تعود قديمة.
    var draftNote='';
    if(typeof clearLocalDraftIfProject==='function'){
      var draftResult=await clearLocalDraftIfProject(currentUser.id,id);
      if(draftResult===false)draftNote=' وتعذّر مسح مسودته المحلية من هذا الجهاز.';
    }
    if(paths.length){
      var rm=await sb.storage.from('audio').remove(paths);
      var removed=(rm.data||[]).length;
      if(rm.error||removed<paths.length){
        // نجاح جزئي صريح: المشروع حُذف وبعض الملفات بقيت.
        await showAppDialog({title:'حُذف المشروع مع بقاء ملفات',message:'حُذف المشروع، لكن تعذّر حذف '+(paths.length-removed)+' من '+paths.length+' ملف وسائط من التخزين. روابطها قد تبقى قابلة للفتح؛ تواصل مع الدعم لحذفها.'+draftNote,confirmText:'حسنًا',cancelText:'إغلاق'});
        openProjects();
        return;
      }
    }
    showToast('تم حذف المشروع وملفاته'+draftNote);openProjects();
  } catch(err){console.error(err);showToast('فشل الحذف: '+(err.message||'خطأ'));}
}


// ===== حدود وتطبيع بيانات مشروع محمّل/منسوخ/مسودة =====
// بيانات قادمة من الخادم أو مشروع عام منسوخ لا تُوثق كما هي: حدود
// لعدد العناصر والنصوص والمدد والأحجام والمشاهد، وقصّ آمن مع تنبيه
// (warnings) أو إسقاط صريح (losses) يستوجب موافقة قبل الاستبدال.
var LOAD_LIMITS={
  textElements:50,stickers:50,textLen:500,stickerLen:32,
  watermarkTextLen:100,itemDurationMax:300,totalDurationMax:1800,
  totalBytesMax:512*1024*1024,urlLen:4096,pathLen:512,
  jsonBytesMax:160*1024*1024,jsonNodesMax:200000
};
// ميزانية تحميل تُحجز قبل الجلب وتُفرض أثناءه عبر maxBytes، لا
// تُفحص بعد وصول الملف فقط. الحجز متزامن فلا يتجاوزه عمّال
// متوازيون، ويُسوّى بالحجم الفعلي أو يُحرَّر عند الفشل.
function createLoadBudget(){return {bytes:0,reserved:0};}
function reserveLoadBudget(budget,kind){
  if(!budget)return {allowed:mediaKindLimit(kind),budget:null,settled:true};
  var remaining=LOAD_LIMITS.totalBytesMax-budget.bytes-budget.reserved;
  var allowed=Math.min(mediaKindLimit(kind),remaining);
  if(allowed<=0)throw new Error('تجاوز المشروع حد الحجم الإجمالي '+formatBytes(LOAD_LIMITS.totalBytesMax));
  budget.reserved+=allowed;
  return {allowed:allowed,budget:budget,settled:false};
}
function settleLoadBudget(token,actualBytes){
  if(!token||token.settled)return;
  token.settled=true;
  if(token.budget){
    token.budget.reserved-=token.allowed;
    token.budget.bytes+=Math.max(0,actualBytes||0);
  }
}
function releaseLoadBudget(token){
  if(!token||token.settled)return;
  token.settled=true;
  if(token.budget)token.budget.reserved-=token.allowed;
}
function claimLoadBudget(budget,size,kind){
  if(size>mediaKindLimit(kind))throw new Error('حجم الملف أكبر من حد '+formatBytes(mediaKindLimit(kind)));
  if(budget){
    if(budget.bytes+budget.reserved+size>LOAD_LIMITS.totalBytesMax){
      throw new Error('تجاوز المشروع حد الحجم الإجمالي '+formatBytes(LOAD_LIMITS.totalBytesMax));
    }
    budget.bytes+=size;
  }
}
// تقدير حجم JSON قبل التطبيع باجتياز تكراري مبكر التوقف، دون
// stringify يضاعف ذاكرة بيانات ضخمة أصلًا.
function estimateJsonBytes(raw,limit){
  var total=0,nodes=0,stack=[raw];
  while(stack.length){
    var v=stack.pop();
    nodes++;
    if(nodes>LOAD_LIMITS.jsonNodesMax)return Infinity;
    if(typeof v==='string'){total+=v.length+2;}
    else if(v&&typeof v==='object'){
      if(Array.isArray(v)){
        if(v.length>LOAD_LIMITS.jsonNodesMax)return Infinity;
        total+=2;
        for(var ai=v.length-1;ai>=0;ai--)stack.push(v[ai]);
      }else{
        var keys=Object.keys(v);
        if(keys.length>50000)return Infinity;
        total+=2;
        for(var ki=keys.length-1;ki>=0;ki--){
          total+=keys[ki].length+3;
          stack.push(v[keys[ki]]);
        }
      }
    }else total+=8;
    if(total>limit)return total;
  }
  return total;
}
var LOAD_ANIMATIONS=['none','zoomIn','zoomOut','panRight','panLeft','panUp','panDown','rotate','pulse','fadeIn','kenRight','kenLeft','shake','bounce','flip'];
var LOAD_SIZES=['1080x1080','1080x1350','1080x1920','1920x1080'];
function normalizeLoadedProjectData(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new Error('بيانات المشروع غير صالحة');
  if(estimateJsonBytes(raw,LOAD_LIMITS.jsonBytesMax)>LOAD_LIMITS.jsonBytesMax){
    throw new Error('حجم بيانات المشروع أكبر من الحد المسموح؛ لم يُحمّل شيء وبقي عملك الحالي كما هو');
  }
  if(!Array.isArray(raw.images))throw new Error('بيانات المشروع غير صالحة: لا قائمة وسائط');
  var warnings=[],losses=[],noted={};
  function note(list,key,msg){if(noted[key])return;noted[key]=true;list.push(msg);}
  function clamp(v,min,max,fallback){return clampNumber(v,min,max,fallback);}
  function text(v,max){
    if(typeof v!=='string')return '';
    if(v.length>max)note(warnings,'textTrunc','قُصّت نصوص أطول من الحد المسموح');
    return v.slice(0,max);
  }
  function color(v,fallback){
    return (typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v.trim()))?v.trim():fallback;
  }
  function font(v,fallback){
    var allowed=(typeof ELEMENT_FONTS!=='undefined'?ELEMENT_FONTS.map(function(f){return f.value;}):[]).concat(['serif',"'Cairo',sans-serif"]);
    return allowed.indexOf(v)>=0?v:fallback;
  }
  function safePath(v){
    if(typeof v!=='string'||!v||v.length>LOAD_LIMITS.pathLen)return null;
    if(v.charAt(0)==='/'||v.indexOf('\\')>-1||/[\s\u0000-\u001f]/.test(v))return null;
    var segs=v.split('/');
    for(var si=0;si<segs.length;si++){
      if(!segs[si]||segs[si]==='.'||segs[si]==='..')return null;
    }
    return v;
  }
  var totalDataBytes=0;
  function mediaUrl(v,kind){
    if(typeof v!=='string'||!v)return null;
    if(v.indexOf('data:')===0){
      var bytes=dataUrlApproxBytes(v);
      if(bytes>mediaKindLimit(kind)){note(losses,'dataTooBig','أُسقطت وسائط مضمّنة أكبر من حد حجمها');return null;}
      totalDataBytes+=bytes;
      if(totalDataBytes>LOAD_LIMITS.totalBytesMax){note(losses,'totalTooBig','أُسقطت وسائط فوق حد الحجم الإجمالي للمشروع');return null;}
      return v;
    }
    if(v.length>LOAD_LIMITS.urlLen){note(losses,'urlTooLong','أُسقطت روابط وسائط غير صالحة الطول');return null;}
    return v;
  }
  var rawImages=raw.images;
  if(rawImages.length>MAX_MEDIA_ITEMS){
    losses.push('المشروع فيه '+rawImages.length+' عنصر؛ سيُحمّل أول '+MAX_MEDIA_ITEMS+' فقط (الحد الأقصى)');
    rawImages=rawImages.slice(0,MAX_MEDIA_ITEMS);
  }
  var images=[];
  var seenItemIds={};
  rawImages.forEach(function(saved,i){
    if(!saved||typeof saved!=='object'||(saved.type!=='video'&&saved.type!=='image')){
      note(losses,'badItem','أُسقطت عناصر وسائط غير صالحة النوع');
      return;
    }
    var isVideo=saved.type==='video';
    var item={
      _origIndex:i,
      _id:(typeof saved._id==='string'&&saved._id.length<=64)?saved._id:null,
      type:saved.type,
      src:mediaUrl(saved.src,isVideo?'video':'image'),
      storagePath:safePath(saved.storagePath),
      animation:LOAD_ANIMATIONS.indexOf(saved.animation)>=0?saved.animation:(isVideo?'fadeIn':'none'),
      duration:clamp(saved.duration,0.1,LOAD_LIMITS.itemDurationMax,isVideo?18:3),
      originalDuration:isFinite(parseFloat(saved.originalDuration))?clamp(saved.originalDuration,0.1,3600,null):null,
      customDuration:isFinite(parseFloat(saved.customDuration))&&parseFloat(saved.customDuration)>0?clamp(saved.customDuration,0.1,LOAD_LIMITS.itemDurationMax,null):null,
      rotation:clamp(saved.rotation,-360,360,0),
      flipH:!!saved.flipH,flipV:!!saved.flipV,
      animationSpeed:clamp(saved.animationSpeed!==undefined?saved.animationSpeed:saved.speed,0.25,4,1),
      playbackRate:clamp(saved.playbackRate!==undefined?saved.playbackRate:saved.speed,0.25,4,1),
      crop:null,trim:null,
      filter:(saved.filter==='none'||PRESET_FILTER_CSS[saved.filter])?saved.filter:'none',
      colorAdjust:normalizeColorAdjust(saved.colorAdjust),
      sceneTransition:normalizeSceneTransition(saved.sceneTransition),
      sourceId:(typeof saved.sourceId==='string'&&saved.sourceId.length<=128)?saved.sourceId:null
    };
    item.speed=isVideo?item.playbackRate:item.animationSpeed;
    if(item._id){
      if(seenItemIds[item._id]){
        note(warnings,'dupId','وُجدت معرّفات عناصر مكررة؛ أُعيد توليد المكرر منها');
        item._id=null;
      }else seenItemIds[item._id]=true;
    }
    if(saved.crop&&typeof saved.crop==='object'&&parseFloat(saved.crop.w)>0&&parseFloat(saved.crop.h)>0){
      item.crop={
        x:clamp(saved.crop.x,0,20000,0),y:clamp(saved.crop.y,0,20000,0),
        w:clamp(saved.crop.w,1,20000,1),h:clamp(saved.crop.h,1,20000,1)
      };
    }
    if(saved.trim&&typeof saved.trim==='object'&&isFinite(parseFloat(saved.trim.start))&&isFinite(parseFloat(saved.trim.end))&&parseFloat(saved.trim.end)>parseFloat(saved.trim.start)){
      var tStart=clamp(saved.trim.start,0,3600,0);
      var tEnd=clamp(saved.trim.end,tStart+0.1,tStart+LOAD_LIMITS.itemDurationMax,tStart+0.1);
      if(tEnd!==parseFloat(saved.trim.end))note(warnings,'trimClamp','قُصّت مدد قص فيديو فوق الحد المسموح');
      item.trim={start:tStart,end:tEnd,duration:tEnd-tStart};
    }
    if((isFinite(parseFloat(saved.duration))&&parseFloat(saved.duration)>LOAD_LIMITS.itemDurationMax)||
       (isFinite(parseFloat(saved.customDuration))&&parseFloat(saved.customDuration)>LOAD_LIMITS.itemDurationMax)){
      note(warnings,'durClamp','قُصّت مدد عناصر فوق '+LOAD_LIMITS.itemDurationMax+' ثانية للعنصر');
    }
    images.push(item);
  });
  var origToNew={};
  images.forEach(function(it,newIdx){origToNew[it._origIndex]=newIdx;});
  var layout=(typeof LAYOUTS!=='undefined'&&LAYOUTS.find(function(l){return l.id===raw.currentLayout;}))?raw.currentLayout:'single';
  var cells=(typeof LAYOUTS!=='undefined'?(LAYOUTS.find(function(l){return l.id===layout;})||{cells:[1]}).cells.length:1);
  var sceneCount=Math.max(1,Math.ceil(images.length/cells));
  function sceneIndex(v){
    if(v===null||v===undefined||v===''||v==='all')return null;
    var n=parseInt(v,10);
    if(!isFinite(n)||n<0||n>=sceneCount){note(warnings,'sceneIdx','عُدّلت عناصر مرتبطة بمشاهد غير موجودة لتظهر في كل المشاهد');return null;}
    return n;
  }
  function elementList(rawList,max,kind){
    if(rawList!==undefined&&!Array.isArray(rawList)){note(losses,kind+'Bad','أُسقطت قائمة عناصر غير صالحة');return [];}
    var list=Array.isArray(rawList)?rawList:[];
    if(list.length>max){
      losses.push('عدد '+(kind==='text'?'النصوص':'الملصقات')+' '+list.length+' فوق الحد؛ سيُحمّل أول '+max+' فقط');
      list=list.slice(0,max);
    }
    var out=[];
    var seenElIds={};
    list.forEach(function(el){
      if(!el||typeof el!=='object'){note(losses,kind+'Item','أُسقطت عناصر غير صالحة');return;}
      var content=kind==='text'?text(el.text,LOAD_LIMITS.textLen):text(el.emoji,LOAD_LIMITS.stickerLen);
      if(!content){note(losses,kind+'Empty','أُسقطت عناصر فارغة');return;}
      var norm={
        id:(typeof el.id==='string'&&el.id.length<=64)?el.id:null,
        x:clamp(el.x,-0.25,1.25,0.5),y:clamp(el.y,-0.25,1.25,0.5),
        size:clamp(el.size,3,30,kind==='text'?8:15),
        rotation:clamp(el.rotation,-180,180,0),
        color:color(el.color,kind==='text'?'#ffffff':null),
        font:font(el.font,kind==='text'?"'Cairo',sans-serif":'serif'),
        scene:sceneIndex(el.scene)
      };
      if(norm.id){
        if(seenElIds[norm.id]){note(warnings,kind+'DupId','وُجدت معرّفات عناصر مكررة؛ أُعيد توليد المكرر منها');norm.id=null;}
        else seenElIds[norm.id]=true;
      }
      if(kind==='text'){norm.text=content;norm.shadow=!!el.shadow;}
      else norm.emoji=content;
      out.push(norm);
    });
    return out;
  }
  var textElements=elementList(raw.textElements,LOAD_LIMITS.textElements,'text');
  var stickers=elementList(raw.stickers,LOAD_LIMITS.stickers,'sticker');
  // مدة إجمالية: تقدير مدة المشاهد وقصّ تناسبي فوق الحد حتى لا
  // يتحول مشروع معدّ إلى تصدير/معاينة بلا نهاية.
  function itemSceneDur(it){
    if(it.customDuration)return it.customDuration;
    if(it.type==='video'&&it.trim)return (it.trim.end-it.trim.start)/it.playbackRate;
    // مرآة getItemSceneDuration: مدة تساوي الأصلية مع سرعة مختلفة
    // تعني أن المدة الفعلية مقسومة على playbackRate؛ تجاهلها كان
    // يسمح بإجمالي فعلي حتى 7200 ثانية بدل 1800.
    if(it.type==='video'&&it.playbackRate!==1&&it.originalDuration&&
       Math.abs(it.duration-it.originalDuration)<0.01){
      return it.duration/it.playbackRate;
    }
    return it.duration;
  }
  var totalDur=0;
  for(var sc=0;sc<sceneCount;sc++){
    var md=0;
    for(var k=0;k<cells;k++){
      var it2=images[sc*cells+k];
      if(it2)md=Math.max(md,itemSceneDur(it2));
    }
    totalDur+=md;
  }
  if(totalDur>LOAD_LIMITS.totalDurationMax){
    var factor=LOAD_LIMITS.totalDurationMax/totalDur;
    images.forEach(function(it){
      it.duration=Math.max(0.1,it.duration*factor);
      if(it.originalDuration)it.originalDuration=Math.max(0.1,it.originalDuration*factor);
      if(it.customDuration)it.customDuration=Math.max(0.1,it.customDuration*factor);
      if(it.trim){it.trim.end=it.trim.start+Math.max(0.1,(it.trim.end-it.trim.start)*factor);it.trim.duration=it.trim.end-it.trim.start;}
    });
    warnings.push('مدة المشروع الإجمالية فوق '+LOAD_LIMITS.totalDurationMax+' ثانية؛ قُصّت مدد العناصر تناسبيًا');
  }
  var audioUrls={},videoUrls={};
  ['record','upload','music'].forEach(function(key){
    var u=mediaUrl(raw.audioUrls&&raw.audioUrls[key],'audio');
    if(u)audioUrls[key]=u;
    else if(raw.audioUrls&&raw.audioUrls[key])note(losses,'audioUrl','أُسقط رابط صوت غير صالح أو فوق حد الحجم');
  });
  if(raw.videoUrls&&typeof raw.videoUrls==='object'){
    // فهارس صالحة فقط، لا اجتياز مفاتيح كائن معدّ بلا حد.
    for(var vkey=0;vkey<MAX_MEDIA_ITEMS;vkey++){
      var vidx=origToNew[vkey];
      if(vidx===undefined||raw.videoUrls[vkey]===undefined)continue;
      var vu=mediaUrl(raw.videoUrls[vkey],'video');
      if(vu)videoUrls[vidx]=vu;
    }
  }
  var storagePaths={audio:{},video:{},image:{},watermark:null};
  var rawPaths=(raw.storagePaths&&typeof raw.storagePaths==='object')?raw.storagePaths:{};
  ['record','upload','music'].forEach(function(key){
    var pth=safePath(rawPaths.audio&&rawPaths.audio[key]);
    if(pth)storagePaths.audio[key]=pth;
  });
  ['video','image'].forEach(function(group){
    var src=rawPaths[group];
    if(!src||typeof src!=='object')return;
    for(var pkey=0;pkey<MAX_MEDIA_ITEMS;pkey++){
      var pidx=origToNew[pkey];
      if(pidx===undefined||src[pkey]===undefined)continue;
      var pth=safePath(src[pkey]);
      if(pth)storagePaths[group][pidx]=pth;
    }
  });
  storagePaths.watermark=safePath(rawPaths.watermark);
  var watermark=null;
  if(raw.watermark&&typeof raw.watermark==='object'){
    watermark={
      enabled:!!raw.watermark.enabled,
      type:raw.watermark.type==='image'?'image':'text',
      text:text(raw.watermark.text,LOAD_LIMITS.watermarkTextLen),
      color:color(raw.watermark.color,'#ffffff'),
      size:clamp(raw.watermark.size,2,30,5),
      position:['tl','tr','bl','br'].indexOf(raw.watermark.position)>=0?raw.watermark.position:'br',
      opacity:clamp(raw.watermark.opacity,0,1,0.7),
      hasImage:!!raw.watermark.hasImage,
      imageUrl:mediaUrl(raw.watermark.imageUrl,'watermark')
    };
  }
  var data={
    images:images,
    currentSize:LOAD_SIZES.indexOf(raw.currentSize)>=0?raw.currentSize:'1080x1080',
    currentTransition:SCENE_TRANSITIONS.indexOf(raw.currentTransition)>=0?raw.currentTransition:'fade',
    currentLayout:layout,
    selectedAudio:['record','upload'].indexOf(raw.selectedAudio)>=0?raw.selectedAudio:null,
    hasRecordedAudio:!!raw.hasRecordedAudio,hasAudioUpload:!!raw.hasAudioUpload,hasMusic:!!raw.hasMusic,
    textElements:textElements,stickers:stickers,watermark:watermark,
    backgroundMode:['color','blur','black'].indexOf(raw.backgroundMode)>=0?raw.backgroundMode:'color',
    backgroundCustomColor:color(raw.backgroundCustomColor,'#0f172a'),
    exportQuality:['low','medium','high','ultra'].indexOf(raw.exportQuality)>=0?raw.exportQuality:'medium',
    audioVolumes:normalizeAudioVolumes(raw.audioVolumes),
    audioUrls:audioUrls,videoUrls:videoUrls,storagePaths:storagePaths
  };
  if(raw.currentSize&&data.currentSize!==raw.currentSize)note(warnings,'size','عُدّل مقاس مشروع غير مدعوم إلى 1080x1080');
  return {data:data,warnings:warnings,losses:losses};
}

// تحميل مشروع: نبني الحالة الجديدة كاملة أولًا ولا نلمس العمل
// الحالي ولا currentProjectId إلا بعد النجاح. رمز الجيل يبطل أي
// إكمال متأخر من تحميل سابق.
var projectLoadGeneration=0;
function withTimeout(promise,ms,label){
  return Promise.race([
    promise,
    new Promise(function(_,reject){setTimeout(function(){reject(new Error(label||'انتهت المهلة'));},ms);})
  ]);
}
async function buildLoadedItem(saved,i,data,opts){
  var op=opts.operation||null;
  throwIfCancelled(op);
  function claimBytes(blob,kind){
    if(!blob)return;
    claimLoadBudget(opts._budget,blob.size,kind);
  }
  if(saved.type==='video'){
    var blob=(opts.videoBlobs&&opts.videoBlobs[i])||null;
    if(blob)claimBytes(blob,'video');
    if(!blob){
      var vurl=data.videoUrls&&data.videoUrls[i];
      var vpath=((data.storagePaths||{}).video||{})[i];
      if(!vurl&&!vpath)throw new Error('لا يوجد رابط فيديو صالح');
      var vToken=reserveLoadBudget(opts._budget,'video');
      try{
        var resolvedVideo=await resolveStorageUrl(vurl,vpath);
        throwIfCancelled(op);
        if(!resolvedVideo||!fetchableSavedUrl(resolvedVideo,'video'))throw new Error('رابط الفيديو خارج تخزين ريشة أو غير صالح');
        blob=await fetchBlobWithRetry(resolvedVideo,'الفيديو','video',op,vToken.allowed);
        settleLoadBudget(vToken,blob.size);
      }catch(e){releaseLoadBudget(vToken);throw e;}
    }
    throwIfCancelled(op);
    var url=URL.createObjectURL(blob);
    var video=document.createElement('video');
    video.src=url;video.muted=false;video.playsInline=true;video.preload='metadata';
    await withTimeout(new Promise(function(resolve,reject){
      video.onloadedmetadata=resolve;
      video.onerror=function(){reject(new Error('تعذر قراءة الفيديو'));};
    }),15000,'انتهت مهلة قراءة الفيديو');
    throwIfCancelled(op);
    if(video.videoWidth>8192||video.videoHeight>8192||(video.videoWidth*video.videoHeight)>40000000){
      throw new Error('أبعاد الفيديو أكبر من الحد المسموح');
    }
    try{video.currentTime=saved.trim?saved.trim.start:0.1;}catch(e){}
    var realDuration=video.duration;
    if(!isFinite(realDuration)||realDuration<=0)realDuration=saved.originalDuration||saved.duration||18;
    realDuration=Math.min(realDuration,3600);
    return {
      _id:saved._id||_genId('vid'),
      type:'video',img:video,media:video,originalImg:video,blob:blob,src:url,
      animation:saved.animation||'fadeIn',
      duration:saved.duration||Math.min(realDuration,LOAD_LIMITS.itemDurationMax),
      customDuration:saved.customDuration||null,
      originalDuration:realDuration,
      rotation:saved.rotation||0,flipH:!!saved.flipH,flipV:!!saved.flipV,
      animationSpeed:getAnimationSpeed(saved),playbackRate:getPlaybackRate(saved),speed:getPlaybackRate(saved),
      crop:saved.crop||null,trim:saved.trim||null,filter:saved.filter||'none',
      colorAdjust:normalizeColorAdjust(saved.colorAdjust),
      sceneTransition:normalizeSceneTransition(saved.sceneTransition),
      sourceId:saved.sourceId||hashSourceKey((data.videoUrls&&data.videoUrls[i])||saved.src||('video-'+i))
    };
  }
  var savedImagePath=saved.storagePath||((data.storagePaths||{}).image||{})[i]||null;
  // الصورة تُجلب بحد حجم/مضيف وميزانية محجوزة قبل الجلب ثم تُعرض
  // من Blob محلي؛ يبقى src الرابط المطابق للمسار لحفظ لاحق.
  var displaySrc=null;
  if(saved.src&&saved.src.indexOf('data:')===0){
    if(!fetchableSavedUrl(saved.src,'image')){
      throw new Error('رابط صورة خارج تخزين ريشة أو غير صالح أو فوق حد الحجم');
    }
    claimLoadBudget(opts._budget,dataUrlApproxBytes(saved.src),'image');
    displaySrc=saved.src;
  }else{
    var iToken=reserveLoadBudget(opts._budget,'image');
    try{
      var resolvedSrc=await resolveStorageUrl(saved.src,savedImagePath);
      throwIfCancelled(op);
      if(!resolvedSrc||!fetchableSavedUrl(resolvedSrc,'image')){
        throw new Error('رابط صورة خارج تخزين ريشة أو غير صالح أو فوق حد الحجم');
      }
      var imgBlob=await fetchBlobWithRetry(resolvedSrc,'الصورة','image',op,iToken.allowed);
      settleLoadBudget(iToken,imgBlob.size);
      throwIfCancelled(op);
      displaySrc=URL.createObjectURL(imgBlob);
    }catch(e){releaseLoadBudget(iToken);throw e;}
  }
  var img=new Image();
  await withTimeout(new Promise(function(resolve,reject){
    img.onload=resolve;
    img.onerror=function(){reject(new Error('تعذر تحميل الصورة'));};
    img.src=displaySrc;
  }),15000,'انتهت مهلة تحميل الصورة');
  throwIfCancelled(op);
  if(img.naturalWidth>8192||img.naturalHeight>8192||(img.naturalWidth*img.naturalHeight)>40000000){
    throw new Error('أبعاد الصورة أكبر من الحد المسموح');
  }
  var item={
    _id:saved._id||_genId('img'),
    type:'image',img:img,media:img,originalImg:img,
    src:(saved.src&&saved.src.indexOf('data:')===0)?saved.src:
      (savedImagePath?matchedOwnedUrl(saved.src,savedImagePath,'image'):(fetchableSavedUrl(saved.src,'image')||'')),
    storagePath:savedImagePath,
    storageUrl:savedImagePath?matchedOwnedUrl(saved.src,savedImagePath,'image'):
      ((saved.src&&saved.src.indexOf('data:')!==0&&fetchableSavedUrl(saved.src,'image'))?saved.src:''),
    animation:saved.animation||'none',duration:saved.duration||3,
    customDuration:saved.customDuration||null,
    rotation:saved.rotation||0,flipH:!!saved.flipH,flipV:!!saved.flipV,
    animationSpeed:getAnimationSpeed(saved),playbackRate:getPlaybackRate(saved),speed:getAnimationSpeed(saved),
    crop:saved.crop||null,trim:saved.trim||null,filter:saved.filter||'none',
    colorAdjust:normalizeColorAdjust(saved.colorAdjust),
    sceneTransition:normalizeSceneTransition(saved.sceneTransition),
    sourceId:saved.sourceId||null
  };
  if(saved.crop&&saved.crop.w>0&&saved.crop.h>0){
    var cropped=await regenerateCroppedImage(item,saved.crop);
    throwIfCancelled(op);
    if(cropped){item.img=cropped;item.media=cropped;item._croppedImg=cropped;}
  }
  return item;
}
async function loadProjectData(rawData,opts){
  opts=opts||{};
  if(!rawData)throw new Error('بيانات المشروع فارغة');
  var op=opts.operation||currentOperation()||beginOperation('load');
  opts.operation=op;
  throwIfCancelled(op);
  // تطبيع وحدود قبل أي جلب أو لمس للعمل الحالي.
  var normalized=normalizeLoadedProjectData(rawData);
  var data=normalized.data;
  var warnings=normalized.warnings.slice();
  var failures=normalized.losses.slice();
  // ملفات مسودة الفيديو مفهرسة بترتيبها الأصلي قبل التطبيع.
  if(opts.videoBlobs){
    var remapped={};
    data.images.forEach(function(saved,newIdx){
      var b=opts.videoBlobs[saved._origIndex];
      if(b)remapped[newIdx]=b;
    });
    opts.videoBlobs=remapped;
  }
  opts._budget=createLoadBudget();
  // مطابقة كل رابط لمساره المحفوظ قبل أي جلب/تشغيل: رابط لا يطابق
  // مساره يُستبدل برابط المسار، ورابط مفقود بمسار معروف يُستعاد
  // منه. رابط بلا مسار يبقى لفحص fetchableSavedUrl عند الجلب.
  (function reconcileUrls(){
    var sp=data.storagePaths||{};
    ['record','upload','music'].forEach(function(key){
      var pth=(sp.audio||{})[key];
      if(pth&&data.audioUrls[key]&&!urlMatchesOwnedPath(data.audioUrls[key],pth)){
        data.audioUrls[key]=publicStorageUrl(pth);
      }else if(pth&&!data.audioUrls[key]){
        var recovered=publicStorageUrl(pth);
        if(recovered)data.audioUrls[key]=recovered;
      }
      if(data.audioUrls[key]&&data.audioUrls[key].indexOf('data:')!==0&&
         !fetchableSavedUrl(data.audioUrls[key],'audio')){
        delete data.audioUrls[key];
      }
    });
    data.images.forEach(function(saved,idx){
      var vp=(sp.video||{})[idx];
      if(saved.type==='video'&&vp){
        if(data.videoUrls[idx]&&!urlMatchesOwnedPath(data.videoUrls[idx],vp)){
          data.videoUrls[idx]=publicStorageUrl(vp);
        }else if(!data.videoUrls[idx]){
          var rv=publicStorageUrl(vp);
          if(rv)data.videoUrls[idx]=rv;
        }
      }
      var ip=saved.storagePath||(sp.image||{})[idx];
      if(saved.type!=='video'&&ip&&saved.src&&saved.src.indexOf('data:')!==0&&
         !urlMatchesOwnedPath(saved.src,ip)){
        saved.src=publicStorageUrl(ip);
      }
    });
    if(data.watermark&&data.watermark.imageUrl&&sp.watermark&&
       !urlMatchesOwnedPath(data.watermark.imageUrl,sp.watermark)){
      data.watermark.imageUrl=(data.watermark.type==='image')
        ?publicStorageUrl(sp.watermark):null;
    }
  })();
  var generation=++projectLoadGeneration;
  function stale(){return generation!==projectLoadGeneration;}
  var savedImages=data.images;
  // بناء بتزامن محدود حتى لا تُجلب كل الوسائط دفعة واحدة للذاكرة.
  var built=new Array(savedImages.length).fill(null);
  var nextIndex=0;
  async function buildWorker(){
    while(nextIndex<savedImages.length){
      var i=nextIndex++;
      throwIfCancelled(op);
      try{built[i]=await buildLoadedItem(savedImages[i],i,data,opts);}
      catch(e){
        if(isCancelError(e)||isOperationCancelled(op))throw cancelError();
        failures.push('عنصر '+(i+1)+' ('+(savedImages[i].type==='video'?'فيديو':'صورة')+'): '+(e.message||'فشل التحميل'));
      }
    }
  }
  await Promise.all([buildWorker(),buildWorker(),buildWorker()]);
  throwIfCancelled(op);
  if(stale())return {stale:true,failures:failures,warnings:warnings};
  var newImages=built.filter(Boolean);
  if(savedImages.length>0&&newImages.length===0){
    throw new Error('تعذر تحميل كل عناصر المشروع؛ بقي عملك الحالي كما هو');
  }
  // الصوت: من ملفات مسودة محلية أو جلب الروابط المحفوظة بحدود.
  var urls=data.audioUrls||{};
  var audioBlobs={record:null,upload:null,music:null};
  var audioLabels={record:'التسجيل',upload:'الملف الصوتي',music:'الموسيقى'};
  for(var key of ['record','upload','music']){
    throwIfCancelled(op);
    if(opts.audioBlobs&&opts.audioBlobs[key]){
      var draftBlob=opts.audioBlobs[key];
      try{
        claimLoadBudget(opts._budget,draftBlob.size,'audio');
        audioBlobs[key]=draftBlob;
      }catch(e){
        // فوق الميزانية/الحد: لا يبقى محمّلًا رغم إعلان فشله.
        audioBlobs[key]=null;
        failures.push(audioLabels[key]+': '+(e.message||'تجاوز حد الحجم'));
      }
      continue;
    }
    if(urls[key]){
      var aToken=null;
      try{
        aToken=reserveLoadBudget(opts._budget,'audio');
        var resolvedAudio=await resolveStorageUrl(urls[key],((data.storagePaths||{}).audio||{})[key]);
        throwIfCancelled(op);
        if(!resolvedAudio||!fetchableSavedUrl(resolvedAudio,'audio'))throw new Error('الرابط خارج تخزين ريشة');
        var fetchedAudio=await fetchBlobWithRetry(resolvedAudio,audioLabels[key],'audio',op,aToken.allowed);
        settleLoadBudget(aToken,fetchedAudio.size);
        audioBlobs[key]=fetchedAudio;
      }
      catch(e){
        releaseLoadBudget(aToken);
        audioBlobs[key]=null;
        if(isCancelError(e)||isOperationCancelled(op))throw cancelError();
        failures.push(audioLabels[key]+': تعذر جلبه ('+((e&&e.message)||'خطأ')+')');
      }
    }
  }
  // موسيقى/صوت مذكور في البيانات بلا رابط ولا ملف مسودة = نقص
  // صريح يستوجب موافقة، لا اختفاء صامت.
  if(data.hasMusic&&!audioBlobs.music&&!urls.music&&!(opts.audioBlobs&&opts.audioBlobs.music)){
    failures.push('الموسيقى: مذكورة في المشروع بلا رابط أو ملف');
  }
  if(data.hasRecordedAudio&&!audioBlobs.record&&!urls.record&&!(opts.audioBlobs&&opts.audioBlobs.record)){
    failures.push('التسجيل: مذكور في المشروع بلا رابط أو ملف');
  }
  if(data.hasAudioUpload&&!audioBlobs.upload&&!urls.upload&&!(opts.audioBlobs&&opts.audioBlobs.upload)){
    failures.push('الملف الصوتي: مذكور في المشروع بلا رابط أو ملف');
  }
  throwIfCancelled(op);
  var newWatermark=null;
  if(data.watermark){
    newWatermark={enabled:data.watermark.enabled,type:data.watermark.type,text:data.watermark.text,color:data.watermark.color,size:data.watermark.size,position:data.watermark.position,opacity:data.watermark.opacity,imageUrl:(data.watermark.imageUrl&&fetchableSavedUrl(data.watermark.imageUrl,'watermark'))||null};
    function wmDimsOk(img){
      var ww=img&&(img.naturalWidth||img.width),hh=img&&(img.naturalHeight||img.height);
      return !!ww&&!!hh&&ww<=8192&&hh<=8192&&(ww*hh)<=40000000;
    }
    if(opts.watermarkImageDataUrl){
      newWatermark.imageUrl=null;
      try{
        if(!fetchableSavedUrl(opts.watermarkImageDataUrl,'watermark'))throw new Error('شعار المسودة فوق حد الحجم أو غير صالح');
        claimLoadBudget(opts._budget,dataUrlApproxBytes(opts.watermarkImageDataUrl),'watermark');
        var wmDraftImg=new Image();
        await withTimeout(new Promise(function(resolve,reject){wmDraftImg.onload=resolve;wmDraftImg.onerror=reject;wmDraftImg.src=opts.watermarkImageDataUrl;}),10000,'مهلة الشعار');
        throwIfCancelled(op);
        if(!wmDimsOk(wmDraftImg))throw new Error('أبعاد صورة الشعار أكبر من الحد المسموح');
        newWatermark.img=wmDraftImg;
      }catch(e){
        if(isCancelError(e))throw e;
        failures.push('صورة الشعار: تعذر استرجاعها من المسودة ('+((e&&e.message)||'خطأ')+')');
      }
    } else if(newWatermark.imageUrl){
      var wToken=null;
      try{
        wToken=reserveLoadBudget(opts._budget,'watermark');
        var wmResolved=await resolveStorageUrl(newWatermark.imageUrl,(data.storagePaths||{}).watermark);
        throwIfCancelled(op);
        if(!wmResolved||!fetchableSavedUrl(wmResolved,'watermark'))throw new Error('رابط الشعار خارج تخزين ريشة');
        var wmBlob=await fetchBlobWithRetry(wmResolved,'الشعار','watermark',op,wToken.allowed);
        settleLoadBudget(wToken,wmBlob.size);
        var wmImg=new Image();
        await withTimeout(new Promise(function(resolve,reject){wmImg.onload=resolve;wmImg.onerror=reject;wmImg.src=URL.createObjectURL(wmBlob);}),10000,'مهلة الشعار');
        throwIfCancelled(op);
        if(!wmDimsOk(wmImg)){
          newWatermark.imageUrl=null;
          throw new Error('أبعاد صورة الشعار أكبر من الحد المسموح');
        }
        newWatermark.img=wmImg;
      }catch(e){
        releaseLoadBudget(wToken);
        if(isCancelError(e)||isOperationCancelled(op))throw cancelError();
        failures.push('صورة الشعار: تعذر تحميلها ('+((e&&e.message)||'خطأ')+')');
      }
    } else if(data.watermark.imageUrl){
      failures.push('صورة الشعار: رابطها خارج تخزين ريشة أو فوق حد الحجم');
    } else if(data.watermark.type==='image'&&(data.watermark.hasImage||data.watermark.enabled)){
      // شعار صورة مذكور بلا رابط ولا ملف مسودة = نقص صريح.
      failures.push('صورة الشعار: مذكورة في المشروع بلا رابط أو ملف');
    }
  }
  throwIfCancelled(op);
  if(stale())return {stale:true,failures:failures,warnings:warnings};
  if(data.selectedAudio&&!audioBlobs[data.selectedAudio]){
    failures.push('الصوت المختار غير متاح');
  }
  if((failures.length&&(opts.projectId||opts.requireComplete))||
     (warnings.length&&opts.requireComplete)){
    // استعادة مسودة/نسخ: تحذيرات القصّ كالنقص تستوجب موافقة قبل
    // الاستبدال، حتى لا تُستبدل نسخة كاملة بمقصوصة دون علم.
    var consentParts=[];
    if(failures.length)consentParts.push('تعذر تحميل/أُسقط:\n'+failures.join('\n'));
    if(opts.requireComplete&&warnings.length)consentParts.push('قصّ/تعديل حدود:\n'+warnings.join('\n'));
    var proceedPartial=await appConfirm(consentParts.join('\n\n')+'\n\nالمتابعة ستستبدل عملك الحالي. هل تريد المتابعة؟','تحميل ناقص أو مقصوص','المتابعة',true);
    if(!proceedPartial)throw new Error('أُلغي التحميل؛ بقي عملك الحالي كما هو');
    throwIfCancelled(op);
    if(stale())return {stale:true,failures:failures,warnings:warnings};
  }
  // فحص أخير قبل الالتزام: إلغاء وصل حتى هذه اللحظة يمنع الاستبدال.
  throwIfCancelled(op);
  if(stale())return {stale:true,failures:failures,warnings:warnings};

  // ===== الالتزام: من هنا فقط تتغير الحالة الحالية =====
  images=newImages;
  recordedAudioBlob=audioBlobs.record;
  audioUpload=audioBlobs.upload;
  musicFile=audioBlobs.music;
  selectedAudio=null;
  if(data.selectedAudio==='record'&&recordedAudioBlob)selectedAudio='record';
  else if(data.selectedAudio==='upload'&&audioUpload)selectedAudio='upload';
  textElements=data.textElements;
  stickers=data.stickers;
  watermark=newWatermark;
  window._wmImgCache=newWatermark&&newWatermark.img?newWatermark.img:null;
  lastLoadedAudioUrls=Object.assign({},urls);
  // إعادة فهرسة روابط/مسارات الوسائط على العناصر التي نجحت فعلًا،
  // حتى لا تنزاح بعد تحميل جزئي وتشير لعنصر آخر عند الحفظ.
  var keptIndices=[];
  built.forEach(function(b,idx){if(b)keptIndices.push(idx);});
  function remapIndexObj(obj){
    var out={};
    keptIndices.forEach(function(origIdx,newIdx){
      if(obj&&obj[origIdx]!==undefined)out[newIdx]=obj[origIdx];
    });
    return out;
  }
  lastLoadedVideoUrls=remapIndexObj(data.videoUrls||{});
  lastLoadedStoragePaths=JSON.parse(JSON.stringify(data.storagePaths||{}));
  lastLoadedStoragePaths.video=remapIndexObj((data.storagePaths||{}).video||{});
  lastLoadedStoragePaths.image=remapIndexObj((data.storagePaths||{}).image||{});
  currentProjectId=opts.projectId||null;
  currentSize=data.currentSize;
  currentTransition=data.currentTransition;
  currentLayout=data.currentLayout;
  backgroundMode=data.backgroundMode;
  backgroundCustomColor=data.backgroundCustomColor;
  exportQuality=data.exportQuality;
  audioVolumes=normalizeAudioVolumes(data.audioVolumes);
  selectedImageIndex=images.length?0:-1;
  previewState.scene=0;
  document.querySelectorAll('#sizeOptions .opt-btn').forEach(function(b){b.classList.toggle('active',b.dataset.size===currentSize);});
  document.querySelectorAll('#transitionOptions .opt-btn').forEach(function(b){b.classList.toggle('active',b.dataset.transition===currentTransition);});
  document.querySelectorAll('#qualityOptions .opt-btn').forEach(function(b){b.classList.toggle('active',b.dataset.quality===exportQuality);});
  syncAudioUI();
  if(audioBlobs.upload){var un=document.getElementById('audioUploadName');if(un)un.textContent='ملف صوتي مسترجع';}
  if(audioBlobs.music){var mn=document.getElementById('musicName');if(mn)mn.textContent='موسيقى مسترجعة';}
  document.getElementById('wmPreviewInfo').classList.toggle('section-hidden',!(watermark&&watermark.img));
  if(watermark&&watermark.type)setWmType(watermark.type);
  document.getElementById('wmOn').classList.toggle('active',!!(watermark&&watermark.enabled));
  document.getElementById('wmOff').classList.toggle('active',!!(watermark&&watermark.enabled));
  document.getElementById('wmContent').classList.toggle('section-hidden',!(watermark&&watermark.enabled));
  images.forEach(rememberMedia);
  suppressDirtyTracking=true;
  renderImagesGrid();renderLayouts();updateButtons();updateInfo();renderElementsList();pushHistory();
  suppressDirtyTracking=false;
  if(opts.dirty){projectDirty=true;updateDraftStatus(opts.dirtyStatus||'تغييرات غير محفوظة');}
  else markProjectClean(opts.projectId?'محفوظ في حسابك':'');
  document.dispatchEvent(new CustomEvent('resha:selectionChanged'));
  if(failures.length||warnings.length){
    var notes=[];
    if(failures.length)notes.push('تعذر تحميل/أُسقط:\n'+failures.join('\n'));
    if(warnings.length)notes.push('تعديلات حدود آمنة:\n'+warnings.join('\n'));
    showAppDialog({title:'تم التحميل مع تنبيهات',message:notes.join('\n\n'),confirmText:'حسنًا',cancelText:'إغلاق'});
  } else if(!opts.quiet)showToast('تم تحميل المشروع ✅');
  return {failures:failures,warnings:warnings};
}

window.closeProjects=function(){document.getElementById('projectsOverlay').classList.remove('active');};

var currentGalleryFilter='all';
var currentGalleryProject=null;
var currentViewProjectId=null;
var GALLERY_CATEGORIES=[{id:'all',name:'الكل'},{id:'عام',name:'عام'},{id:'ريلز',name:'ريلز'},{id:'ستوري',name:'ستوري'},{id:'منشور',name:'منشور'},{id:'إعلان',name:'إعلان'},{id:'مناسبات',name:'مناسبات'}];

async function openGallery(){
  if(!currentUser){showToast('سجّل دخول');return;}
  document.getElementById('galleryOverlay').classList.add('active');
  buildGalleryCategories();
  await loadGallery();
  document.getElementById('gallerySearch').oninput=debounce(loadGallery,400);
  document.getElementById('gallerySort').onchange=loadGallery;
}

function buildGalleryCategories(){
  var bar=document.getElementById('galleryCategories');
  bar.innerHTML='';
  GALLERY_CATEGORIES.forEach(function(cat){
    var btn=document.createElement('button');
    btn.className='tab-btn'+(cat.id===currentGalleryFilter?' active':'');
    btn.textContent=cat.name;
    btn.onclick=function(){
      currentGalleryFilter=cat.id;
      bar.querySelectorAll('.tab-btn').forEach(function(b){b.classList.remove('active');});
      btn.classList.add('active');loadGallery();
    };
    bar.appendChild(btn);
  });
}

async function loadGallery(){
  var list=document.getElementById('galleryList');
  list.innerHTML='<div class="empty-hint">جاري التحميل...</div>';
  try{
    var search=document.getElementById('gallerySearch').value.trim();
    var sortBy=document.getElementById('gallerySort').value;

    // ✅ 1. جلب المحظورين (اتجاهين) — سياسة آمنة: فشل الخدمة
    // لا يعني قائمة فارغة؛ لا نعرض المعرض حتى لا تظهر مشاريع
    // مستخدمين محظورين. الحل الجذري فلترة خادمية (انظر supabase/README).
    var blockedIds=[];
    if(currentUser){
      var blockR=null;
      try{blockR=await sb.rpc('get_blocked_users');}
      catch(e){blockR={error:e};}
      if(!blockR||blockR.error||!Array.isArray(blockR.data)){
        console.warn('تعذّر جلب قائمة الحظر:',blockR&&blockR.error);
        list.innerHTML='';
        var failHint=document.createElement('div');failHint.className='empty-hint';
        failHint.textContent='تعذّر التحقق من قائمة الحظر، فأوقفنا تحميل المعرض حمايةً لك. ';
        var retryBtn=document.createElement('button');retryBtn.type='button';
        retryBtn.textContent='إعادة المحاولة';retryBtn.onclick=function(){loadGallery();};
        failHint.appendChild(retryBtn);list.appendChild(failHint);
        return;
      }
      blockedIds=blockR.data.map(function(b){return b.blocked_user_id;}).filter(Boolean);
    }

    // ✅ 2. بناء الاستعلام
    var query=sb.from('projects')
      .select('id,name,thumbnail,created_at,user_id,views,likes_count,category')
      .eq('is_public',true)
      .or('is_hidden.is.null,is_hidden.eq.false');

    // ✅ 3. فلترة المحظورين
    if(blockedIds.length>0){
      query=query.not('user_id','in','('+blockedIds.join(',')+')');
    }

    if(currentGalleryFilter!=='all')query=query.eq('category',currentGalleryFilter);
    if(search){
      // تهريب محارف نمط ilike حتى يُبحث عنها حرفيًا لا كبدائل.
      var escapedSearch=search.slice(0,100).replace(/\\/g,'\\\\').replace(/%/g,'\\%').replace(/_/g,'\\_');
      query=query.ilike('name','%'+escapedSearch+'%');
    }
    if(sortBy==='likes')query=query.order('likes_count',{ascending:false});
    else if(sortBy==='views')query=query.order('views',{ascending:false});
    else query=query.order('created_at',{ascending:false});
    query=query.limit(60);
    var r=await query;
    if(r.error)throw r.error;
    var data=r.data;
    if(!data||data.length===0){list.innerHTML='<div class="empty-hint">لا توجد نتائج</div>';return;}
    // بناء DOM بـ textContent وروابط آمنة فقط: بيانات المعرض تأتي
    // من مستخدمين آخرين، فلا تُحقن في HTML ولا في onclick نصي.
    list.innerHTML='';
    var grid=document.createElement('div');grid.className='gallery-grid';
    data.forEach(function(p){
      var author=p.user_id?String(p.user_id).substring(0,8):'مستخدم';
      var card=document.createElement('div');card.className='gallery-card';
      card.setAttribute('role','button');card.tabIndex=0;
      card.setAttribute('aria-label','عرض مشروع '+(p.name||''));
      card.onclick=function(){viewProject(p.id);};
      card.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();viewProject(p.id);}};
      var thumb=document.createElement('img');thumb.className='gallery-thumb';thumb.alt='';
      var safeThumb=safeGalleryImageUrl(p.thumbnail);
      if(safeThumb)thumb.src=safeThumb;
      var info=document.createElement('div');info.className='gallery-info';
      var title=document.createElement('div');title.className='gallery-title';title.textContent=p.name||'';
      var authorEl=document.createElement('div');authorEl.className='gallery-author';authorEl.textContent='👤 '+author;
      var meta=document.createElement('div');
      meta.style.cssText='display:flex;gap:8px;margin-top:6px;font-size:10px;color:#64748b;font-weight:700;';
      var likes=document.createElement('span');likes.textContent='❤️ '+(Number(p.likes_count)||0);
      var views=document.createElement('span');views.textContent='👁️ '+(Number(p.views)||0);
      meta.appendChild(likes);meta.appendChild(views);
      if(p.category){
        var cat=document.createElement('span');
        cat.style.cssText='background:#f1f5f9;padding:2px 6px;border-radius:4px;';
        cat.textContent=p.category;
        meta.appendChild(cat);
      }
      info.appendChild(title);info.appendChild(authorEl);info.appendChild(meta);
      card.appendChild(thumb);card.appendChild(info);
      grid.appendChild(card);
    });
    list.appendChild(grid);
  } catch(err){
    console.error('خطأ التحميل:',err);
    list.innerHTML='<div class="empty-hint">فشل التحميل</div>';
  }
}

async function viewProject(id,countView){
  if(!currentUser){showToast('سجّل دخول');return;}
  currentViewProjectId=id;
  document.getElementById('viewProjectOverlay').classList.add('active');
  document.getElementById('viewProjectPreview').innerHTML='<div style="color:#64748b;font-weight:700;">جاري التحميل...</div>';
  document.getElementById('viewProjectInfo').innerHTML='';
  try{
    var r=await sb.from('projects').select('*').eq('id',id).single();
    if(r.error)throw r.error;
    var p=r.data;
    if(p.is_hidden&&p.user_id!==currentUser.id){
      currentViewProjectId=null;currentGalleryProject=null;
      document.getElementById('viewProjectTitle').textContent='مشروع مخفي';
      document.getElementById('viewProjectPreview').textContent='هذا المشروع مخفي';
      document.getElementById('viewProjectInfo').innerHTML='';
      return;
    }
    currentGalleryProject=p;
    // المشاهدة تُحسب بعد التأكد أن المشروع غير مخفي لغير المالك.
    if(countView!==false&&!p.is_hidden){
      var viewRpc=await sb.rpc('increment_views',{pid:id});
      if(viewRpc.error)console.warn('تعذر حساب المشاهدة',viewRpc.error);
    }
    document.getElementById('viewProjectTitle').textContent=p.name;
    var author=p.user_id?p.user_id.substring(0,8):'مستخدم';
    var likeR=await sb.from('likes').select('id').eq('project_id',id).eq('user_id',currentUser.id).maybeSingle();
    var isLiked=likeR.data!=null;
    var preview=document.getElementById('viewProjectPreview');
    preview.innerHTML='';
    var safeThumb=safeGalleryImageUrl(p.thumbnail);
    if(safeThumb){
      var previewImg=document.createElement('img');
      previewImg.src=safeThumb;previewImg.alt='';
      previewImg.style.cssText='max-width:100%;max-height:300px;border-radius:8px;';
      preview.appendChild(previewImg);
    } else {
      var noPreview=document.createElement('div');
      noPreview.style.color='#64748b';noPreview.textContent='لا توجد معاينة';
      preview.appendChild(noPreview);
    }
    var infoBox=document.getElementById('viewProjectInfo');
    infoBox.innerHTML='';
    [['المبدع','👤 '+author],
     ['الإعجابات','❤️ '+(Number(p.likes_count)||0)],
     ['المشاهدات','👁️ '+(Number(p.views)||0)],
     ['التصنيف',p.category||'عام']].forEach(function(row){
      var rowEl=document.createElement('div');rowEl.className='info-row';
      var label=document.createElement('span');label.textContent=row[0];
      var value=document.createElement('span');value.className='info-row-value';value.textContent=row[1];
      rowEl.appendChild(label);rowEl.appendChild(value);
      infoBox.appendChild(rowEl);
    });
    var likeBtn=document.querySelector('#viewProjectOverlay .btn-export');
    if(likeBtn){
      if(isLiked){likeBtn.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg> إزالة';likeBtn.style.background='#64748b';}
      else{likeBtn.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg> إعجاب';likeBtn.style.background='#10b981';}
      likeBtn.dataset.liked=isLiked?'1':'0';
    }
  } catch(err){console.error(err);showToast('فشل التحميل');}
}

async function likeCurrentProject(){
  if(!currentUser||!currentViewProjectId)return;
  var btn=document.querySelector('#viewProjectOverlay .btn-export');
  var isLiked=btn.dataset.liked==='1';
  try{
    if(isLiked){
      var r=await sb.from('likes').delete().eq('project_id',currentViewProjectId).eq('user_id',currentUser.id);
      if(r.error)throw r.error;
      showToast('تم إزالة الإعجاب');
    } else {
      var r=await sb.from('likes').insert({project_id:currentViewProjectId,user_id:currentUser.id});
      if(r.error)throw r.error;
      showToast('❤️ تم الإعجاب');
    }
    viewProject(currentViewProjectId,false);loadGallery();
  } catch(err){console.error(err);showToast('فشل');}
}

async function copyCurrentProject(){
  if(blockWhileCommitting('نسخ مشروع آخر'))return;
  if(!currentGalleryProject)return;
  if(!(await appConfirm('نسخ هذا المشروع للتعديل عليه؟ سيصبح نسخة جديدة غير محفوظة في حسابك حتى تحفظها.','نسخ المشروع','نسخ')))return;
  if(!(await confirmDiscardDirty('نسخ مشروع آخر')))return;
  closeViewProject();
  var op=beginOperation('copy');
  showLoading('جاري النسخ...',op);
  try{
    await loadProjectData(currentGalleryProject.data,{dirty:true,requireComplete:true,operation:op});
    showToast('✅ تم نسخ المشروع');
  }
  catch(err){
    console.error(err);
    showToast(isCancelError(err)?'تم إلغاء النسخ؛ بقي عملك الحالي كما هو':'فشل النسخ: '+(err.message||'خطأ'));
  }
  finally{hideLoading(op);}
}

function closeViewProject(){
  document.getElementById('viewProjectOverlay').classList.remove('active');
  currentViewProjectId=null;currentGalleryProject=null;
}

window.viewProject=viewProject;
window.likeCurrentProject=likeCurrentProject;
window.copyCurrentProject=copyCurrentProject;
window.closeViewProject=closeViewProject;
window.closeGallery=function(){document.getElementById('galleryOverlay').classList.remove('active');};

document.getElementById('saveProjectBtn').addEventListener('click',saveProject);
document.getElementById('myProjectsBtn').addEventListener('click',openProjects);
document.getElementById('galleryBtn').addEventListener('click',openGallery);

var cameraStream=null,cameraRecorder=null,cameraChunks=[];
var cameraTimerInterval=null,cameraStartTime=0,cameraMeasuredDuration=0;
var cameraFacing='environment',cameraMaxDuration=30,cameraFlashOn=false,cameraMuted=false;

window.openCamera=async function(){
  if(!canAddMedia()){showToast('الحد الأقصى '+MAX_MEDIA_ITEMS+' عنصر؛ احذف عنصرًا قبل التصوير');return;}
  try{
    await startCameraStream();
    document.getElementById('cameraOverlay').classList.add('active');
    document.body.style.overflow='hidden';
  } catch(err){console.error(err);showToast('لم يتم السماح بالكاميرا');}
};

async function startCameraStream(){
  if(cameraStream)cameraStream.getTracks().forEach(t=>t.stop());
  const constraints={
    video:{facingMode:cameraFacing,width:{ideal:1280,max:1280},height:{ideal:720,max:720},frameRate:{ideal:30,max:30}},
    audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,sampleRate:44100,channelCount:1}
  };
  cameraStream=await navigator.mediaDevices.getUserMedia(constraints);
  const preview=document.getElementById('cameraPreview');
  preview.srcObject=cameraStream;
  await preview.play();
  applyCameraMuteState();
}

function applyCameraMuteState(){
  if(!cameraStream)return;
  cameraStream.getAudioTracks().forEach(function(t){t.enabled=!cameraMuted;});
  var btn=document.getElementById('cameraMuteBtn');
  if(btn){
    if(cameraMuted){btn.textContent='🔇 الصوت مكتوم';btn.classList.add('muted');}
    else{btn.textContent='🔊 الصوت مفعّل';btn.classList.remove('muted');}
  }
}

window.toggleCameraMute=function(){
  cameraMuted=!cameraMuted;applyCameraMuteState();
  showToast(cameraMuted?'تم كتم الصوت':'تم تفعيل الصوت');
};

window.closeCamera=function(){
  if(cameraRecorder&&cameraRecorder.state==='recording')stopCameraRecording();
  if(cameraStream){cameraStream.getTracks().forEach(t=>t.stop());cameraStream=null;}
  document.getElementById('cameraPreview').srcObject=null;
  document.getElementById('cameraOverlay').classList.remove('active');
  document.body.style.overflow='';
  if(cameraTimerInterval){clearInterval(cameraTimerInterval);cameraTimerInterval=null;}
  document.getElementById('cameraTimer').textContent='00:00';
  document.getElementById('cameraRecordBtn').classList.remove('recording');
};

window.switchCamera=async function(){
  cameraFacing=cameraFacing==='environment'?'user':'environment';
  try{await startCameraStream();}
  catch(err){cameraFacing=cameraFacing==='environment'?'user':'environment';showToast('لم يتم تبديل الكاميرا');}
};

window.toggleCameraFlash=function(){
  if(!cameraStream)return;
  const track=cameraStream.getVideoTracks()[0];
  const cap=track.getCapabilities?track.getCapabilities():{};
  if(!cap.torch){showToast('الفلاش غير متاح');return;}
  cameraFlashOn=!cameraFlashOn;
  track.applyConstraints({advanced:[{torch:cameraFlashOn}]}).catch(()=>{});
  document.getElementById('cameraFlashBtn').style.background=cameraFlashOn?'#fbbf24':'rgba(255,255,255,.15)';
};

window.toggleCameraRecording=function(){
  if(cameraRecorder&&cameraRecorder.state==='recording')stopCameraRecording();
  else startCameraRecording();
};

function startCameraRecording(){
  if(!cameraStream)return;
  cameraChunks=[];
  applyCameraMuteState();
  var mimeOptions=['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4;codecs=avc1','video/mp4','video/webm;codecs=h264','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
  var mimeType='';
  for(var i=0;i<mimeOptions.length;i++){if(MediaRecorder.isTypeSupported(mimeOptions[i])){mimeType=mimeOptions[i];break;}}
  var options=mimeType?{mimeType:mimeType}:{};
  try{cameraRecorder=new MediaRecorder(cameraStream,options);}
  catch(err){showToast('التسجيل غير مدعوم');return;}
  cameraRecorder.ondataavailable=function(e){if(e.data.size>0)cameraChunks.push(e.data);};
  cameraRecorder.onstop=async function(){
    var actualType=cameraRecorder.mimeType||mimeType||'video/webm';
    var blob=new Blob(cameraChunks,{type:actualType});
    var measured=cameraMeasuredDuration||((Date.now()-cameraStartTime)/1000);
    await addVideoToProject(blob,actualType,measured);
  };
  cameraMeasuredDuration=0;
  cameraRecorder.start();
  cameraStartTime=Date.now();
  document.getElementById('cameraRecordBtn').classList.add('recording');
  cameraTimerInterval=setInterval(updateCameraTimer,100);
}

function stopCameraRecording(){
  if(cameraStartTime)cameraMeasuredDuration=Math.min(cameraMaxDuration,(Date.now()-cameraStartTime)/1000);
  if(cameraRecorder&&cameraRecorder.state==='recording')cameraRecorder.stop();
  if(cameraTimerInterval){clearInterval(cameraTimerInterval);cameraTimerInterval=null;}
  document.getElementById('cameraRecordBtn').classList.remove('recording');
}

function updateCameraTimer(){
  const elapsed=Math.floor((Date.now()-cameraStartTime)/1000);
  const m=Math.floor(elapsed/60).toString().padStart(2,'0');
  const s=(elapsed%60).toString().padStart(2,'0');
  document.getElementById('cameraTimer').textContent=m+':'+s;
  if(elapsed>=cameraMaxDuration){stopCameraRecording();showToast('وصلت للحد الأقصى ('+cameraMaxDuration+' ث)');}
}

// ✅ أضفنا _id
async function addVideoToProject(blob,mimeType,measuredDuration){
  if(!canAddMedia()){showToast('الحد الأقصى '+MAX_MEDIA_ITEMS+' عنصر؛ لم تتم إضافة الفيديو');return;}
  var camOp=beginOperation('camera');
  showLoading('جاري تحضير الفيديو...',camOp);
  try{
    mimeType=mimeType||blob.type||'video/webm';
    var ext='webm';
    if(mimeType.indexOf('mp4')>-1)ext='mp4';
    else if(mimeType.indexOf('webm')>-1)ext='webm';
    var file=new File([blob],'camera-'+Date.now()+'.'+ext,{type:mimeType});
    var url=URL.createObjectURL(file);
    var video=document.createElement('video');
    video.src=url;
    video.muted=false;video.playsInline=true;video.preload='metadata';
    await new Promise(function(res,rej){
      video.onloadedmetadata=function(){res();};
      video.onerror=function(){rej(new Error('فشل تحميل الفيديو'));};
      setTimeout(function(){rej(new Error('انتهت المهلة'));},10000);
    });
    // تسجيلات WebM قد تعطي duration=Infinity؛ نجرّب قفزة بعيدة
    // لإجبار المتصفح على حساب المدة، ونعتمد الزمن المقاس عند الحاجة.
    if(!isFinite(video.duration)||video.duration<=0){
      await new Promise(function(res){
        var done=false;
        function finish(){if(done)return;done=true;video.removeEventListener('durationchange',finish);video.removeEventListener('seeked',finish);res();}
        video.addEventListener('durationchange',finish);
        video.addEventListener('seeked',finish);
        try{video.currentTime=1e7;}catch(e){finish();}
        setTimeout(finish,1500);
      });
    }
    var cap=measuredDuration?cameraMaxDuration:60;
    var duration=resolveRecordedDuration(video.duration,measuredDuration,cap);
    try{video.currentTime=Math.min(0.1,Math.max(0,duration-0.05));}catch(e){}
    await new Promise(function(res){video.onseeked=function(){res();};setTimeout(res,1500);});
    var item={
      _id:_genId('cam'),
      type:'video',media:video,img:video,src:url,blob:file,
      fileName:'camera-'+Date.now()+'.'+ext,mimeType:mimeType,
      animation:'fadeIn',duration:duration,originalDuration:duration,
      rotation:0,flipH:false,flipV:false,speed:1,animationSpeed:1,playbackRate:1,crop:null,trim:null,filter:'none',colorAdjust:normalizeColorAdjust(null),sceneTransition:null,sourceId:_genId('src')
    };
    item.originalImg=video;
    throwIfCancelled(camOp);
    images.push(item);
    if(selectedImageIndex<0)selectedImageIndex=images.length-1;
    renderImagesGrid();renderLayouts();updateButtons();updateInfo();pushHistory();
    hideLoading(camOp);
    var formatLabel=(ext==='mp4')?'MP4 ✅':'WebM';
    showToast('تمت إضافة الفيديو ('+duration.toFixed(1)+' ث) - '+formatLabel);
    closeCamera();
  } catch(err){console.error(err);hideLoading(camOp);showToast(isCancelError(err)?'تم إلغاء إضافة الفيديو؛ لم يُضف شيء':'فشل إضافة الفيديو: '+(err.message||''));}
}

window.handleCameraFileUpload=async function(event){
  var file=event.target.files[0];event.target.value='';if(!file)return;
  var problem=validateUploadFile(file,'video')||await validateUploadSignature(file,'video');
  if(problem){showToast(problem);return;}
  await addVideoToProject(file,file.type);
};

var dragState={active:false,type:null,index:-1,offsetX:0,offsetY:0};
var selectedElement={type:null,index:-1};

function getCanvasRect(){var canvas=document.getElementById('previewCanvas');return canvas.getBoundingClientRect();}

// ✅ استخدام transform بدل left/top — أداء GPU
function _renderDraggableZones_impl(){
  var wrapper=document.getElementById('draggableZones');
  if(!wrapper)return;
  wrapper.innerHTML='';
  var canvas=document.getElementById('previewCanvas');
  if(!canvas||canvas.style.display==='none')return;
  var rect=canvas.getBoundingClientRect();
  var parentRect=document.getElementById('previewWrapper').getBoundingClientRect();
  var offsetX=rect.left-parentRect.left;
  var offsetY=rect.top-parentRect.top;

  textElements.forEach(function(el,i){
    var zone=document.createElement('div');
    zone.className='draggable-zone active';
    if(selectedElement.type==='text'&&selectedElement.index===i)zone.classList.add('selected');
    var w=Math.min(260,Math.max(140,el.text.length*14)),h=80;
    zone.style.width=w+'px';zone.style.height=h+'px';
    zone.style.left='0px';
    zone.style.top='0px';
    zone.style.transform='translate('+(offsetX+el.x*rect.width-w/2)+'px,'+(offsetY+el.y*rect.height-h/2)+'px)';
    zone.style.willChange='transform';
    zone.dataset.type='text';zone.dataset.index=i;
    var del=document.createElement('button');
    del.textContent='×';
    del.style.cssText='position:absolute;top:-8px;right:-8px;width:24px;height:24px;background:#ef4444;color:#fff;border:2px solid #fff;border-radius:50%;cursor:pointer;font-weight:900;font-size:13px;line-height:1;padding:0;z-index:11;';
    del.onclick=function(e){e.stopPropagation();textElements.splice(i,1);selectedElement={type:null,index:-1};renderElementsList();renderDraggableZones();pushHistory();activateCanvasForDrag();showToast('تم حذف النص');};
    zone.appendChild(del);
    attachDragEvents(zone);
    wrapper.appendChild(zone);
  });

  stickers.forEach(function(el,i){
    var zone=document.createElement('div');
    zone.className='draggable-zone active';
    if(selectedElement.type==='sticker'&&selectedElement.index===i)zone.classList.add('selected');
    var size=80;
    zone.style.width=size+'px';zone.style.height=size+'px';
    zone.style.left='0px';
    zone.style.top='0px';
    zone.style.transform='translate('+(offsetX+el.x*rect.width-size/2)+'px,'+(offsetY+el.y*rect.height-size/2)+'px)';
    zone.style.willChange='transform';
    zone.dataset.type='sticker';zone.dataset.index=i;
    var del=document.createElement('button');
    del.textContent='×';
    del.style.cssText='position:absolute;top:-8px;right:-8px;width:24px;height:24px;background:#ef4444;color:#fff;border:2px solid #fff;border-radius:50%;cursor:pointer;font-weight:900;font-size:13px;line-height:1;padding:0;z-index:11;';
    del.onclick=function(e){e.stopPropagation();stickers.splice(i,1);selectedElement={type:null,index:-1};renderElementsList();renderDraggableZones();pushHistory();activateCanvasForDrag();showToast('تم حذف الملصق');};
    zone.appendChild(del);
    attachDragEvents(zone);
    wrapper.appendChild(zone);
  });
}

function renderDraggableZones(){setTimeout(_renderDraggableZones_impl,30);}
window._renderDraggableZones=renderDraggableZones;

function startDrag(e){
  var zone=e.currentTarget;
  var type=zone.dataset.type;
  var index=parseInt(zone.dataset.index);
  var touch=e.touches?e.touches[0]:e;
  var rect=getCanvasRect();
  var item=type==='text'?textElements[index]:stickers[index];
  if(!item)return;
  dragState.active=true;dragState.type=type;dragState.index=index;
  dragState.offsetX=(touch.clientX-rect.left)/rect.width-item.x;
  dragState.offsetY=(touch.clientY-rect.top)/rect.height-item.y;
  selectedElement.type=type;selectedElement.index=index;
  zone.classList.add('dragging');
  document.getElementById('previewWrapper').classList.add('dragging');
  e.preventDefault();e.stopPropagation();
}

function moveDrag(e){
  if(!dragState.active)return;
  var touch=e.touches?e.touches[0]:e;
  var rect=getCanvasRect();
  var newX=(touch.clientX-rect.left)/rect.width-dragState.offsetX;
  var newY=(touch.clientY-rect.top)/rect.height-dragState.offsetY;
  newX=Math.max(0.05,Math.min(0.95,newX));
  newY=Math.max(0.05,Math.min(0.95,newY));
  var item=dragState.type==='text'?textElements[dragState.index]:stickers[dragState.index];
  if(item){
    item.x=newX;item.y=newY;
    _updateZonePosition(dragState.type,dragState.index,newX,newY);
    // الإطار والعنصر يتحركان معًا: إعادة رسم مخنوقة بـ rAF.
    if(!dragState.redrawQueued){
      dragState.redrawQueued=true;
      requestAnimationFrame(function(){dragState.redrawQueued=false;redrawStaticPreview();});
    }
  }
  e.preventDefault();
}

// ✅ لا redrawStaticPreview هنا — فقط حرّك الـ zone
function _updateZonePosition(type,index,x,y){
  var zones=document.querySelectorAll('.draggable-zone');
  var target=null;
  zones.forEach(function(z){
    if(z.dataset.type===type&&parseInt(z.dataset.index)===index)target=z;
  });
  if(!target)return;
  var canvas=document.getElementById('previewCanvas');
  var rect=canvas.getBoundingClientRect();
  var parentRect=document.getElementById('previewWrapper').getBoundingClientRect();
  var offsetX=rect.left-parentRect.left;
  var offsetY=rect.top-parentRect.top;
  var w=target.offsetWidth;
  var h=target.offsetHeight;
  var targetLeft=offsetX+x*rect.width-w/2;
  var targetTop=offsetY+y*rect.height-h/2;
  target.style.transform='translate('+targetLeft+'px,'+targetTop+'px)';
  // ⚠️ لا نستدعي redrawStaticPreview — نحفظ الأداء
}

// ✅ redrawStaticPreview مرة واحدة بعد انتهاء السحب
function endDrag(e){
  if(!dragState.active)return;
  dragState.active=false;
  var wrapper=document.getElementById('previewWrapper');
  if(wrapper)wrapper.classList.remove('dragging');
  document.querySelectorAll('.draggable-zone.dragging').forEach(function(z){z.classList.remove('dragging');});
  redrawStaticPreview();
  pushHistory();
}

function attachDragEvents(zone){
  zone.addEventListener('mousedown',startDrag);
  zone.addEventListener('touchstart',startDrag,{passive:false});
}

document.addEventListener('mousemove',moveDrag);
document.addEventListener('touchmove',moveDrag,{passive:false});
document.addEventListener('mouseup',endDrag);
document.addEventListener('touchend',endDrag);

function redrawStaticPreview(){
  var canvas=document.getElementById('previewCanvas');
  if(!canvas||canvas.style.display==='none')return;
  var ctx=canvas.getContext('2d');
  var sz=currentSize.split('x');
  var w=parseInt(sz[0]),h=parseInt(sz[1]);
  var ps=Math.min(400/w,400/h,1);
  canvas.width=w*ps;canvas.height=h*ps;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  var scene=Math.max(0,Math.min(previewState.scene||0,Math.max(0,getSceneCount()-1)));
  if(images.length>0){
    var layout=LAYOUTS.find(function(l){return l.id===currentLayout;});
    var ip=layout?layout.cells.length:1;
    drawLayout(ctx,scene*ip,canvas.width,canvas.height,1,0.5);
  }
  drawOverlays(ctx,canvas.width,canvas.height,scene);
}

// ===== جولة ضبط المونتاج: خط زمني، نسخ/تقسيم/دمج، ألوان، صوت =====
var _timelineSignature='';
function cloneMediaItem(item){
  var clone={
    _id:_genId(item.type==='video'?'vid':'img'),
    type:item.type||'image',
    animation:item.animation,duration:item.duration,
    originalDuration:item.originalDuration,
    customDuration:item.customDuration||null,
    rotation:item.rotation||0,flipH:!!item.flipH,flipV:!!item.flipV,
    animationSpeed:getAnimationSpeed(item),playbackRate:getPlaybackRate(item),
    speed:item.type==='video'?getPlaybackRate(item):getAnimationSpeed(item),
    crop:item.crop?JSON.parse(JSON.stringify(item.crop)):null,
    trim:item.trim?JSON.parse(JSON.stringify(item.trim)):null,
    filter:item.filter||'none',
    colorAdjust:normalizeColorAdjust(item.colorAdjust),
    sceneTransition:normalizeSceneTransition(item.sceneTransition),
    sourceId:item.sourceId||null,
    src:item.src,blob:item.blob||null,
    fileName:item.fileName,mimeType:item.mimeType
  };
  if(item.type==='video'){
    // عنصر فيديو مستقل للنسخة: مشاركة العنصر نفسه تربط موضعي
    // التشغيل والصوت بين المشهدين.
    var v=document.createElement('video');
    v.src=item.src;v.muted=false;v.playsInline=true;v.preload='metadata';
    v.volume=normalizeAudioVolumes(audioVolumes).video;
    var seekTo=clone.trim?clone.trim.start:0.1;
    v.addEventListener('loadedmetadata',function(){
      try{v.currentTime=Math.min(seekTo,Math.max(0,(v.duration||seekTo+0.1)-0.05));}catch(e){}
    },{once:true});
    clone.img=v;clone.media=v;clone.originalImg=v;
  } else {
    clone.img=item.img;clone.media=item.media||item.img;
    clone.originalImg=item.originalImg||item.img;
    if(item._croppedImg)clone._croppedImg=item._croppedImg;
  }
  rememberMedia(clone);
  return clone;
}
function refreshAfterSceneEdit(selectIndex){
  if(typeof selectIndex==='number')selectedImageIndex=selectIndex;
  renderImagesGrid();renderLayouts();updateButtons();updateInfo();updateAnimateTab();
  syncMontageControls();
  if(!isPreviewing&&selectedImageIndex>=0)showSceneStatic(sceneIndexForItem(selectedImageIndex));
  pushHistory();
  document.dispatchEvent(new CustomEvent('resha:selectionChanged'));
}
window.duplicateSelectedScene=function(){
  if(selectedImageIndex<0||!images[selectedImageIndex]){showToast('اختر مشهدًا أولًا');return;}
  if(!canAddMedia()){showToast('وصلت للحد الأقصى '+MAX_MEDIA_ITEMS+' عنصر');return;}
  var clone=cloneMediaItem(images[selectedImageIndex]);
  images.splice(selectedImageIndex+1,0,clone);
  refreshAfterSceneEdit(selectedImageIndex+1);
  showToast('تم نسخ المشهد بكل إعداداته');
};
window.splitSelectedVideo=function(){
  var item=images[selectedImageIndex];
  if(!item||item.type!=='video'){showToast('التقسيم يعمل على الفيديو فقط');return;}
  if(!canAddMedia()){showToast('وصلت للحد الأقصى '+MAX_MEDIA_ITEMS+' عنصر');return;}
  var rate=getPlaybackRate(item);
  var start=item.trim?item.trim.start:0;
  var end=item.trim?item.trim.end:(item.originalDuration||(item.media&&isFinite(item.media.duration)?item.media.duration:item.duration));
  var previewSourceTime=null;
  var scene=sceneIndexForItem(selectedImageIndex);
  if(previewState.scene===scene&&(isPreviewing||previewState.pausedElapsed>0)){
    var elapsed=previewState.paused?previewState.pausedElapsed:(Date.now()-previewState.sceneStart)/1000;
    if(isFinite(elapsed)&&elapsed>=0)previewSourceTime=start+elapsed*rate;
  }
  var split=chooseSplitTime(start,end,previewSourceTime);
  if(split===null){showToast('هذا القص قصير جدًا للتقسيم بأمان');return;}
  var parts=computeSplitTrim(start,end,split,rate,item.customDuration);
  if(!parts){showToast('تعذّر تقسيم هذا الفيديو');return;}
  var second=cloneMediaItem(item);
  var originalTransition=item.sceneTransition;
  item.trim=parts.firstTrim;
  item.duration=parts.firstDuration;
  item.customDuration=parts.firstCustomDuration;
  // لا انتقال بين نصفي نفس اللقطة؛ انتقال الخروج الأصلي يبقى
  // على النصف الثاني.
  item.sceneTransition='none';
  second.trim=parts.secondTrim;
  second.duration=parts.secondDuration;
  second.customDuration=parts.secondCustomDuration;
  second.sceneTransition=originalTransition;
  if(second.media){
    var seekSecond=function(){try{second.media.currentTime=split;}catch(e){}};
    if(second.media.readyState>=1)seekSecond();
    else second.media.addEventListener('loadedmetadata',seekSecond,{once:true});
  }
  var wasPreviewing=isPreviewing;
  images.splice(selectedImageIndex+1,0,second);
  refreshAfterSceneEdit(selectedImageIndex+1);
  if(wasPreviewing&&sceneIndexForItem(selectedImageIndex)!==scene){
    var total=getTotalDuration();
    if(total>0)window.previewSeek(sceneStartTime(sceneIndexForItem(selectedImageIndex))/total);
  }
  showToast(previewSourceTime!==null&&Math.abs(split-previewSourceTime)<0.001?
    'تم التقسيم عند موضع المعاينة':'تم التقسيم عند منتصف القص');
};
window.mergeSelectedVideo=async function(){
  var item=images[selectedImageIndex];
  var next=images[selectedImageIndex+1];
  var check=canMergeVideoItems(item,next);
  if(!check.ok){showToast(check.reason);return;}
  var settingsDiffer=item.animation!==next.animation||item.filter!==next.filter||
    JSON.stringify(normalizeColorAdjust(item.colorAdjust))!==JSON.stringify(normalizeColorAdjust(next.colorAdjust))||
    (item.rotation||0)!==(next.rotation||0)||!!item.flipH!==!!next.flipH||!!item.flipV!==!!next.flipV;
  if(settingsDiffer&&!(await appConfirm('إعدادات العنصرين مختلفة؛ الدمج سيبقي إعدادات الأول. هل تريد المتابعة؟','دمج المشهدين','دمج',true)))return;
  item.trim=check.trim;
  item.duration=check.duration;
  item.customDuration=check.customDuration;
  item.sceneTransition=next.sceneTransition;
  images.splice(selectedImageIndex+1,1);
  refreshAfterSceneEdit(selectedImageIndex);
  showToast('تم دمج المشهدين');
};
window.deleteSelectedScene=async function(){
  if(selectedImageIndex<0||!images[selectedImageIndex]){showToast('اختر مشهدًا أولًا');return;}
  var scene=sceneIndexForItem(selectedImageIndex)+1;
  if(!(await appConfirm('حذف المشهد '+scene+'؟ يمكنك التراجع بعدها ما دامت الصفحة مفتوحة.','حذف مشهد','حذف',true)))return;
  removeImage(selectedImageIndex);
  if(previewState.scene>=getSceneCount())previewState.scene=Math.max(0,getSceneCount()-1);
  syncMontageControls();
  if(!isPreviewing&&images.length>0)showSceneStatic(previewState.scene);
  showToast('تم حذف المشهد');
};
function updateSceneActionButtons(){
  var item=images[selectedImageIndex];
  var dup=document.getElementById('duplicateSceneBtn');
  var split=document.getElementById('splitSceneBtn');
  var merge=document.getElementById('mergeSceneBtn');
  var del=document.getElementById('deleteSceneBtn');
  if(dup)dup.disabled=!item||!canAddMedia();
  if(split){
    var len=item&&item.type==='video'?
      ((item.trim?item.trim.end:(item.originalDuration||item.duration||0))-(item.trim?item.trim.start:0)):0;
    split.disabled=!item||item.type!=='video'||len<0.4||!canAddMedia();
  }
  if(merge)merge.disabled=!canMergeVideoItems(item,images[selectedImageIndex+1]).ok;
  if(del)del.disabled=!item;
}
function showSceneStatic(scene){
  if(images.length===0)return;
  scene=Math.max(0,Math.min(scene,getSceneCount()-1));
  previewState.scene=scene;
  previewState.pausedElapsed=0;
  previewState.sceneStart=Date.now();
  var canvas=document.getElementById('previewCanvas');
  var empty=document.getElementById('previewEmpty');
  if(!canvas)return;
  var sz=currentSize.split('x');
  var w=parseInt(sz[0]),h=parseInt(sz[1]);
  var ps=Math.min(400/w,400/h,1);
  canvas.width=w*ps;canvas.height=h*ps;
  canvas.style.display='block';
  if(empty)empty.style.display='none';
  var ip=getItemsPerScene();
  for(var k=0;k<ip;k++){
    var it=images[scene*ip+k];
    if(it&&it.type==='video'&&it.media){
      var target=it.trim?it.trim.start:0.1;
      if(Math.abs((it.media.currentTime||0)-target)>0.05){
        it.media.addEventListener('seeked',function(){redrawStaticPreview();},{once:true});
        try{it.media.currentTime=target;}catch(e){}
      }
    }
  }
  var ctx=canvas.getContext('2d');
  ctx.clearRect(0,0,canvas.width,canvas.height);
  drawLayout(ctx,scene*ip,canvas.width,canvas.height,1,0.5);
  drawOverlays(ctx,canvas.width,canvas.height,scene);
  updatePreviewProgressUI();
  updateTimelineCurrent();
  if(typeof renderDraggableZones==='function')renderDraggableZones();
}
window.goToScene=function(scene){
  if(images.length===0)return;
  scene=Math.max(0,Math.min(scene,getSceneCount()-1));
  var ip=getItemsPerScene();
  if(sceneIndexForItem(selectedImageIndex)!==scene){
    selectedImageIndex=scene*ip;
    document.querySelectorAll('.image-item').forEach(function(el,i){
      el.classList.toggle('selected',i===selectedImageIndex);
    });
    updateAnimateTab();
  }
  if(isPreviewing){
    var total=getTotalDuration();
    window.previewSeek(total>0?sceneStartTime(scene)/total:0);
  } else {
    showSceneStatic(scene);
  }
  syncMontageControls();
  document.dispatchEvent(new CustomEvent('resha:selectionChanged'));
};
function updateTimelineCurrent(){
  var track=document.getElementById('sceneTimeline');
  if(!track)return;
  var selectedScene=sceneIndexForItem(selectedImageIndex);
  track.querySelectorAll('.timeline-scene').forEach(function(el){
    var scene=parseInt(el.dataset.scene,10);
    el.classList.toggle('current',scene===previewState.scene);
    el.classList.toggle('selected',scene===selectedScene);
    if(scene===previewState.scene)el.setAttribute('aria-current','true');
    else el.removeAttribute('aria-current');
  });
}
function renderTimeline(){
  var track=document.getElementById('sceneTimeline');
  var totalLabel=document.getElementById('timelineTotal');
  if(!track)return;
  var scenes=getSceneCount();
  if(scenes>0&&previewState.scene>=scenes)previewState.scene=scenes-1;
  if(previewState.scene<0)previewState.scene=0;
  var durations=[];
  for(var i=0;i<scenes;i++)durations.push(getSceneDuration(i));
  var model=sceneTimelineModel(durations);
  if(totalLabel)totalLabel.textContent='المدة الكلية '+model.total.toFixed(1)+' ث';
  var signature=JSON.stringify({
    layout:currentLayout,durations:durations,
    items:images.map(function(it){
      return[it._id,it.type,it.filter,normalizeColorAdjust(it.colorAdjust),
        it.rotation,it.flipH,it.flipV,it.trim?it.trim.start:null,it.crop,
        normalizeSceneTransition(it.sceneTransition)];
    })
  });
  if(signature===_timelineSignature){updateTimelineCurrent();updateSceneActionButtons();return;}
  _timelineSignature=signature;
  track.innerHTML='';
  if(images.length===0){
    var hint=document.createElement('div');
    hint.className='timeline-empty';
    hint.textContent='أضف وسائط ليظهر الخط الزمني للمشاهد';
    track.appendChild(hint);
    track.style.minWidth='100%';
    updateSceneActionButtons();
    return;
  }
  track.style.minWidth='max(100%, '+(scenes*72)+'px, '+Math.min(2800,Math.round(model.total*28))+'px)';
  var ip=getItemsPerScene();
  durations.forEach(function(duration,scene){
    var item=images[scene*ip];
    var block=document.createElement('button');
    block.type='button';
    block.className='timeline-scene';
    block.dataset.scene=scene;
    block.style.flexGrow=String(Math.max(0.1,duration));
    block.setAttribute('aria-label','المشهد '+(scene+1)+'، مدته '+duration.toFixed(1)+' ثانية');
    if(item){
      var thumb;
      if(item.type==='video'){
        thumb=document.createElement('video');
        thumb.src=item.src;thumb.muted=true;thumb.playsInline=true;thumb.preload='metadata';
        var seekTo=item.trim?item.trim.start:0.1;
        thumb.addEventListener('loadedmetadata',function(){
          try{thumb.currentTime=Math.min(seekTo,Math.max(0,(thumb.duration||seekTo+0.1)-0.05));}catch(e){}
        },{once:true});
      } else {
        thumb=document.createElement('img');
        thumb.src=(item._croppedImg&&item._croppedImg.src)?item._croppedImg.src:item.src;
        thumb.alt='';
      }
      thumb.className='timeline-thumb';
      var css=getItemFilterCss(item);
      if(css)thumb.style.filter=css;
      var transform='rotate('+(item.rotation||0)+'deg)';
      if(item.flipH)transform+=' scaleX(-1)';
      if(item.flipV)transform+=' scaleY(-1)';
      thumb.style.transform=transform;
      block.appendChild(thumb);
    }
    var num=document.createElement('span');
    num.className='timeline-num';num.textContent=scene+1;
    block.appendChild(num);
    var inScene=Math.min(ip,images.length-scene*ip);
    if(inScene>1){
      var count=document.createElement('span');
      count.className='timeline-count';count.textContent=inScene+' عناصر';
      block.appendChild(count);
    }
    var own=item?normalizeSceneTransition(item.sceneTransition):null;
    if(own&&scene<scenes-1){
      var trans=document.createElement('span');
      trans.className='timeline-transition';
      trans.textContent=own==='none'?'بلا انتقال':(own==='fade'?'تلاشٍ':(own==='zoom'?'تكبير':'انزلاق'));
      block.appendChild(trans);
    }
    var dur=document.createElement('span');
    dur.className='timeline-duration';dur.textContent=duration.toFixed(1)+' ث';
    block.appendChild(dur);
    block.addEventListener('click',function(){window.goToScene(scene);});
    track.appendChild(block);
  });
  updateTimelineCurrent();
  updateSceneActionButtons();
}
function syncColorUI(){
  var item=images[selectedImageIndex];
  var adjust=normalizeColorAdjust(item&&item.colorAdjust);
  [['colorBrightness','brightness'],['colorContrast','contrast'],['colorSaturation','saturation']].forEach(function(pair){
    var input=document.getElementById(pair[0]);
    var label=document.getElementById(pair[0]+'Value');
    if(input){input.value=adjust[pair[1]];input.disabled=!item;}
    if(label)label.textContent=adjust[pair[1]]+'%';
  });
  var reset=document.getElementById('resetColorBtn');
  if(reset)reset.disabled=!item;
}
function syncSceneTransitionUI(){
  var item=images[selectedImageIndex];
  var scene=sceneIndexForItem(selectedImageIndex);
  var label=document.getElementById('sceneTransitionLabel');
  var anchor=item?images[scene*getItemsPerScene()]:null;
  var own=anchor?normalizeSceneTransition(anchor.sceneTransition):null;
  if(label){
    label.textContent=item?
      ('انتقال المشهد '+(scene+1)+' إلى التالي'+(own?' (خاص)':' (الافتراضي)')):
      'انتقال المشهد المحدد إلى التالي';
  }
  var active=item?getSceneTransition(scene):null;
  document.querySelectorAll('#sceneTransitionOptions .opt-btn').forEach(function(btn){
    var isActive=btn.dataset.sceneTransition===active;
    btn.classList.toggle('active',isActive);
    btn.classList.toggle('inherited',isActive&&!own);
    btn.disabled=!item;
    btn.setAttribute('aria-pressed',isActive?'true':'false');
  });
}
function syncAudioVolumeUI(){
  var volumes=normalizeAudioVolumes(audioVolumes);
  [['volumeMusic','music'],['volumeVoice','voice'],['volumeVideo','video']].forEach(function(pair){
    var input=document.getElementById(pair[0]);
    var label=document.getElementById(pair[0]+'Value');
    var pct=Math.round(volumes[pair[1]]*100);
    if(input)input.value=pct;
    if(label)label.textContent=pct+'%';
  });
}
function applyLiveAudioVolumes(){
  var volumes=normalizeAudioVolumes(audioVolumes);
  var hasVoice=!!selectedAudio;
  if(typeof previewState!=='undefined'&&previewState&&previewState.audioEls){
    previewState.audioEls.forEach(function(a){
      try{
        a.volume=a._reshaKind==='music'?effectiveMusicVolume(hasVoice,volumes):volumes.voice;
        a._reshaVolume=a.volume;
      }catch(e){}
    });
  }
  images.forEach(function(it){
    if(it.type==='video'&&it.media){try{it.media.volume=volumes.video;}catch(e){}}
  });
}
function syncMontageControls(){
  syncColorUI();
  syncSceneTransitionUI();
  syncAudioVolumeUI();
  updateSceneActionButtons();
  updateTimelineCurrent();
}
[['colorBrightness','brightness'],['colorContrast','contrast'],['colorSaturation','saturation']].forEach(function(pair){
  var input=document.getElementById(pair[0]);
  if(!input)return;
  input.addEventListener('input',function(){
    var item=images[selectedImageIndex];
    if(!item)return;
    item.colorAdjust=normalizeColorAdjust(item.colorAdjust);
    item.colorAdjust[pair[1]]=parseInt(this.value,10);
    var label=document.getElementById(pair[0]+'Value');
    if(label)label.textContent=this.value+'%';
    markProjectDirty();
    var css=getItemFilterCss(item);
    var gridItem=document.querySelectorAll('.image-item')[selectedImageIndex];
    var gridMedia=gridItem?gridItem.querySelector('img,video'):null;
    if(gridMedia)gridMedia.style.filter=css;
    var scene=sceneIndexForItem(selectedImageIndex);
    var block=document.querySelector('.timeline-scene[data-scene="'+scene+'"]');
    var thumb=block?block.querySelector('.timeline-thumb'):null;
    if(thumb&&scene*getItemsPerScene()===selectedImageIndex)thumb.style.filter=css;
    if(!isPreviewing){
      var canvas=document.getElementById('previewCanvas');
      if(canvas&&canvas.style.display!=='none')redrawStaticPreview();
      else showSceneStatic(scene);
    }
  });
  input.addEventListener('change',function(){
    if(!images[selectedImageIndex])return;
    pushHistory();updateInfo();
  });
});
window.resetColorAdjust=function(){
  var item=images[selectedImageIndex];
  if(!item)return;
  item.colorAdjust=normalizeColorAdjust(null);
  syncColorUI();renderImagesGrid();
  if(!isPreviewing)redrawStaticPreview();
  pushHistory();updateInfo();
  showToast('تمت إعادة ضبط الألوان');
};
document.querySelectorAll('#sceneTransitionOptions .opt-btn').forEach(function(btn){
  btn.addEventListener('click',function(){
    if(selectedImageIndex<0)return;
    var scene=sceneIndexForItem(selectedImageIndex);
    var anchor=images[scene*getItemsPerScene()];
    if(!anchor)return;
    anchor.sceneTransition=normalizeSceneTransition(this.dataset.sceneTransition);
    syncSceneTransitionUI();updateInfo();pushHistory();
    var labels={'none':'بلا انتقال','fade':'تلاشٍ','slideRight':'انزلاق','zoom':'تكبير'};
    showToast('انتقال المشهد '+(scene+1)+': '+(labels[anchor.sceneTransition]||anchor.sceneTransition));
  });
});
[['volumeMusic','music'],['volumeVoice','voice'],['volumeVideo','video']].forEach(function(pair){
  var input=document.getElementById(pair[0]);
  if(!input)return;
  input.addEventListener('input',function(){
    audioVolumes=normalizeAudioVolumes(audioVolumes);
    audioVolumes[pair[1]]=parseInt(this.value,10)/100;
    var label=document.getElementById(pair[0]+'Value');
    if(label)label.textContent=this.value+'%';
    markProjectDirty();
    applyLiveAudioVolumes();
  });
  input.addEventListener('change',function(){pushHistory();});
});
document.addEventListener('resha:selectionChanged',syncMontageControls);
document.addEventListener('resha:historyChanged',function(){
  syncMontageControls();
  renderTimeline();
});
function editorOverlayOpen(){
  if(document.querySelector('.app-dialog-overlay'))return true;
  var ids=['cropOverlay','projectsOverlay','galleryOverlay','viewProjectOverlay','cameraOverlay','trimOverlay','loadingOverlay'];
  for(var i=0;i<ids.length;i++){
    var el=document.getElementById(ids[i]);
    if(el&&el.classList.contains('active'))return true;
  }
  var consent=document.getElementById('consentOverlay');
  if(consent&&consent.style.display==='flex')return true;
  var auth=document.getElementById('authOverlay');
  if(auth&&!auth.classList.contains('hidden'))return true;
  return false;
}
document.addEventListener('keydown',function(e){
  if(e.ctrlKey||e.metaKey||e.altKey||isExporting||editorOverlayOpen())return;
  var t=e.target;
  if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable))return;
  if(e.code==='Space'||e.key===' '){
    if(images.length===0)return;
    e.preventDefault();
    if(isPreviewing)window.togglePreviewPause();
    else window.previewVideo();
  } else if(e.key==='Delete'){
    if(selectedImageIndex<0)return;
    e.preventDefault();
    window.deleteSelectedScene();
  }
});
function syncPreviewPin(){
  var card=document.getElementById('previewCard');
  var btn=document.getElementById('previewPinBtn');
  var pinned=true;
  try{pinned=localStorage.getItem('resha-preview-pinned')!=='false';}catch(e){}
  if(card)card.classList.toggle('preview-unpinned',!pinned);
  if(btn){
    btn.textContent=pinned?'📌 مثبتة':'📌 تثبيت';
    btn.setAttribute('aria-pressed',pinned?'true':'false');
  }
}
window.togglePreviewPin=function(){
  var card=document.getElementById('previewCard');
  var pinned=card?card.classList.contains('preview-unpinned'):false;
  try{localStorage.setItem('resha-preview-pinned',pinned?'true':'false');}catch(e){}
  syncPreviewPin();
};
syncPreviewPin();
syncMontageControls();
renderTimeline();

// ===== مسودة محلية IndexedDB: لا تُرفع لأي خادم =====
// المسودة مرتبطة بمعرّف المستخدم في المفتاح وفي المحتوى معًا؛
// لا تُعرض ولا تُستعاد لمستخدم مختلف، وتُمسح عند تسجيل الخروج
// وحذف الحساب وتبديل الحساب. مسودة قديمة بلا مالك معروف تُحذف
// دون عرضها على أي أحد.
var DRAFT_DB_NAME='resha-local-draft';
var DRAFT_STORE='drafts';
var DRAFT_LEGACY_KEY='current';
function draftKeyForUser(uid){return 'current:'+uid;}
var draftSaveTimer=null;
var draftSaveInFlight=false;
var draftSavePromise=null;
var draftSaveQueued=false;
var draftErrorShown=false;
var draftOfferedForUserId=null;
var preservedDraftUserId=null; // مسودة أصلية لا تُكتب فوقها بعد استعادة ناقصة/مقصوصة
var draftGeneration=0;
function openDraftDb(){
  return new Promise(function(resolve,reject){
    if(!window.indexedDB){reject(new Error('IndexedDB غير متاح'));return;}
    var req=indexedDB.open(DRAFT_DB_NAME,1);
    req.onupgradeneeded=function(){
      if(!req.result.objectStoreNames.contains(DRAFT_STORE))req.result.createObjectStore(DRAFT_STORE);
    };
    req.onsuccess=function(){resolve(req.result);};
    req.onerror=function(){reject(req.error||new Error('تعذر فتح IndexedDB'));};
  });
}
function draftDbOp(mode,action){
  return openDraftDb().then(function(db){
    return new Promise(function(resolve,reject){
      var settled=false,result;
      function done(fn,val){if(settled)return;settled=true;try{db.close();}catch(e){}fn(val);}
      var tx;
      try{tx=db.transaction(DRAFT_STORE,mode);}
      catch(e){done(reject,e);return;}
      var req;
      try{req=action(tx.objectStore(DRAFT_STORE));}
      catch(e){try{tx.abort();}catch(_){}done(reject,e);return;}
      // نجاح الطلب وحده لا يضمن اكتمال المعاملة؛ لا نعلن النجاح
      // إلا عند transaction.oncomplete.
      req.onsuccess=function(){result=req.result;};
      req.onerror=function(){/* tx.onerror/onabort يرفضان */};
      tx.oncomplete=function(){done(resolve,result);};
      tx.onerror=function(){done(reject,tx.error||req.error||new Error('فشلت معاملة IndexedDB'));};
      tx.onabort=function(){done(reject,tx.error||req.error||new Error('أُلغيت معاملة IndexedDB'));};
    });
  });
}
function serializeLocalDraft(uid){
  var data=getProjectData();
  data.audioUrls=Object.assign({},lastLoadedAudioUrls);
  data.videoUrls=Object.assign({},lastLoadedVideoUrls);
  data.storagePaths=JSON.parse(JSON.stringify(lastLoadedStoragePaths||{}));
  var videoBlobs={};
  data.images.forEach(function(saved,i){
    if(saved.type!=='video'&&images[i]&&images[i].storagePath&&images[i].storageUrl){
      saved.src=images[i].storageUrl;saved.storagePath=images[i].storagePath;
    }
    if(saved.type==='video'){
      saved.src=null;
      if(images[i]&&images[i].blob)videoBlobs[i]=images[i].blob;
    }
  });
  var watermarkImageDataUrl=null;
  if(watermark&&watermark.img&&!watermark.imageUrl){
    try{
      var wmW=watermark.img.naturalWidth||watermark.img.width;
      var wmH=watermark.img.naturalHeight||watermark.img.height;
      if(!wmW||!wmH||wmW>8192||wmH>8192||(wmW*wmH)>40000000)throw new Error('أبعاد الشعار فوق الحد');
      var c=document.createElement('canvas');
      c.width=watermark.img.naturalWidth||watermark.img.width;
      c.height=watermark.img.naturalHeight||watermark.img.height;
      c.getContext('2d').drawImage(watermark.img,0,0);
      watermarkImageDataUrl=c.toDataURL('image/png');
      if(watermarkImageDataUrl&&dataUrlApproxBytes(watermarkImageDataUrl)>mediaKindLimit('watermark'))watermarkImageDataUrl=null;
    }catch(e){}
  }
  return {
    version:2,
    userId:uid,
    savedAt:Date.now(),
    projectId:currentProjectId,
    data:data,
    videoBlobs:videoBlobs,
    audioBlobs:{record:recordedAudioBlob,upload:audioUpload,music:musicFile},
    watermarkImageDataUrl:watermarkImageDataUrl
  };
}
function hasDraftableWork(){
  return images.length>0||textElements.length>0||stickers.length>0||!!recordedAudioBlob||!!audioUpload||!!musicFile;
}
async function saveLocalDraft(){
  if(currentUser&&preservedDraftUserId===currentUser.id){
    updateDraftStatus('المسودة الأصلية محفوظة دون كتابة فوقها — احفظ في حسابك أو امسحها لاستئناف الحفظ المحلي');
    return;
  }
  if(draftSaveInFlight){draftSaveQueued=true;return draftSavePromise;}
  if(!currentUser||!projectDirty)return;
  if(!hasDraftableWork())return;
  var uid=currentUser.id;
  var generation=draftGeneration;
  draftSaveInFlight=true;
  draftSavePromise=(async function(){
    try{
      var draft=serializeLocalDraft(uid);
      // تبدّل المستخدم أو مُسحت المسودة أثناء التجهيز: لا كتابة.
      if(generation!==draftGeneration||!currentUser||currentUser.id!==uid)return;
      await draftDbOp('readwrite',function(store){return store.put(draft,draftKeyForUser(uid));});
      draftErrorShown=false;
      if(projectDirty&&currentUser&&currentUser.id===uid)updateDraftStatus('مسودة محلية محفوظة على هذا الجهاز');
    }catch(e){
      console.warn('تعذر حفظ المسودة المحلية',e);
      updateDraftStatus('تغييرات غير محفوظة — تعذر حفظ المسودة المحلية');
      if(!draftErrorShown){
        draftErrorShown=true;
        showToast('تعذر حفظ المسودة المحلية (قد تكون المساحة ممتلئة)؛ التحرير مستمر، احفظ في حسابك قريبًا');
      }
    }finally{
      draftSaveInFlight=false;
      draftSavePromise=null;
      // تعديلات حدثت أثناء الحفظ: أعد الحفظ فورًا بأحدث حالة حتى
      // لا يضيع آخر تعديل، ما دام نفس المستخدم والجيل.
      if(draftSaveQueued){
        draftSaveQueued=false;
        if(projectDirty&&generation===draftGeneration&&currentUser&&currentUser.id===uid)saveLocalDraft();
      }
    }
  })();
  return draftSavePromise;
}
function scheduleDraftSave(){
  if(!currentUser)return;
  if(preservedDraftUserId===currentUser.id)return;
  if(draftSaveInFlight)draftSaveQueued=true;
  if(draftSaveTimer)clearTimeout(draftSaveTimer);
  draftSaveTimer=setTimeout(saveLocalDraft,800);
}
// مسح مسودة مستخدم بعينه (+ أي مسودة قديمة بلا مالك). ينتظر كتابة
// جارية أولًا حتى لا تهبط بعد المسح، ويبطل أي حفظ مجدول/متراكم.
async function clearLocalDraftForUser(uid){
  if(!uid)return true;
  draftGeneration++;
  draftSaveQueued=false;
  if(draftSaveTimer){clearTimeout(draftSaveTimer);draftSaveTimer=null;}
  if(draftOfferedForUserId===uid)draftOfferedForUserId=null;
  try{
    if(draftSavePromise)await draftSavePromise;
    await draftDbOp('readwrite',function(store){return store.delete(draftKeyForUser(uid));});
    await draftDbOp('readwrite',function(store){return store.delete(DRAFT_LEGACY_KEY);});
    if(preservedDraftUserId===uid)preservedDraftUserId=null;
    return true;
  }catch(e){
    console.warn('تعذر مسح المسودة المحلية',e);
    return false;
  }
}
async function clearLocalDraft(){
  var uid=currentUser?currentUser.id:lastKnownUserId;
  if(uid)return clearLocalDraftForUser(uid);
  // بلا مستخدم معروف: امسح القديمة المجهولة فقط.
  try{await draftDbOp('readwrite',function(store){return store.delete(DRAFT_LEGACY_KEY);});return true;}
  catch(e){console.warn('تعذر مسح المسودة المحلية',e);return false;}
}
// مسح مسودة مستخدم إن كانت لمشروع بعينه فقط (حذف مشروع).
// يعيد true إن مُسحت، false إن تعذر، null إن لم تكن لهذا المشروع.
async function clearLocalDraftIfProject(uid,projectId){
  if(!uid||!projectId)return null;
  try{
    var draft=await draftDbOp('readonly',function(store){return store.get(draftKeyForUser(uid));});
    if(!draft||draft.userId!==uid||draft.projectId!==projectId)return null;
    return await clearLocalDraftForUser(uid);
  }catch(e){
    console.warn('تعذر فحص مسودة المشروع المحذوف',e);
    return false;
  }
}
async function maybeOfferDraftRestore(){
  if(blockWhileCommitting('استعادة مسودة'))return;
  if(!currentUser)return;
  var uid=currentUser.id;
  if(draftOfferedForUserId===uid)return;
  draftOfferedForUserId=uid;
  var draft=null;
  try{
    // مسودة قديمة بلا مالك: تُحذف صامتة ولا تُعرض على أي مستخدم.
    var legacy=await draftDbOp('readonly',function(store){return store.get(DRAFT_LEGACY_KEY);});
    if(legacy)await draftDbOp('readwrite',function(store){return store.delete(DRAFT_LEGACY_KEY);});
    draft=await draftDbOp('readonly',function(store){return store.get(draftKeyForUser(uid));});
  }catch(e){console.warn('تعذر قراءة المسودة المحلية',e);return;}
  if(!draft||!draft.data)return;
  if(draft.userId!==uid){
    // محتوى لا يطابق مالك المفتاح: لا عرض ولا استعادة، ويُحذف.
    await clearLocalDraftForUser(uid);
    draftOfferedForUserId=uid;
    return;
  }
  if(!currentUser||currentUser.id!==uid)return;
  var when=draft.savedAt?new Date(draft.savedAt).toLocaleString('ar'):'';
  var replaceNote=(projectDirty||hasDraftableWork())?' استعادتها ستستبدل عملك الحالي الظاهر.':'';
  var choice=await showAppDialog({
    title:'مسودة محلية',
    message:'وجدنا مسودة محلية محفوظة لحسابك على هذا الجهاز'+(when?' بتاريخ '+when:'')+'. هي غير مرفوعة لأي خادم.'+replaceNote+' هل تريد استعادتها؟',
    confirmText:'استعادة المسودة',cancelText:'تجاهل وحذفها'
  });
  if(!choice){await clearLocalDraftForUser(uid);return;}
  if(!currentUser||currentUser.id!==uid)return;
  var op=beginOperation('draft-restore');
  showLoading('جاري استعادة المسودة...',op);
  try{
    // requireComplete: مسودة ناقصة لا تطمس العمل الحالي إلا بعد
    // موافقة صريحة على المتابعة ناقصًا داخل loadProjectData،
    // وعند الفشل/الإلغاء تبقى المسودة والعمل الحالي كما هما.
    var restoreResult=await loadProjectData(draft.data,{
      projectId:draft.projectId||null,dirty:true,
      dirtyStatus:'مسودة محلية مسترجعة — تغييرات غير محفوظة',
      requireComplete:true,operation:op,
      audioBlobs:draft.audioBlobs||{},videoBlobs:draft.videoBlobs||{},
      watermarkImageDataUrl:draft.watermarkImageDataUrl||null
    });
    if(restoreResult&&restoreResult.stale){
      showToast('تجاوزت استعادة المسودة عملية أحدث؛ بقي عملك الحالي والمسودة كما هما');
    }else if(restoreResult&&((restoreResult.failures&&restoreResult.failures.length)||
       (restoreResult.warnings&&restoreResult.warnings.length))){
      // استعادة ناقصة/مقصوصة: لا كتابة فوق المسودة الأصلية،
      // والحفظ المحلي التلقائي موقوف لهذا المستخدم حتى يحفظ في
      // حسابه أو يمسح المسودة صراحة.
      preservedDraftUserId=uid;
      updateDraftStatus('استُعيدت المسودة ناقصة/مقصوصة — الأصلية محفوظة دون كتابة فوقها');
      showToast('استُعيدت المسودة مع نقص/قصّ؛ المسودة الأصلية محفوظة ولن تُكتب فوقها حتى تحفظ في حسابك');
    }else{
      showToast('تمت استعادة المسودة المحلية');
      scheduleDraftSave();
    }
  }catch(e){
    console.error(e);
    showToast(isCancelError(e)?'تم إلغاء استعادة المسودة؛ بقي عملك الحالي والمسودة كما هما':'فشل استعادة المسودة وبقي عملك الحالي كما هو: '+(e.message||'خطأ'));
  }finally{hideLoading(op);}
}
window.addEventListener('beforeunload',function(e){
  if(projectDirty){e.preventDefault();e.returnValue='';}
});
setInterval(function(){if(projectDirty&&currentUser)saveLocalDraft();},30000);

// ============ Theme Toggle ============
(function initTheme(){
  var saved=localStorage.getItem('resha-theme')||'light';
  if(saved==='dark'){document.documentElement.classList.add('dark-mode');document.body.classList.add('dark-mode');}
})();

window.addEventListener('load',function(){
  var btn=document.getElementById('themeBtn');
  if(!btn)return;
  btn.addEventListener('click',function(){
    var isDark=!document.body.classList.contains('dark-mode');
    document.documentElement.classList.toggle('dark-mode',isDark);
    document.body.classList.toggle('dark-mode',isDark);
    localStorage.setItem('resha-theme',isDark?'dark':'light');
    btn.style.transform='scale(0.9)';
    setTimeout(function(){btn.style.transform='';},150);
    if(typeof showToast==='function'){showToast(isDark?'🌙 الوضع الليلي':'☀️ الوضع النهاري');}
  });
});

// ============ زر الإبلاغ ============
window.reportProject = async function() {
  if (!currentUser) { showToast('سجل دخول أولاً'); return; }
  if (!currentViewProjectId) { showToast('ما فيه مشروع محدد'); return; }
  var reasons = ['🚨 ابتزاز أو تهديد','⚠️ تشهير','🔒 انتهاك خصوصية','👤 تصوير بدون إذن','🚫 محتوى غير لائق','📋 انتهاك حقوق نشر','❓ سبب آخر'];
  var reportValues = await showAppDialog({
    title:'الإبلاغ عن المشروع',confirmText:'إرسال البلاغ',danger:true,
    fields:[
      {name:'reason',label:'سبب الإبلاغ',type:'radio',options:reasons},
      {name:'details',label:'تفاصيل إضافية (اختياري)',type:'textarea',rows:3}
    ]
  });
  if (!reportValues) return;
  var idx = reasons.indexOf(reportValues.reason);
  if (idx < 0) { showToast('اختر سببًا'); return; }
  var details = reportValues.details || '';
  try {
    var result = await sb.from('reports').insert({
      reporter_id: currentUser.id,
      project_id: currentViewProjectId,
      reason: reasons[idx],
      details: details
    });
    if (result.error) throw result.error;
    showToast('✅ تم الإبلاغ — شكراً لك');
    checkAutoHideProject(currentViewProjectId);
  } catch (err) {
    console.error('خطأ الإبلاغ:', err);
    showToast('فشل الإبلاغ');
  }
};

async function checkAutoHideProject(projectId) {
  // ملاحظة خادمية: الإخفاء التلقائي الموثوق مكانه Trigger/دالة في
  // Supabase عند إدخال البلاغ، مع RLS تمنع المستخدم من تعديل مشاريع
  // غيره. هذا المسار من المتصفح محاولة فقط، ولا نعلن النجاح إلا
  // إذا أكّد الخادم تغيير صف فعليًا.
  try {
    var result = await sb.from('reports').select('*', { count: 'exact', head: true }).eq('project_id', projectId);
    if (result.count && result.count >= 3) {
      var upd = await sb.from('projects').update({ is_hidden: true }).eq('id', projectId).select('id');
      if (!upd.error && upd.data && upd.data.length) {
        showToast('🚫 تم إخفاء المشروع تلقائياً');
        if (typeof loadGallery === 'function') loadGallery();
      } else {
        console.warn('لم يؤكد الخادم إخفاء المشروع:', upd.error || 'لا صفوف متأثرة');
      }
    }
  } catch (err) { console.error('خطأ الإخفاء:', err); }
}

// ============ زر الحظر ============
window.blockCurrentUser = async function() {
  if (!currentUser) { showToast('سجل دخول أولاً'); return; }
  if (!currentGalleryProject) { showToast('ما فيه مشروع محدد'); return; }
  var targetUserId = currentGalleryProject.user_id;
  if (!targetUserId) { showToast('ما أقدر أحظر هذا المستخدم'); return; }
  if (targetUserId === currentUser.id) { showToast('ما تقدر تحظر نفسك'); return; }
  if (!(await appConfirm('هل تريد حظر هذا المستخدم؟ لن ترى مشاريعه بعد الآن.','حظر مستخدم','حظر',true))) { return; }
  try {
    var result = await sb.from('blocks').insert({ blocker_id: currentUser.id, blocked_id: targetUserId });
    if (result.error) {
      if (result.error.message && result.error.message.includes('duplicate')) { showToast('محظور من قبل'); return; }
      throw result.error;
    }
    showToast('✅ تم الحظر');
    closeViewProject();
    if (typeof loadGallery === 'function') loadGallery();
  } catch (err) {
    console.error('خطأ الحظر:', err);
    showToast('فشل الحظر');
  }
};

window.addEventListener('resize',function(){setTimeout(renderDraggableZones,200);});
window.addEventListener('orientationchange',function(){setTimeout(renderDraggableZones,400);});

window.addEventListener('load',function(){
  renderLayouts();updateInfo();
  if(!window.MediaRecorder){
    showToast('متصفحك لا يدعم تصدير الفيديو');
    document.getElementById('exportBtn').disabled=true;
  }
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
    var rb=document.getElementById('recordBtn');
    if(rb)rb.disabled=true;
  }
  trackEvent('montage-زيارة');
  setTimeout(function(){suppressDirtyTracking=true;pushHistory();suppressDirtyTracking=false;},500);
  console.log('✅ ريشة المونتاج v7.3 — فلترة الحظر + تحسينات الأداء');
});
