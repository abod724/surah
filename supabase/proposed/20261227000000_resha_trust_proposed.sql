-- =====================================================================
-- تنبيه: مقترح غير معتمد — لا يُشغَّل
-- =====================================================================
-- هذا الملف مقترح فقط وغير معتمد، ولم يُطبَّق على أي قاعدة بيانات.
-- نُقل إلى supabase/proposed/ عمدًا خارج supabase/migrations/ حتى
-- لا يطبّقه أي db push آلي على الإنتاج. لا تنقله إلى migrations
-- ولا تشغّله على الإنتاج أو أي بيئة دون اعتماد صريح، ونسخة
-- احتياطية قابلة للاسترجاع، واختبار كامل على staging أولًا
-- (انظر supabase/README.md).
-- =====================================================================

-- =====================================================================
-- ريشة — SQL مقترح لجولة الثقة (البند 18)
-- =====================================================================
-- تحذير: هذا الملف مقترح فقط، وغير مطبّق على مشروع Supabase الحي
-- الخاص بعبدالله. لا تشغّله على الإنتاج مباشرة.
--
-- قبل أي تشغيل:
--   1) راجع supabase/README.md كاملًا (فحوصات قبلية، نسخ احتياطي،
--      اختبار على staging، تحقق بعد التطبيق، وخطة rollback).
--   2) خذ نسخة احتياطية / نقطة استرجاع (PITR) وتحقق أنها قابلة
--      للاسترجاع فعلًا.
--   3) طبّقه أولًا على مشروع staging منسوخ من بنية الإنتاج وبيانات
--      تمثيلية، واختبر بمستخدمين تجريبيين + زائر (anon).
--   4) هذا الملف لا يلغي سياسات RLS القديمة غير المعروفة: أي سياسة
--      قديمة متساهلة (permissive) تبقى تعمل بـ OR مع السياسات هنا
--      وتُبطل الحماية. راجع pg_policies واحذف/عدّل القديم يدويًا في
--      staging أولًا (انظر README).
--   5) هذا الملف لا يغيّر حاوية `audio` الحالية ولا يجعلها خاصة،
--      لأن العميل الحالي يستخدم روابطها العامة (getPublicUrl).
--      إغلاقها قبل تعديل العميل وترحيل الروابط يكسر تشغيل الوسائط.
--      الحاوية الخاصة المقترحة هنا جديدة (`project-media`) ولن
--      يستخدمها العميل إلا بعد تعديله لحفظ المسارات وإنشاء روابط
--      موقّعة (signed URLs) عند الفتح.
--
-- افتراضات يجب التحقق منها في staging قبل التشغيل:
--   - projects.id وكل معرفات المستخدمين من نوع uuid (متوافقة مع
--     auth.users.id)، ودالة increment_views تأخذ pid من نوع uuid
--     وتعيد void، وget_blocked_users تعيد blocked_user_id uuid.
--     إن اختلفت الأنواع/التواقيع الحالية سيفشل هذا الملف أو يحتاج
--     تعديلًا؛ لا «تصلحه» على الإنتاج مباشرة.
--   - لا توجد صفوف يتيمة (likes/reports/blocks/projects تشير إلى
--     مستخدمين أو مشاريع محذوفة)؛ إضافة المفاتيح الخارجية ستفشل
--     عمدًا عند وجودها حتى يُتخذ قرار واعٍ بشأنها.
--   - أطوال name/category/reason/details الحالية ضمن الحدود أدناه.
--
-- أسماء الأعمدة متوافقة مع ما يستخدمه العميل الحالي:
--   projects(id, user_id, name, data, thumbnail, category,
--            is_public, is_hidden, views, likes_count, created_at)
--   likes(project_id, user_id)
--   reports(reporter_id, project_id, reason, details)
--   blocks(blocker_id, blocked_id)
-- لا أسرار في هذا الملف، ولا مفاتيح service_role.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1) الجداول والأعمدة (إنشاء عند الغياب فقط؛ لا حذف لأي عمود)
-- ---------------------------------------------------------------------

create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  name        text not null default 'بدون عنوان',
  data        jsonb not null default '{}'::jsonb,
  thumbnail   text,
  category    text not null default 'عام',
  is_public   boolean not null default false,
  is_hidden   boolean not null default false,
  views       bigint not null default 0,
  likes_count bigint not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.likes (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  project_id  uuid not null references public.projects (id) on delete cascade,
  reason      text not null,
  details     text not null default '',
  created_at  timestamptz not null default now()
);

create table if not exists public.blocks (
  id         uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- أعمدة قد تنقص في جدول موجود مسبقًا (لا يغيّر نوع عمود موجود).
alter table public.projects add column if not exists user_id     uuid;
alter table public.projects add column if not exists name        text;
alter table public.projects add column if not exists data        jsonb;
alter table public.projects add column if not exists thumbnail   text;
alter table public.projects add column if not exists category    text;
alter table public.projects add column if not exists is_public   boolean;
alter table public.projects add column if not exists is_hidden   boolean;
alter table public.projects add column if not exists views       bigint;
alter table public.projects add column if not exists likes_count bigint;
alter table public.projects add column if not exists created_at  timestamptz;

alter table public.likes   add column if not exists id         uuid default gen_random_uuid();
alter table public.likes   add column if not exists project_id uuid;
alter table public.likes   add column if not exists user_id    uuid;
alter table public.likes   add column if not exists created_at timestamptz default now();

alter table public.reports add column if not exists id          uuid default gen_random_uuid();
alter table public.reports add column if not exists reporter_id uuid;
alter table public.reports add column if not exists project_id  uuid;
alter table public.reports add column if not exists reason      text;
alter table public.reports add column if not exists details     text;
alter table public.reports add column if not exists created_at  timestamptz default now();

alter table public.blocks  add column if not exists id         uuid default gen_random_uuid();
alter table public.blocks  add column if not exists blocker_id uuid;
alter table public.blocks  add column if not exists blocked_id uuid;
alter table public.blocks  add column if not exists created_at timestamptz default now();

-- تطبيع القيم الفارغة/السالبة قبل فرض NOT NULL والقيود.
-- ملاحظة: is_hidden = null يُعامل في العميل الحالي كـ«غير مخفي»
-- (المعرض يستخدم is_hidden.is.null OR is_hidden.eq.false)، لذلك
-- تحويله إلى false يحافظ على السلوك الظاهر الحالي.
update public.projects set
  name        = coalesce(nullif(btrim(name), ''), 'بدون عنوان'),
  data        = coalesce(data, '{}'::jsonb),
  category    = coalesce(nullif(btrim(category), ''), 'عام'),
  is_public   = coalesce(is_public, false),
  is_hidden   = coalesce(is_hidden, false),
  views       = greatest(coalesce(views, 0), 0),
  likes_count = greatest(coalesce(likes_count, 0), 0),
  created_at  = coalesce(created_at, now())
where name is null or btrim(name) = '' or data is null
   or category is null or btrim(category) = ''
   or is_public is null or is_hidden is null
   or views is null or views < 0
   or likes_count is null or likes_count < 0
   or created_at is null;

update public.reports set
  details    = coalesce(details, ''),
  created_at = coalesce(created_at, now())
where details is null or created_at is null;

update public.likes  set created_at = coalesce(created_at, now()) where created_at is null;
update public.blocks set created_at = coalesce(created_at, now()) where created_at is null;

-- قيم افتراضية وNOT NULL (thumbnail يبقى قابلًا للفراغ كما في العميل).
alter table public.projects
  alter column name        set default 'بدون عنوان',
  alter column name        set not null,
  alter column data        set default '{}'::jsonb,
  alter column data        set not null,
  alter column category    set default 'عام',
  alter column category    set not null,
  alter column is_public   set default false,
  alter column is_public   set not null,
  alter column is_hidden   set default false,
  alter column is_hidden   set not null,
  alter column views       set default 0,
  alter column views       set not null,
  alter column likes_count set default 0,
  alter column likes_count set not null,
  alter column created_at  set default now(),
  alter column created_at  set not null,
  alter column user_id     set not null;

alter table public.likes
  alter column project_id set not null,
  alter column user_id    set not null,
  alter column created_at set default now(),
  alter column created_at set not null;

alter table public.reports
  alter column reporter_id set not null,
  alter column project_id  set not null,
  alter column reason      set not null,
  alter column details     set default '',
  alter column details     set not null,
  alter column created_at  set default now(),
  alter column created_at  set not null;

alter table public.blocks
  alter column blocker_id set not null,
  alter column blocked_id set not null,
  alter column created_at set default now(),
  alter column created_at set not null;

-- مفاتيح أساسية وقيم افتراضية للمعرفات إن غابت في جداول موجودة.
-- يفشل عمدًا إن وُجدت معرفات فارغة/مكررة حتى تُعالج في staging.
alter table public.projects alter column id set default gen_random_uuid();
alter table public.likes    alter column id set default gen_random_uuid();
alter table public.reports  alter column id set default gen_random_uuid();
alter table public.blocks   alter column id set default gen_random_uuid();

do $$
begin
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.projects'::regclass and contype = 'p') then
    alter table public.projects add primary key (id);
  end if;
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.likes'::regclass and contype = 'p') then
    alter table public.likes add primary key (id);
  end if;
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.reports'::regclass and contype = 'p') then
    alter table public.reports add primary key (id);
  end if;
  if not exists (select 1 from pg_constraint
                  where conrelid = 'public.blocks'::regclass and contype = 'p') then
    alter table public.blocks add primary key (id);
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 2) إزالة التكرارات قبل القيود الفريدة
--    تحذير: هذا حذف بيانات. يُبقي الصف الأقدم (ثم الأصغر id) ويحذف
--    المكرر فقط. عدّ المكررات قبل التشغيل (استعلامات README) وقارن
--    بعد التشغيل. الاسترجاع يكون من النسخة الاحتياطية فقط.
-- ---------------------------------------------------------------------

delete from public.likes l
using (
  select id,
         row_number() over (
           partition by project_id, user_id
           order by created_at asc nulls last, id asc
         ) as rn
  from public.likes
) d
where l.id = d.id and d.rn > 1;

delete from public.reports r
using (
  select id,
         row_number() over (
           partition by reporter_id, project_id
           order by created_at asc nulls last, id asc
         ) as rn
  from public.reports
) d
where r.id = d.id and d.rn > 1;

delete from public.blocks b
using (
  select id,
         row_number() over (
           partition by blocker_id, blocked_id
           order by created_at asc nulls last, id asc
         ) as rn
  from public.blocks
) d
where b.id = d.id and d.rn > 1;

-- حظر النفس لا معنى له؛ العميل يمنعه أصلًا. يُحذف قبل قيد المنع.
delete from public.blocks where blocker_id = blocked_id;

-- ---------------------------------------------------------------------
-- 3) القيود: فريدة، فحص، ومفاتيح خارجية (تُضاف إن لم تكن موجودة)
-- ---------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'projects_name_len_chk') then
    alter table public.projects add constraint projects_name_len_chk
      check (char_length(btrim(name)) between 1 and 200);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'projects_category_len_chk') then
    alter table public.projects add constraint projects_category_len_chk
      check (char_length(btrim(category)) between 1 and 50);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'projects_views_nonneg_chk') then
    alter table public.projects add constraint projects_views_nonneg_chk
      check (views >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'projects_likes_nonneg_chk') then
    alter table public.projects add constraint projects_likes_nonneg_chk
      check (likes_count >= 0);
  end if;

  -- إعجاب واحد لكل مستخدم على المشروع، وبلاغ واحد لكل مبلغ على
  -- المشروع (يمنع تضخيم الإخفاء التلقائي بتكرار البلاغ)، وحظر واحد
  -- لكل زوج. ملاحظة: بلاغ ثانٍ بعد مراجعة إدارية لن يكون ممكنًا
  -- بهذا التصميم؛ إن احتيج لاحقًا يلزم عمود حالة/مراجعة بدل حذف
  -- القيد بلا بديل.
  if not exists (select 1 from pg_constraint where conname = 'likes_project_user_unique') then
    alter table public.likes add constraint likes_project_user_unique
      unique (project_id, user_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'reports_reporter_project_unique') then
    alter table public.reports add constraint reports_reporter_project_unique
      unique (reporter_id, project_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'blocks_pair_unique') then
    alter table public.blocks add constraint blocks_pair_unique
      unique (blocker_id, blocked_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'blocks_not_self_chk') then
    alter table public.blocks add constraint blocks_not_self_chk
      check (blocker_id <> blocked_id);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'reports_reason_len_chk') then
    alter table public.reports add constraint reports_reason_len_chk
      check (char_length(btrim(reason)) between 1 and 200);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'reports_details_len_chk') then
    alter table public.reports add constraint reports_details_len_chk
      check (char_length(details) <= 4000);
  end if;

  -- مفاتيح خارجية لجداول موجودة مسبقًا بلا مفاتيح. حذف المستخدم
  -- يحذف مشاريعه وإعجاباته وبلاغاته وحظره؛ وحذف المشروع يحذف
  -- إعجاباته وبلاغاته. ملفات Storage لا يحذفها هذا (انظر README).
  if not exists (select 1 from pg_constraint where conname = 'projects_user_id_fk') then
    alter table public.projects add constraint projects_user_id_fk
      foreign key (user_id) references auth.users (id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'likes_project_id_fk') then
    alter table public.likes add constraint likes_project_id_fk
      foreign key (project_id) references public.projects (id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'likes_user_id_fk') then
    alter table public.likes add constraint likes_user_id_fk
      foreign key (user_id) references auth.users (id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'reports_reporter_id_fk') then
    alter table public.reports add constraint reports_reporter_id_fk
      foreign key (reporter_id) references auth.users (id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'reports_project_id_fk') then
    alter table public.reports add constraint reports_project_id_fk
      foreign key (project_id) references public.projects (id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'blocks_blocker_id_fk') then
    alter table public.blocks add constraint blocks_blocker_id_fk
      foreign key (blocker_id) references auth.users (id) on delete cascade;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'blocks_blocked_id_fk') then
    alter table public.blocks add constraint blocks_blocked_id_fk
      foreign key (blocked_id) references auth.users (id) on delete cascade;
  end if;
end
$$;

-- ---------------------------------------------------------------------
-- 3ب) قيود حجم data/thumbnail: تحذير ومقترح معلّق — لا تُفعَّل هنا
-- ---------------------------------------------------------------------
-- لا توجد قيود حجم فعّالة على projects.data/thumbnail في هذا الملف
-- عمدًا، رغم أنها مطلوبة ضد تضخيم الصفوف، لأن تفعيلها الآن خطر:
--   - قيد CHECK عادي يتحقق من الصفوف الموجودة عند إضافته، فيفشل
--     الملف كاملًا (معاملة واحدة) إن وُجد مشروع قديم بصور Data URL
--     داخل data/thumbnail فوق الحد — وهي مشاريع مشروعة قائمة
--     تُرحَّل صورها إلى Storage عند أول حفظ لاحق فقط.
--   - حتى NOT VALID (لا يتحقق من الموجود) يُفرض على أي INSERT أو
--     UPDATE لاحق، فيمنع تعديل مشروع قديم كبير (حتى إعادة تسمية)
--     ما لم يُصغَّر data/thumbnail في التحديث نفسه.
--   - الأحجام المشروعة الفعلية غير مقاسة بعد، فأي رقم يُفرض الآن
--     تخمين قد يكسر حفظًا مشروعًا.
-- الترتيب الآمن المقترح (يدوي في staging، بعد قياس لا قبله):
--   1) قِس التوزيع الحالي قراءةً فقط، مثلًا:
--      select count(*),
--             max(octet_length(data::text)) as data_max,
--             percentile_cont(0.99) within group
--               (order by octet_length(data::text)) as data_p99,
--             max(octet_length(coalesce(thumbnail,''))) as thumb_max
--        from public.projects;
--      وعدّ الصفوف فوق أي حد مرشح قبل اختياره.
--   2) اختر حدًا فوق أكبر حجم مشروع فعلي بهامش واضح (ضعف على
--      الأقل). نقطتا بدء للمناقشة فقط — لا اعتماد — إن أظهر القياس
--      أن المشاريع الجديدة (مسارات Storage لا صور مضمّنة) أصغر
--      بكثير: data حتى 5MiB وthumbnail حتى 1MiB.
--   3) أضف القيدين NOT VALID أولًا، وراقب رفض الحفظ، وبعد ترحيل
--      المشاريع القديمة ذات Data URL أو قرار واعٍ بشأنها شغّل
--      VALIDATE CONSTRAINT. صياغة مقترحة (معلّقة، لا تُنفَّذ):
--      alter table public.projects add constraint projects_data_size_chk
--        check (octet_length(data::text) <= 5242880) not valid;
--      alter table public.projects add constraint projects_thumbnail_size_chk
--        check (thumbnail is null
--               or octet_length(thumbnail) <= 1048576) not valid;
--      -- لاحقًا بعد الترحيل:
--      -- alter table public.projects validate constraint projects_data_size_chk;
--      -- alter table public.projects validate constraint projects_thumbnail_size_chk;
--   ملاحظة كلفة: octet_length(data::text) يحوّل JSON لنص عند كل
--   كتابة؛ مقبول بحجم صف مشروع، لكن يُقاس في staging إن كبرت الصفوف.

create index if not exists projects_user_created_idx
  on public.projects (user_id, created_at desc);
create index if not exists projects_public_gallery_idx
  on public.projects (created_at desc)
  where is_public and not is_hidden;
create index if not exists likes_project_idx   on public.likes (project_id);
create index if not exists reports_project_idx on public.reports (project_id);
-- فهارس مفاتيح خارجية ناقصة ظهرت في فحص قاعدة البيانات الحي
-- (likes.user_id وreports.reporter_id)؛ if not exists يمنع التكرار
-- إن كانت موجودة فعليًا. الملف مقترح غير مطبق.
create index if not exists likes_user_idx       on public.likes (user_id);
create index if not exists reports_reporter_idx on public.reports (reporter_id);
create index if not exists blocks_blocker_idx  on public.blocks (blocker_id);
create index if not exists blocks_blocked_idx  on public.blocks (blocked_id);

-- تصحيح عدّاد الإعجاب ليوافق الصفوف الفعلية بعد إزالة التكرار.
update public.projects p
set likes_count = (select count(*) from public.likes l where l.project_id = p.id)
where p.likes_count is distinct from
      (select count(*) from public.likes l where l.project_id = p.id);

-- ---------------------------------------------------------------------
-- 4) حماية الأعمدة المحمية من تعديل العميل
--    views / likes_count / is_hidden لا يغيّرها إلا الخادم (triggers
--    ودوال SECURITY DEFINER أدناه، أو service_role/الإدارة).
--    الدفاع طبقتان: صلاحيات أعمدة ضيقة في القسم 6، وهذا الـtrigger
--    إن وُسّعت الصلاحيات لاحقًا بالخطأ.
--    ملاحظة: الدالة SECURITY INVOKER عمدًا حتى ترى current_user
--    الحقيقي؛ داخل دوال SECURITY DEFINER يصبح current_user هو مالك
--    الدالة فيمر التحديث الخادمي.
-- ---------------------------------------------------------------------

create or replace function public.resha_guard_project_columns()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.views <> 0 or new.likes_count <> 0 or new.is_hidden then
        raise exception 'protected project columns are server-managed'
          using errcode = '42501';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.id is distinct from old.id
         or new.user_id is distinct from old.user_id
         or new.created_at is distinct from old.created_at
         or new.views is distinct from old.views
         or new.likes_count is distinct from old.likes_count
         or new.is_hidden is distinct from old.is_hidden then
        raise exception 'protected project columns are server-managed'
          using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists resha_guard_project_columns_trg on public.projects;
create trigger resha_guard_project_columns_trg
  before insert or update on public.projects
  for each row execute function public.resha_guard_project_columns();

-- ---------------------------------------------------------------------
-- 5) Triggers العدّاد والإخفاء التلقائي (خادمية، SECURITY DEFINER)
-- ---------------------------------------------------------------------

-- عدّاد الإعجاب: زيادة/نقصان ذرّي مع كل إعجاب فعلي. القيد الفريد
-- يمنع العدّ المكرر من المستخدم نفسه.
create or replace function public.resha_sync_likes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.projects
       set likes_count = likes_count + 1
     where id = new.project_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.projects
       set likes_count = greatest(likes_count - 1, 0)
     where id = old.project_id;
    return old;
  end if;
  return null;
end;
$$;

drop trigger if exists resha_sync_likes_count_trg on public.likes;
create trigger resha_sync_likes_count_trg
  after insert or delete on public.likes
  for each row execute function public.resha_sync_likes_count();

-- إخفاء تلقائي عند 3 مبلغين مميزين. القيد الفريد على
-- (reporter_id, project_id) يجعل التكرار من الشخص نفسه مستحيلًا،
-- والعدّ هنا count(distinct ...) دفاع إضافي. لا يوجد إلغاء إخفاء
-- تلقائي: المراجعة وإعادة الإظهار إجراء إداري يدوي (service_role /
-- لوحة Supabase) بعد النظر في البلاغات، والمالك لا يستطيع إلغاء
-- الإخفاء من العميل لأن is_hidden محمي.
create or replace function public.resha_auto_hide_reported_project()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  distinct_reporters bigint;
begin
  select count(distinct reporter_id)
    into distinct_reporters
    from public.reports
   where project_id = new.project_id;

  if distinct_reporters >= 3 then
    update public.projects
       set is_hidden = true
     where id = new.project_id
       and not is_hidden;
  end if;
  return new;
end;
$$;

drop trigger if exists resha_auto_hide_reported_project_trg on public.reports;
create trigger resha_auto_hide_reported_project_trg
  after insert on public.reports
  for each row execute function public.resha_auto_hide_reported_project();

-- إخفاء رجعي: مشاريع بلغت 3 مبلغين مميزين قبل تطبيق هذا الملف
-- لن يطلقها trigger مستقبلي إلا ببلاغ جديد، فتُخفى هنا مرة واحدة.
-- هذا تغيير بيانات مقصود؛ عدّها قبل التشغيل (README) وقارن بعده،
-- وإعادة إظهار أي منها قرار إداري بعد مراجعة بلاغاته.
update public.projects p
   set is_hidden = true
 where not p.is_hidden
   and (select count(distinct r.reporter_id)
          from public.reports r
         where r.project_id = p.id) >= 3;

-- دوال الـtriggers ليست RPC للعميل.
revoke execute on function public.resha_guard_project_columns()        from public, anon, authenticated;
revoke execute on function public.resha_sync_likes_count()             from public, anon, authenticated;
revoke execute on function public.resha_auto_hide_reported_project()   from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 6) RLS والصلاحيات
--    - المالك يرى مشاريعه كلها (خاصة/عامة/مخفية) ويديرها.
--    - أي شخص (حتى anon) يقرأ المشروع العام غير المخفي فقط. هذا
--      يشمل عمود data كاملًا (صور Data URL وروابط الوسائط) لأن RLS
--      على مستوى الصف لا العمود؛ النشر العام يعني إذنًا ضمنيًا
--      بعرض/نسخ المحتوى داخل التطبيق، وهو ما توضحه الشروط.
--    - المشروع المخفي لا يقرأه إلا مالكه (والإدارة عبر service_role).
--    - لا سياسة UPDATE على likes/reports/blocks: لا تعديل من العميل.
--    تحذير: سياسات قديمة متساهلة بأسماء أخرى لا تُحذف هنا وستبقى
--    فعّالة بـ OR. راجعها واحذفها يدويًا في staging قبل الإنتاج.
-- ---------------------------------------------------------------------

alter table public.projects enable row level security;
alter table public.likes    enable row level security;
alter table public.reports  enable row level security;
alter table public.blocks   enable row level security;
-- لا نستخدم FORCE ROW LEVEL SECURITY: دوال SECURITY DEFINER الخادمية
-- (العدّاد/الإخفاء/المشاهدات) تعمل بصلاحية مالكها ويجب أن تتجاوز
-- RLS؛ فرضها على المالك يكسرها.

-- صلاحيات ضيقة: العميل لا يملك أصلًا صلاحية كتابة الأعمدة المحمية.
-- السحب يشمل PUBLIC صراحة: كل دور عضو ضمنيًا في PUBLIC، فبقاء منحة
-- لـPUBLIC يبقي الوصول رغم سحب anon/authenticated. السحب من PUBLIC
-- لا يلغي المنح الصريحة لأدوار بعينها، لذلك تُسحب الثلاثة معًا ثم
-- تُعاد منح ضيقة صريحة أدناه فقط. لا يمس هذا مالك الجداول ولا
-- service_role (تجاوز RLS/صلاحياته من إعداد Supabase). تحذير: هذا
-- لا يغيّر الامتيازات الافتراضية (default privileges) للكائنات
-- المستقبلية؛ أي جدول/دالة تُنشأ لاحقًا قد تعود بمنح PUBLIC تلقائيًا
-- حسب إعداد المشروع، فيلزم مراجعة pg_default_acl وسحب صريح عند كل
-- إنشاء جديد بدل تغيير الافتراضيات هنا (تغييرها يعتمد على الدور
-- المنشئ وقد يكسر ترحيلات لاحقة متوقعة، فهو قرار منفصل في staging).
-- لا نسحب صلاحيات جدول storage.objects من PUBLIC هنا: تديرها
-- Supabase لخدمة Storage والتحكم الفعلي بسياسات القسم 8؛ العبث
-- بصلاحيات الجدول قد يكسر Storage API، فيبقى تحذيرًا لا تطبيقًا.
-- نمط (select auth.uid()) في سياسات RLS/Storage أدناه مقصود
-- (تحذير auth_rls_initplan): يُقيَّم مرة واحدة كـinitplan بدل مرة
-- لكل صف، والمعنى مطابق تمامًا لـauth.uid() المباشرة (نفس القيمة،
-- وnull للزائر). الاستدعاءات الأربعة المتبقية مباشرة داخل دالتَي
-- increment_views/get_blocked_users في القسم 7 عمدًا: تُقيَّم مرة
-- لكل نداء دالة لا لكل صف معروض، فلا مكسب أداء من لفّها.
revoke all on public.projects from public, anon, authenticated;
revoke all on public.likes    from public, anon, authenticated;
revoke all on public.reports  from public, anon, authenticated;
revoke all on public.blocks   from public, anon, authenticated;

grant select on public.projects to anon, authenticated;
grant insert (user_id, name, data, thumbnail, category, is_public)
  on public.projects to authenticated;
grant update (name, data, thumbnail, category, is_public)
  on public.projects to authenticated;
grant delete on public.projects to authenticated;

grant select, insert, delete on public.likes   to authenticated;
grant select, insert         on public.reports to authenticated;
grant select, insert, delete on public.blocks  to authenticated;

-- projects
drop policy if exists resha_projects_select on public.projects;
create policy resha_projects_select
  on public.projects
  for select
  to anon, authenticated
  using (
    user_id = (select auth.uid())
    or (is_public and not is_hidden)
  );

drop policy if exists resha_projects_insert_own on public.projects;
create policy resha_projects_insert_own
  on public.projects
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and not is_hidden
    and views = 0
    and likes_count = 0
  );

drop policy if exists resha_projects_update_own on public.projects;
create policy resha_projects_update_own
  on public.projects
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists resha_projects_delete_own on public.projects;
create policy resha_projects_delete_own
  on public.projects
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- likes: المستخدم يرى/يحذف إعجابه هو، ويعجب بمشروع عام غير مخفي.
drop policy if exists resha_likes_select_own on public.likes;
create policy resha_likes_select_own
  on public.likes
  for select
  to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists resha_likes_insert_visible on public.likes;
create policy resha_likes_insert_visible
  on public.likes
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.is_public
        and not p.is_hidden
    )
  );

drop policy if exists resha_likes_delete_own on public.likes;
create policy resha_likes_delete_own
  on public.likes
  for delete
  to authenticated
  using (user_id = (select auth.uid()));

-- reports: المبلِّغ يرى بلاغاته هو فقط (لذلك عدّ البلاغات من
-- المتصفح في العميل الحالي لن يرى إلا بلاغه؛ الإخفاء الفعلي يقوم
-- به الـtrigger الخادمي، ومسار العدّ في العميل يصبح زائدًا).
-- لا بلاغ على مشروع خاص/مخفي ولا على مشروع المبلِّغ نفسه.
drop policy if exists resha_reports_select_own on public.reports;
create policy resha_reports_select_own
  on public.reports
  for select
  to authenticated
  using (reporter_id = (select auth.uid()));

drop policy if exists resha_reports_insert_visible on public.reports;
create policy resha_reports_insert_visible
  on public.reports
  for insert
  to authenticated
  with check (
    reporter_id = (select auth.uid())
    and exists (
      select 1 from public.projects p
      where p.id = project_id
        and p.is_public
        and not p.is_hidden
        and p.user_id <> (select auth.uid())
    )
  );

-- blocks: المستخدم يدير قائمة حظره هو. من حظره لا يظهر له عبر
-- الجدول مباشرة؛ RPC أدناه يعيد المعرفات في الاتجاهين كما يتوقع
-- العميل الحالي لفلترة المعرض (انظر ملاحظة الخصوصية عند الدالة).
drop policy if exists resha_blocks_select_own on public.blocks;
create policy resha_blocks_select_own
  on public.blocks
  for select
  to authenticated
  using (blocker_id = (select auth.uid()));

drop policy if exists resha_blocks_insert_own on public.blocks;
create policy resha_blocks_insert_own
  on public.blocks
  for insert
  to authenticated
  with check (
    blocker_id = (select auth.uid())
    and blocked_id <> (select auth.uid())
  );

drop policy if exists resha_blocks_delete_own on public.blocks;
create policy resha_blocks_delete_own
  on public.blocks
  for delete
  to authenticated
  using (blocker_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 7) دوال RPC آمنة (نفس أسماء/وسائط العميل الحالي)
-- ---------------------------------------------------------------------

-- زيادة مشاهدة واحدة فقط، لمشروع عام غير مخفي أو لمشروع المتصل
-- نفسه، ودون أن يستطيع العميل تعيين قيمة views. حدّ معروف: لا
-- منع لتكرار النداء من المستخدم المسجل نفسه (تضخيم مشاهدات)؛
-- منعه يحتاج جدول مشاهدات فريدًا لكل (مشروع، مستخدم، فترة) أو
-- حدّ معدل خادميًا، وهو قرار منتج لاحق لا يغيّر هذا الملف صامتًا.
create or replace function public.increment_views(pid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or pid is null then
    return;
  end if;
  update public.projects
     set views = views + 1
   where id = pid
     and not is_hidden
     and (is_public or user_id = auth.uid());
end;
$$;

-- معرفات المحظورين في الاتجاهين لفلترة المعرض، كما يستهلكها
-- العميل (b.blocked_user_id). ملاحظة خصوصية: هذا يكشف للعميل
-- معرفات من حظروه (UUID فقط، بلا بريد/اسم)؛ إن أريد إخفاء ذلك
-- لاحقًا يلزم نقل فلترة المعرض إلى الخادم بدل إرجاع القائمة.
create or replace function public.get_blocked_users()
returns table (blocked_user_id uuid)
language sql
security definer
set search_path = ''
stable
as $$
  select b.blocked_id
    from public.blocks b
   where b.blocker_id = auth.uid()
  union
  select b.blocker_id
    from public.blocks b
   where b.blocked_id = auth.uid();
$$;

revoke execute on function public.increment_views(uuid) from public, anon;
revoke execute on function public.get_blocked_users()   from public, anon;
grant  execute on function public.increment_views(uuid) to authenticated;
grant  execute on function public.get_blocked_users()   to authenticated;

-- ---------------------------------------------------------------------
-- 8) Storage خاصة مقترحة (حاوية جديدة؛ `audio` الحالية لا تُلمس)
--    اتفاق المسار المقترح: <owner_id>/<project_id>/<filename>
--    - المالك يرفع/يعدّل/يحذف داخل مجلده هو فقط.
--    - القراءة (وبالتالي إنشاء رابط موقّع) للمالك، أو لأي شخص إذا
--      كان المشروع المرتبط بالمسار عامًا غير مخفي. المشروع الخاص
--      أو المخفي لا تُقرأ ملفاته إلا من مالكه.
--    - العميل المستقبلي يحفظ المسار داخل data لا الرابط، ويولّد
--      رابطًا موقّعًا قصير العمر عند الفتح (createSignedUrl،
--      مثلًا ساعة) ولا يحفظ الرابط الموقّع في قاعدة البيانات.
--    - لأن الرفع الحالي يسبق إنشاء صف المشروع، يحتاج العميل قبل
--      اعتماد هذه الحاوية إلى إنشاء مسودة مشروع أولًا للحصول على
--      project_id، أو اتفاق مسار آخر يُراجع في staging. تطبيق هذا
--      القسم وحده لا ينقل العميل الحالي إليها.
--    حد الحجم 250MiB (262144000 بايت) مقترح: العميل يسمح بفيديو
--    حتى 200MB، فحد 100MB السابق كان سيكسر فيديو مشروعًا عند
--    الترحيل لهذه الحاوية. 250MiB فوق 200MB بهامش يغطي اختلاف
--    تعريف MB/MiB. تحذيران قبل الاعتماد: (أ) الحد الفعلي هو
--    الأصغر بين حد الحاوية وحد Storage العام لخطة/مشروع Supabase،
--    فإن كان العام أقل من 200MB بقي الفيديو مكسورًا رغم هذا الرقم
--    — يُتحقق ويُختبر ملف ~200MB فعليًا في staging؛ (ب) رفع الحد
--    يرفع كلفة/إساءة الرفع، ويبقى مقبولًا هنا لأن سياسات الرفع
--    للمالك داخل مشروعه فقط، لكنه لا يغني عن تضييق MIME أدناه.
--    عند وجود الحاوية مسبقًا يرفع on conflict أدناه حدها لهذا الرقم.
--    أنواع MIME تُترك مفتوحة هنا حتى لا ينكسر webm/صوت/شعار،
--    ويُفضّل تضييقها بعد جرد الامتدادات الفعلية.
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('project-media', 'project-media', false, 262144000)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit;

-- قراءة: مالك المجلد، أو مشروع عام غير مخفي مرتبط بالمسار.
-- CASE تحمي تحويل uuid من مسارات مشوّهة (ترتيب AND غير مضمون).
drop policy if exists resha_project_media_select on storage.objects;
create policy resha_project_media_select
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'project-media'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or case
           when name ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[^/]+$'
           then exists (
             select 1
               from public.projects p
              where p.id = ((storage.foldername(name))[2])::uuid
                and p.user_id::text = (storage.foldername(name))[1]
                and p.is_public
                and not p.is_hidden
           )
           else false
         end
    )
  );

-- رفع: داخل مجلد المالك ولمشروع يملكه فقط.
drop policy if exists resha_project_media_insert_own on storage.objects;
create policy resha_project_media_insert_own
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'project-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and case
          when name ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[^/]+$'
          then exists (
            select 1
              from public.projects p
             where p.id = ((storage.foldername(name))[2])::uuid
               and p.user_id = (select auth.uid())
          )
          else false
        end
  );

-- تعديل/حذف: مجلد المالك فقط، دون اشتراط بقاء صف المشروع حتى
-- ينجح تنظيف الملفات بعد حذف المشروع. حذف المشروع من العميل
-- الحالي لا يحذف الملفات؛ يلزم تعديل عميل يستدعي storage.remove
-- بمسارات المشروع (قبل حذف الصف أو بعده) — انظر README.
drop policy if exists resha_project_media_update_own on storage.objects;
create policy resha_project_media_update_own
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'project-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'project-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists resha_project_media_delete_own on storage.objects;
create policy resha_project_media_delete_own
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'project-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

comment on table public.projects is
  'Resha projects. data/thumbnail may contain image Data URLs; media files are in Storage. views/likes_count/is_hidden are server-managed.';
comment on table public.reports is
  'One report per reporter per project; 3 distinct reporters auto-hide the project via trigger.';
comment on function public.increment_views(uuid) is
  'Increments views by 1 for a public non-hidden project (or caller''s own). Authenticated only.';
comment on function public.get_blocked_users() is
  'Blocked user ids in both directions for gallery filtering. Authenticated only.';

commit;

-- =====================================================================
-- تحقق بعد التطبيق (للتشغيل اليدوي في staging ثم الإنتاج؛ لا يُنفّذ
-- تلقائيًا لأنه معلّق). التفاصيل ومصفوفة الاختبار في supabase/README.md
-- =====================================================================
-- select tablename, rowsecurity from pg_tables
--  where schemaname = 'public'
--    and tablename in ('projects','likes','reports','blocks');
-- select tablename, policyname, roles, cmd, qual, with_check
--   from pg_policies where schemaname in ('public','storage')
--  order by schemaname, tablename, policyname;
-- select count(*) as duplicate_likes from (
--   select project_id, user_id from public.likes
--    group by 1,2 having count(*) > 1) s;
-- select p.id, p.likes_count,
--        (select count(*) from public.likes l where l.project_id = p.id) as actual
--   from public.projects p
--  where p.likes_count is distinct from
--        (select count(*) from public.likes l where l.project_id = p.id);
-- select id, name, public, file_size_limit from storage.buckets
--  where id in ('audio','project-media');
--
-- =====================================================================
-- Rollback (يدوي، بعد مراجعة؛ ليس جزءًا من التطبيق)
-- =====================================================================
-- التراجع عن السياسات/الدوال/الـtriggers ممكن بإسقاط أسماء resha_*
-- وincrement_views/get_blocked_users وإعادة الصلاحيات السابقة من
-- نسخة ما قبل التطبيق، لكن:
--   - حذف المكررات وتصحيح likes_count وإخفاء مشاريع بالبلاغات
--     تغييرات بيانات لا يعكسها إسقاط السياسات؛ استرجاعها من
--     النسخة الاحتياطية/PITR فقط.
--   - حذف حاوية project-media وملفاتها يتم عبر Storage API/اللوحة
--     لا بحذف صفوف storage.objects مباشرة.
--   - لا تُعد فتح `audio` أو حذف ملفاتها كجزء من rollback دون خطة
--     ترحيل الروابط في README؛ روابط عامة شاركها الناس سابقًا لا
--     يمكن «سحبها» من ذاكرتهم/نسخهم حتى بعد إغلاق الحاوية.
-- لذلك: جرّب الاسترجاع على staging قبل أي تطبيق إنتاجي.
