import {
  AlertCircle,
  CheckCircle2,
  Database,
  FolderUp,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { DishImageFrame } from '../../components/DishImageFrame';
import {
  DEFAULT_SANDWICH_IMAGE_URL,
  DISH_CATEGORIES,
  PERMANENT_DISHES_SEED,
  SANDWICH_CATEGORY,
} from '../../constants/restaurant';
import {
  createDish,
  deleteDish,
  deleteDishImageFromR2,
  extractR2ImageKey,
  isValidDishImageUrl,
  saveSandwichImageUrl,
  seedPermanentDishes,
  updateDish,
  updateDishImageUrl,
  uploadDishImage,
} from '../../services/restaurantApi';
import type { Dish } from '../../types';
import { formatDzd } from '../../utils/algiersTime';
import {
  hasDishImage,
  matchDishImageFiles,
  resolveDishImageUrl,
  type DishFileMatchResult,
} from '../../utils/dishImageMatcher';

interface AdminDishesTabProps {
  dishes: Dish[];
  sandwichImageUrl: string;
}

export function AdminDishesTab({ dishes, sandwichImageUrl }: AdminDishesTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('الكل');
  const [seeding, setSeeding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Add / Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDish, setEditingDish] = useState<Dish | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [category, setCategory] = useState<string>(DISH_CATEGORIES[0]);
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deletingImage, setDeletingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [modalSuccess, setModalSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<Dish | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Bulk Filename-to-Dish Matching Upload State
  const [bulkMatch, setBulkMatch] = useState<DishFileMatchResult | null>(null);
  const [bulkUploading, setBulkUploading] = useState(false);
  const [bulkProgressText, setBulkProgressText] = useState<string | null>(null);
  const [bulkErrors, setBulkErrors] = useState<string[]>([]);

  // Single Shared Sandwich Photo Upload State
  const [uploadingSandwichImg, setUploadingSandwichImg] = useState(false);
  const [sandwichUploadPct, setSandwichUploadPct] = useState<number | null>(null);

  const existingIds = useMemo(() => new Set(dishes.map((d) => d.id)), [dishes]);
  const missingSeedCount = useMemo(
    () => PERMANENT_DISHES_SEED.filter((d) => !existingIds.has(d.id)).length,
    [existingIds]
  );

  const picturedCount = useMemo(
    () => dishes.filter((d) => hasDishImage(resolveDishImageUrl(d))).length,
    [dishes]
  );

  const filteredDishes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = dishes.filter((d) => {
      const catOk = categoryFilter === 'الكل' || d.category === categoryFilter;
      const qOk =
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
    const withImage: Dish[] = [];
    const withoutImage: Dish[] = [];
    for (const d of list) {
      if (hasDishImage(resolveDishImageUrl(d))) {
        withImage.push(d);
      } else {
        withoutImage.push(d);
      }
    }
    return [...withImage, ...withoutImage];
  }, [dishes, searchQuery, categoryFilter]);

  const handleBulkFilesSelected = (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    const result = matchDishImageFiles(files, dishes);
    setBulkMatch(result);
    setBulkErrors([]);
    setFeedback(null);
    setErrorMsg(null);
    e.target.value = '';
  };

  const handleUploadBulkMatched = async () => {
    if (!bulkMatch) return;
    const totalToUpload =
      bulkMatch.matchedDishes.length + (bulkMatch.matchedSandwichFile ? 1 : 0);
    if (totalToUpload === 0) return;

    setBulkUploading(true);
    setBulkErrors([]);
    setFeedback(null);
    setErrorMsg(null);

    let completed = 0;
    let succeeded = 0;
    const failedMessages: string[] = [];

    try {
      for (const entry of bulkMatch.matchedDishes) {
        completed += 1;
        setBulkProgressText(
          `جاري رفع "${entry.dish.name}" (${completed} من ${totalToUpload})...`
        );
        try {
          const url = await uploadDishImage(entry.dish.id, entry.file);
          await updateDishImageUrl(entry.dish.id, url);
          succeeded += 1;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'فشل الرفع';
          failedMessages.push(`${entry.file.name} ← ${entry.dish.name}: ${msg}`);
        }
      }

      if (bulkMatch.matchedSandwichFile) {
        completed += 1;
        setBulkProgressText(
          `جاري رفع صورة السندويتشات الموحدة (${completed} من ${totalToUpload})...`
        );
        try {
          const url = await uploadDishImage(
            'sandwiches_shared',
            bulkMatch.matchedSandwichFile.file
          );
          await saveSandwichImageUrl(url);
          succeeded += 1;
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'فشل الرفع';
          failedMessages.push(
            `${bulkMatch.matchedSandwichFile.file.name} ← السندويتشات: ${msg}`
          );
        }
      }

      if (succeeded > 0) {
        setFeedback(
          `تم رفع وربط ${succeeded} صورة بنجاح بالجودة الأصلية ومزامنتها مع قائمة اليوم.`
        );
      }
      if (failedMessages.length > 0) {
        setBulkErrors(failedMessages);
      } else {
        setBulkMatch(null);
      }
    } finally {
      setBulkUploading(false);
      setBulkProgressText(null);
    }
  };

  const handleUploadSandwichImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSandwichImg(true);
    setSandwichUploadPct(0);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const url = await uploadDishImage('sandwiches_shared', file, (pct) => {
        setSandwichUploadPct(pct);
      });
      await saveSandwichImageUrl(url);
      setFeedback('تم تحديث صورة السندويتشات الموحدة بنجاح.');
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setErrorMsg(
        raw && !raw.startsWith('{')
          ? raw
          : 'تعذر رفع صورة السندويتشات حالياً. يرجى المحاولة مجدداً.'
      );
    } finally {
      setUploadingSandwichImg(false);
      setSandwichUploadPct(null);
      e.target.value = '';
    }
  };

  const handleSeedLibrary = async () => {
    setSeeding(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const added = await seedPermanentDishes(existingIds);
      setFeedback(
        added > 0
          ? `تم تحميل ${added} طبقاً إلى مكتبة الأطباق الدائمة بنجاح. (لم يُنشر أي طبق تلقائياً في قائمة اليوم).`
          : 'جميع أطباق المكتبة الدائمة الـ 37 موجودة بالفعل.'
      );
    } catch {
      setErrorMsg('تعذر تحميل مكتبة الأطباق الدائمة. يرجى التحقق من الاتصال.');
    } finally {
      setSeeding(false);
    }
  };

  const openAddModal = () => {
    setEditingDish(null);
    setName('');
    setPrice('');
    setCategory(DISH_CATEGORIES[0]);
    setImageUrl('');
    setErrorMsg(null);
    setModalSuccess(null);
    setUploadProgress(null);
    setModalOpen(true);
  };

  const openEditModal = (dish: Dish) => {
    setEditingDish(dish);
    setName(dish.name);
    setPrice(String(dish.price));
    setCategory(dish.category);
    setImageUrl(dish.imageUrl || '');
    setErrorMsg(null);
    setModalSuccess(null);
    setUploadProgress(null);
    setModalOpen(true);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setUploadProgress(0);
    setErrorMsg(null);
    setModalSuccess(null);
    try {
      const targetId = editingDish?.id ?? `new_${Date.now()}`;
      const url = await uploadDishImage(targetId, file, (pct) => {
        setUploadProgress(pct);
      });
      setImageUrl(url);

      if (editingDish) {
        await updateDishImageUrl(editingDish.id, url);
        setModalSuccess(
          'تم رفع الصورة وحفظها في قاعدة البيانات ومزامنتها مع قائمة اليوم بنجاح.'
        );
        setFeedback(`تم تحديث صورة طبق "${editingDish.name}" بنجاح.`);
      } else {
        setModalSuccess(
          'تم رفع الصورة بنجاح. اضغط على «إضافة الطبق» لإتمام الحفظ.'
        );
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setErrorMsg(
        raw && !raw.startsWith('{')
          ? raw
          : 'تعذر رفع الصورة حالياً. يرجى المحاولة مجدداً أو لصق رابط صورة HTTPS مباشرة.'
      );
    } finally {
      setUploadingImage(false);
      setUploadProgress(null);
      e.target.value = '';
    }
  };

  const handleDeleteR2Image = async () => {
    if (!imageUrl || !extractR2ImageKey(imageUrl)) return;
    setDeletingImage(true);
    setErrorMsg(null);
    setModalSuccess(null);
    try {
      await deleteDishImageFromR2(imageUrl);
      setImageUrl('');
      if (editingDish) {
        await updateDishImageUrl(editingDish.id, '');
        setModalSuccess('تم حذف الصورة من التخزين السحابي وتحديث الطبق بنجاح.');
        setFeedback(`تم حذف صورة طبق "${editingDish.name}".`);
      } else {
        setModalSuccess('تم حذف الصورة من التخزين السحابي بنجاح.');
      }
    } catch (err) {
      const raw = err instanceof Error ? err.message : '';
      setErrorMsg(
        raw && !raw.startsWith('{')
          ? raw
          : 'تعذر حذف الصورة من التخزين السحابي حالياً.'
      );
    } finally {
      setDeletingImage(false);
    }
  };

  const handleSaveDish = async (e: FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(price);
    if (!name.trim() || !Number.isFinite(numericPrice) || numericPrice < 50) {
      setErrorMsg('يرجى إدخال اسم طبق صحيح وسعر لا يقل عن 50 دج.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      if (editingDish) {
        await updateDish(editingDish.id, {
          name,
          price: numericPrice,
          category,
          imageUrl,
          sortOrder: editingDish.sortOrder,
        });
        setFeedback(`تم تحديث طبق "${name.trim()}" بنجاح.`);
      } else {
        const nextSort =
          dishes.length > 0
            ? Math.max(...dishes.map((d) => d.sortOrder || 0)) + 1
            : 1;
        await createDish({
          name,
          price: numericPrice,
          category,
          imageUrl,
          sortOrder: nextSort,
        });
        setFeedback(`تمت إضافة طبق "${name.trim()}" إلى المكتبة الدائمة.`);
      }
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error && !err.message.startsWith('{')
          ? err.message
          : 'تعذر حفظ الطبق. يرجى التحقق من البيانات.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await deleteDish(deleteTarget.id);
      setFeedback(`تم حذف طبق "${deleteTarget.name}" من المكتبة الدائمة.`);
      setDeleteTarget(null);
    } catch {
      setErrorMsg('تعذر حذف الطبق حالياً.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#231417]">
            مكتبة الأطباق الدائمة
          </h1>
          <p className="text-xs text-[#685658] mt-1 tabular-nums">
            إجمالي الأطباق: {dishes.length} طبق · أطباق بصور: {picturedCount} · دون صور:{' '}
            {Math.max(0, dishes.length - picturedCount)} (الأطباق المصورة تظهر أولاً
            للزبائن)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {missingSeedCount > 0 && (
            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedLibrary()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[#B48642] bg-[#FAF3E6] text-[#8E652A] rounded-lg hover:bg-[#F3E4C6] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Database className="w-4 h-4" />
              <span>
                {seeding
                  ? 'جاري تحميل المكتبة...'
                  : `تحميل مكتبة الـ 37 طبقاً الرسمية (${missingSeedCount} متبقي)`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#5C111D] text-white rounded-lg hover:bg-[#420A13] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة طبق جديد</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-[#EDF7F1] border border-[#C0E2CE] text-xs font-medium text-[#1F6340]">
          {feedback}
        </div>
      )}
      {errorMsg && !modalOpen && (
        <div className="p-3.5 rounded-lg bg-[#FDF2F2] border border-[#F3C6C6] text-xs font-medium text-[#9B1C1C]">
          {errorMsg}
        </div>
      )}

      {/* Bulk Filename-to-Dish Matching & Shared Sandwich Image Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Bulk Auto-Match Panel */}
        <div className="lg:col-span-8 bg-white border border-[#E5D9CC] rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h2 className="font-display text-xl font-bold text-[#231417]">
                ربط ورفع صور الأطباق تلقائياً حسب اسم الملف
              </h2>
              <p className="text-xs text-[#685658] leading-relaxed">
                اختر صور الأطباق المسماة باسم كل طبق (مثل:{' '}
                <span className="font-semibold text-[#231417]">شربة.jpg</span>،{' '}
                <span className="font-semibold text-[#231417]">ضولمة_لحم.jpg</span>).
                يتم الربط بالتطابق الدقيق لاسم الملف فقط دون تخمين، مع الحفاظ على
                الجودة الأصلية للصورة.
              </p>
            </div>
            <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold border border-[#5C111D] text-[#5C111D] rounded-lg hover:bg-[#5C111D] hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0">
              <FolderUp className="w-4 h-4" />
              <span>اختيار صور متعددة</span>
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                disabled={bulkUploading}
                onChange={handleBulkFilesSelected}
                className="sr-only"
              />
            </label>
          </div>

          {bulkMatch && (
            <div className="border-t border-[#F0E6DB] pt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#1F6340]">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      ملفات مطابقة:{' '}
                      {bulkMatch.matchedDishes.length +
                        (bulkMatch.matchedSandwichFile ? 1 : 0)}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#8E652A]">
                    <AlertCircle className="w-4 h-4" />
                    <span>
                      ملفات غير مطابقة (متجاهلة): {bulkMatch.unmatchedFiles.length}
                    </span>
                  </span>
                </div>
                <button
                  type="button"
                  disabled={bulkUploading}
                  onClick={() => {
                    setBulkMatch(null);
                    setBulkErrors([]);
                  }}
                  className="text-[#685658] hover:text-[#231417] hover:underline cursor-pointer"
                >
                  إلغاء المعاينة
                </button>
              </div>

              {(bulkMatch.matchedDishes.length > 0 ||
                bulkMatch.matchedSandwichFile) && (
                <div className="bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg p-3 max-h-48 overflow-y-auto space-y-1.5 text-xs">
                  {bulkMatch.matchedSandwichFile && (
                    <div className="flex items-center justify-between gap-2 py-1 border-b border-[#F0E6DB]">
                      <span className="text-[#4A3639] truncate">
                        {bulkMatch.matchedSandwichFile.file.name}
                      </span>
                      <span className="font-semibold text-[#1F6340] shrink-0">
                        ← صورة السندويتشات الموحدة
                      </span>
                    </div>
                  )}
                  {bulkMatch.matchedDishes.map((entry) => (
                    <div
                      key={entry.dish.id}
                      className="flex items-center justify-between gap-2 py-1 border-b border-[#F0E6DB] last:border-b-0"
                    >
                      <span className="text-[#4A3639] truncate">
                        {entry.file.name}
                      </span>
                      <span className="font-semibold text-[#1F6340] shrink-0">
                        ← {entry.dish.name}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {bulkMatch.unmatchedFiles.length > 0 && (
                <div className="bg-[#FAF3E6] border border-[#E6CFA6] rounded-lg p-3 max-h-36 overflow-y-auto space-y-1 text-xs text-[#7A541F]">
                  <p className="font-semibold">
                    ملفات لم يُعثر لها على تطابق دقيق (لن تُربط بأي طبق):
                  </p>
                  {bulkMatch.unmatchedFiles.map((item, idx) => (
                    <p key={`${item.file.name}-${idx}`} className="truncate">
                      • {item.file.name} — {item.reason}
                    </p>
                  ))}
                </div>
              )}

              {bulkErrors.length > 0 && (
                <div className="bg-[#FDF2F2] border border-[#F3C6C6] rounded-lg p-3 space-y-1 text-xs text-[#9B1C1C]">
                  {bulkErrors.map((err, i) => (
                    <p key={i}>• {err}</p>
                  ))}
                </div>
              )}

              {bulkProgressText && (
                <p className="text-xs font-medium text-[#5C111D]">
                  {bulkProgressText}
                </p>
              )}

              {(bulkMatch.matchedDishes.length > 0 ||
                bulkMatch.matchedSandwichFile) && (
                <button
                  type="button"
                  disabled={bulkUploading}
                  onClick={() => void handleUploadBulkMatched()}
                  className="px-5 py-2.5 bg-[#5C111D] text-white text-xs font-semibold rounded-lg hover:bg-[#420A13] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {bulkUploading
                    ? 'جاري الرفع والربط...'
                    : `رفع وربط ${
                        bulkMatch.matchedDishes.length +
                        (bulkMatch.matchedSandwichFile ? 1 : 0)
                      } صورة مطابقة بالجودة الأصلية`}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Single Shared Sandwich Image Card */}
        <div className="lg:col-span-4 bg-white border border-[#E5D9CC] rounded-xl p-5 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#8E652A]">
              {SANDWICH_CATEGORY} · صورة واحدة موحدة
            </p>
            <div className="rounded-lg overflow-hidden border border-[#E5D9CC]">
              <DishImageFrame
                imageUrl={sandwichImageUrl || DEFAULT_SANDWICH_IMAGE_URL}
                dishName="صورة السندويتشات الموحدة"
                category={SANDWICH_CATEGORY}
                aspectClass="aspect-[16/9]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold border border-[#E5D9CC] text-[#231417] rounded-lg hover:bg-[#F3ECE4] transition-colors cursor-pointer">
              <ImagePlus className="w-3.5 h-3.5" />
              <span>
                {uploadingSandwichImg
                  ? sandwichUploadPct !== null && sandwichUploadPct > 0
                    ? `جاري الرفع... ${sandwichUploadPct}%`
                    : 'جاري الرفع...'
                  : 'تغيير صورة السندويتشات'}
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                disabled={uploadingSandwichImg}
                onChange={handleUploadSandwichImage}
                className="sr-only"
              />
            </label>
            <p className="text-[11px] text-[#685658]">
              تُعرض هذه الصورة لجميع أنواع السندويتشات الـ 5.
            </p>
          </div>
        </div>
      </div>

      {/* Search & Category Filters */}
      <div className="bg-white border border-[#E5D9CC] rounded-xl p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#685658] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ابحث بالاسم أو التصنيف..."
            className="w-full pr-10 pl-4 py-2.5 text-sm bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg focus:outline-none focus:border-[#5C111D]"
          />
        </div>
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['الكل', ...DISH_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#5C111D] text-white'
                  : 'bg-[#F3ECE4] text-[#4A3639] hover:bg-[#E8DDD0]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Dishes Grid */}
      {dishes.length === 0 ? (
        <div className="bg-white border border-[#E5D9CC] rounded-xl p-10 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#231417]">
            مكتبة الأطباق الدائمة جاهزة للتهيئة
          </h2>
          <p className="text-sm text-[#685658] max-w-md mx-auto">
            يمكنك تحميل جميع الأطباق الـ 37 المعتمدة لمطعم ريان بأسعارها الرسمية
            بنقرة واحدة، ثم رفع صورك الحقيقية لكل طبق لاحقاً.
          </p>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedLibrary()}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold bg-[#5C111D] text-white rounded-lg hover:bg-[#420A13] transition-colors cursor-pointer"
          >
            <Database className="w-4 h-4" />
            <span>
              {seeding ? 'جاري التحميل...' : 'تحميل الـ 37 طبقاً الرسمية الآن'}
            </span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDishes.map((dish) => (
            <article
              key={dish.id}
              className="bg-white border border-[#E5D9CC] rounded-xl overflow-hidden flex flex-col"
            >
              <DishImageFrame
                imageUrl={resolveDishImageUrl(dish)}
                dishName={dish.name}
                category={dish.category}
                aspectClass="aspect-[16/10]"
              />
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs text-[#8E652A]">{dish.category}</p>
                  <h3 className="text-base font-semibold text-[#231417] mt-0.5">
                    {dish.name}
                  </h3>
                  <p className="text-sm font-bold text-[#5C111D] tabular-nums mt-1">
                    {formatDzd(dish.price)}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#F0E6DB] flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(dish)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#E5D9CC] rounded-lg text-[#231417] hover:bg-[#F3ECE4] transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>تعديل / صورة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(dish)}
                    aria-label={`حذف ${dish.name}`}
                    className="px-3 py-2 text-xs font-medium border border-[#F3C6C6] text-[#9B1C1C] rounded-lg hover:bg-[#FDF2F2] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Add / Edit Dish Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#231417]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={editingDish ? 'تعديل طبق' : 'إضافة طبق جديد'}
        >
          <div className="bg-white border border-[#E5D9CC] rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E5D9CC] flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#231417]">
                {editingDish ? 'تعديل بيانات الطبق' : 'إضافة طبق جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="إغلاق"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#685658] hover:bg-[#F3ECE4] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDish} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded-lg bg-[#FDF2F2] border border-[#F3C6C6] text-xs text-[#9B1C1C] leading-relaxed">
                  {errorMsg}
                </div>
              )}
              {modalSuccess && (
                <div className="p-3 rounded-lg bg-[#EDF7F1] border border-[#C0E2CE] text-xs text-[#1F6340] leading-relaxed">
                  {modalSuccess}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="dishName"
                  className="block text-xs font-medium text-[#231417]"
                >
                  اسم الطبق <span className="text-[#9B1C1C]">*</span>
                </label>
                <input
                  id="dishName"
                  type="text"
                  required
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: شخشوخة لحم"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg focus:outline-none focus:border-[#5C111D]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="dishPrice"
                    className="block text-xs font-medium text-[#231417]"
                  >
                    السعر (دج) <span className="text-[#9B1C1C]">*</span>
                  </label>
                  <input
                    id="dishPrice"
                    type="number"
                    required
                    min={50}
                    max={100000}
                    step={50}
                    dir="ltr"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="700"
                    className="w-full px-3.5 py-2.5 text-sm text-right bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg tabular-nums focus:outline-none focus:border-[#5C111D]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="dishCategory"
                    className="block text-xs font-medium text-[#231417]"
                  >
                    التصنيف <span className="text-[#9B1C1C]">*</span>
                  </label>
                  <select
                    id="dishCategory"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg focus:outline-none focus:border-[#5C111D]"
                  >
                    {DISH_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Real Photo Upload Section */}
              <div className="space-y-2.5 pt-2 border-t border-[#F0E6DB]">
                <label className="block text-xs font-medium text-[#231417]">
                  صورة حقيقية للطبق (اختياري)
                </label>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold border border-[#5C111D] text-[#5C111D] rounded-lg hover:bg-[#5C111D] hover:text-white transition-colors cursor-pointer">
                    <ImagePlus className="w-4 h-4" />
                    <span>
                      {uploadingImage
                        ? uploadProgress !== null && uploadProgress > 0
                          ? `جاري رفع الصورة... ${uploadProgress}%`
                          : 'جاري رفع الصورة...'
                        : 'رفع صورة من الجهاز'}
                    </span>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      disabled={uploadingImage || deletingImage}
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>

                  {imageUrl && (
                    <button
                      type="button"
                      disabled={uploadingImage || deletingImage}
                      onClick={() => {
                        setImageUrl('');
                        setModalSuccess(null);
                      }}
                      className="text-xs text-[#685658] hover:text-[#231417] hover:underline cursor-pointer"
                    >
                      إزالة الرابط
                    </button>
                  )}

                  {imageUrl && extractR2ImageKey(imageUrl) && (
                    <button
                      type="button"
                      disabled={uploadingImage || deletingImage}
                      onClick={() => void handleDeleteR2Image()}
                      className="text-xs text-[#9B1C1C] hover:underline cursor-pointer disabled:opacity-50"
                    >
                      {deletingImage ? 'جاري الحذف...' : 'حذف الصورة من R2'}
                    </button>
                  )}
                </div>

                {uploadingImage && uploadProgress !== null && (
                  <div className="space-y-1">
                    <div className="w-full h-2 bg-[#F3ECE4] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#5C111D] transition-all duration-200"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[#685658] tabular-nums">
                      تقدم الرفع: {uploadProgress}%
                    </p>
                  </div>
                )}

                <p className="text-[11px] text-[#685658]">
                  الصيغ المدعومة: JPG وPNG وWebP · الحد الأقصى للحجم: 5 ميغابايت.
                </p>

                <input
                  type="text"
                  dir="ltr"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://... (أو ألصق رابط صورة مباشرة)"
                  className="w-full px-3.5 py-2 text-xs text-right bg-[#FBF8F4] border border-[#E5D9CC] rounded-lg focus:outline-none focus:border-[#5C111D]"
                />

                {imageUrl && isValidDishImageUrl(imageUrl) && (
                  <div className="rounded-lg overflow-hidden border border-[#E5D9CC]">
                    <DishImageFrame
                      imageUrl={imageUrl}
                      dishName={name || 'معاينة الطبق'}
                      category={category}
                      aspectClass="aspect-[16/9]"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 pt-3 border-t border-[#F0E6DB]">
                <button
                  type="submit"
                  disabled={saving || uploadingImage}
                  className="flex-1 py-2.5 px-4 bg-[#5C111D] text-white text-sm font-semibold rounded-lg hover:bg-[#420A13] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {saving
                    ? 'جاري الحفظ...'
                    : editingDish
                    ? 'حفظ التعديلات'
                    : 'إضافة الطبق'}
                </button>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 border border-[#E5D9CC] text-sm font-medium text-[#231417] rounded-lg hover:bg-[#F3ECE4] transition-colors cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#231417]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="تأكيد حذف الطبق"
        >
          <div className="bg-white border border-[#E5D9CC] rounded-xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-[#231417]">
              تأكيد حذف الطبق
            </h2>
            <p className="text-sm text-[#685658] leading-relaxed">
              هل أنت متأكد من حذف طبق{' '}
              <strong className="text-[#231417]">«{deleteTarget.name}»</strong> من
              المكتبة الدائمة؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="flex-1 py-2.5 px-4 bg-[#9B1C1C] text-white text-xs font-semibold rounded-lg hover:bg-[#7A1414] disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'جاري الحذف...' : 'نعم، احذف الطبق'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 px-4 border border-[#E5D9CC] text-xs font-medium text-[#231417] rounded-lg hover:bg-[#F3ECE4] cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
