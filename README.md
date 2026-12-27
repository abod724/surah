# ريشة — استديو الصور والفيديو والمونتاج

الموقع المنشور: https://abod724.github.io/surah/

واجهة عربية RTL ثابتة (HTML/CSS/JavaScript دون خطوة بناء).

## الملفات

- `index.html` — الصفحة الرئيسية ومحرر الصور، وتربط المحرر والمونتاج.
- `editor.html` — المحرر.
- `montage.html` / `montage.css` / `montage.js` — استديو المونتاج:
  كاميرا، قص، فلاتر وسرعات، قوالب ونصوص وملصقات، صوت وموسيقى،
  مسودة محلية IndexedDB، خط زمني للمشاهد وتقسيم ودمج، ألوان
  وانتقالات ومستويات صوت، حفظ مشاريع ومعرض عام عبر Supabase،
  وتصدير فيديو وصور.
- `trim-crop.js` — قص الفيديو بخط زمني ومصغّرات.
- `filters-speeds.js` — فلاتر الألوان وسرعات تشغيل الفيديو.
- `about.html` / `privacy.html` / `terms.html` /
  `delete-account.html` — صفحات تعريفية وقانونية وحذف حساب.
- `manifest.json` وأيقونات `resha-192.png` / `resha-512.png` — PWA.
- `supabase/` — نتائج فحص قاعدة البيانات الحية وخطة إصلاحها،
  ومخطط SQL **مقترح وغير مطبّق** (انظر `supabase/README.md`).

للتواصل: nibrasalsd@gmail.com
