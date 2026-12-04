import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Course } from '../../types';
import type { EnrollmentDto } from '../../api/enrollmentApi';
import courseApi, { type CategoryDto } from '../../api/courseApi';
import { CourseThumbnail } from '../common/CourseThumbnail';
import { formatVND } from '../../utils/format';
import {
  Search,
  BookOpen,
  PlayCircle,
  SlidersHorizontal,
  ShieldCheck,
  Award,
  Loader2,
  AlertCircle,
  RefreshCw,
  Sparkles,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';

interface CourseCatalogProps {
  courses: Course[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onSelectCourse: (course: Course) => void;
  onEnterLearningRoom: (course: Course) => void;
  enrollments?: EnrollmentDto[];
  enrollmentsLoading?: boolean;
}

const LEVEL_OPTIONS = ['Tất cả trình độ', 'Cơ bản', 'Trung cấp', 'Nâng cao'];

const LEVEL_TO_BACKEND: Record<string, string> = {
  'Cơ bản': 'BEGINNER',
  'Trung cấp': 'INTERMEDIATE',
  'Nâng cao': 'ADVANCED',
};

const CATALOG_PAGE_SIZE = 12;

export const CourseCatalog: React.FC<CourseCatalogProps> = ({
  courses,
  loading = false,
  error = null,
  onRetry,
  onSelectCourse,
  onEnterLearningRoom,
  enrollments = [],
  enrollmentsLoading = false,
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [selectedCategoryId, setSelectedCategoryId] = useState(() => searchParams.get('category') || 'ALL');
  const [selectedLevel, setSelectedLevel] = useState(() => searchParams.get('level') || 'Tất cả trình độ');
  const [priceFilter, setPriceFilter] = useState<'ALL' | 'PAID' | 'FREE'>(() => {
    const p = searchParams.get('price');
    return p === 'PAID' || p === 'FREE' ? p : 'ALL';
  });
  const [currentPage, setCurrentPage] = useState(() => {
    const raw = Number(searchParams.get('page') || 0);
    return Number.isFinite(raw) && raw >= 0 ? Math.floor(raw) : 0;
  });

  useEffect(() => {
    const next = new URLSearchParams();
    if (searchQuery.trim()) next.set('q', searchQuery.trim());
    if (selectedCategoryId !== 'ALL') next.set('category', selectedCategoryId);
    if (selectedLevel !== LEVEL_OPTIONS[0]) next.set('level', selectedLevel);
    if (priceFilter !== 'ALL') next.set('price', priceFilter);
    if (currentPage > 0) next.set('page', String(currentPage));
    setSearchParams(next, { replace: true });
  }, [searchQuery, selectedCategoryId, selectedLevel, priceFilter, currentPage, setSearchParams]);

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [serverCourses, setServerCourses] = useState<Course[]>([]);
  const [serverTotalPages, setServerTotalPages] = useState(1);
  const [serverTotalElements, setServerTotalElements] = useState(0);
  const [serverLoading, setServerLoading] = useState(true);
  const [serverError, setServerError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const data = await courseApi.getCategories();
        if (!cancelled) setCategories(data);
      } catch (err: any) {
        if (!cancelled) setCategoriesError(err?.message || 'Không tải được danh mục.');
      }
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setServerLoading(true);
      setServerError(null);
      try {
        const pageResult = await courseApi.getCatalogCourses({
          page: currentPage,
          size: CATALOG_PAGE_SIZE,
          keyword: searchQuery.trim() || undefined,
          categoryId: selectedCategoryId !== 'ALL' ? selectedCategoryId : undefined,
          level: LEVEL_TO_BACKEND[selectedLevel],
          minPrice: priceFilter === 'PAID' ? 1 : undefined,
          maxPrice: priceFilter === 'FREE' ? 0 : undefined,
        });
        if (cancelled) return;
        setServerCourses(pageResult.items);
        setServerTotalPages(Math.max(1, pageResult.totalPages || 1));
        setServerTotalElements(pageResult.totalElements ?? pageResult.items.length);
      } catch (err: any) {
        if (!cancelled) setServerError(err?.message || 'Không tải được danh sách khóa học.');
      } finally {
        if (!cancelled) setServerLoading(false);
      }
    }, searchQuery ? 300 : 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, selectedCategoryId, selectedLevel, priceFilter, currentPage, refreshTick]);

  const activeEnrollments = enrollments.filter(item => item.status?.toUpperCase() === 'ACTIVE');
  const enrolledCourseIds = new Set(activeEnrollments.map(item => item.courseId));
  const myCourses = courses.filter(course => enrolledCourseIds.has(course.id));
  const catalogCourses = serverCourses.filter(course => !enrolledCourseIds.has(course.id));
  const activeLoading = loading || serverLoading;
  const activeError = error || serverError;
  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    selectedCategoryId !== 'ALL' ||
    selectedLevel !== LEVEL_OPTIONS[0] ||
    priceFilter !== 'ALL';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategoryId('ALL');
    setSelectedLevel(LEVEL_OPTIONS[0]);
    setPriceFilter('ALL');
    setCurrentPage(0);
  };

  const featuredCourse = courses.find(course => !enrolledCourseIds.has(course.id)) ?? courses[0];

  return (
    <div className="space-y-10 pb-16">
      {/* 1. HIGH-END CINEMATIC HERO BANNER */}
      <section className="relative rounded-3xl overflow-hidden bg-[#060b19] text-white p-7 md:p-11 border border-slate-800/90 shadow-[0_24px_60px_rgba(6,11,25,0.38)]">
        {/* Editorial 3D Hero Backdrop */}
        <img
          src="/images/hero-banner.jpg"
          alt="Kiến trúc hệ thống đám mây và nền tảng học tập EduTech"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-85 select-none pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#060b19] via-[#060b19]/90 to-[#060b19]/35 pointer-events-none" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060b19]/80 via-transparent to-[#060b19]/25 pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-indigo-500/15 text-indigo-200 text-xs font-semibold border border-indigo-400/25 backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-sky-400" />
              <span>Nền tảng Đào tạo Chuyên sâu Chuẩn Doanh Nghiệp 2026</span>
            </div>

            <h1 className="text-3xl md:text-5xl font-black tracking-tight leading-[1.12] text-white text-balance">
              Nâng tầm Kỹ năng Lập trình &amp;{' '}
              <span className="bg-gradient-to-r from-sky-300 via-indigo-200 to-emerald-300 bg-clip-text text-transparent">
                Kiến trúc Hệ thống Đám mây
              </span>
            </h1>

            <p className="text-sm md:text-base text-slate-300 leading-relaxed font-normal max-w-xl text-pretty">
              Học tập qua video HLS phân giải thích ứng (ABR), thực hành dự án phân tán microservices thực tế, kiểm tra năng lực chấm điểm tự động và nhận chứng chỉ số hóa xác thực QR.
            </p>

            {/* Quick Metrics Pillars */}
            <div className="pt-1 flex flex-wrap items-center gap-2.5 text-xs text-slate-200">
              <div className="flex items-center gap-1.5 bg-white/8 border border-white/15 px-3 py-1.5 rounded-lg backdrop-blur-md">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Bảo mật AES-128 HLS</span>
              </div>
              <div className="flex items-center gap-1.5 bg-white/8 border border-white/15 px-3 py-1.5 rounded-lg backdrop-blur-md">
                <Award className="w-4 h-4 text-amber-400" />
                <span>Chứng chỉ số QR độc bản</span>
              </div>
              <div className="flex items-center gap-1.5 bg-white/8 border border-white/15 px-3 py-1.5 rounded-lg backdrop-blur-md">
                <TrendingUp className="w-4 h-4 text-sky-400" />
                <span>Giảng viên chuyên gia</span>
              </div>
            </div>

            {featuredCourse && (
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  onClick={() => onSelectCourse(featuredCourse)}
                  className="group inline-flex items-center gap-3 px-6 py-3 rounded-full bg-indigo-600 hover:bg-indigo-500 active:scale-[0.98] text-white text-xs md:text-sm font-bold shadow-lg shadow-indigo-950/50 transition-all duration-200 cursor-pointer"
                >
                  <PlayCircle className="w-4 h-4 text-white group-hover:scale-110 transition-transform" />
                  <span>Khám phá khóa học tiêu biểu</span>
                  <span className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-xs group-hover:translate-x-0.5 transition-transform">
                    →
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Right Spotlight Preview Card (Asymmetric Editorial Balance) */}
          {featuredCourse && (
            <div className="hidden lg:block lg:col-span-5">
              <div
                onClick={() => onSelectCourse(featuredCourse)}
                className="group bg-slate-900/75 hover:bg-slate-900/90 backdrop-blur-xl rounded-2xl border border-white/15 hover:border-sky-400/40 overflow-hidden shadow-2xl transition-all duration-300 hover:-translate-y-1 cursor-pointer"
              >
                <div className="relative aspect-video overflow-hidden bg-slate-950">
                  <CourseThumbnail
                    src={featuredCourse.thumbnail}
                    alt={featuredCourse.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-emerald-500/90 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                    Khóa học nổi bật
                  </span>
                  <span className="absolute bottom-3 right-3 w-9 h-9 rounded-full bg-white/95 text-indigo-600 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                    <PlayCircle className="w-5 h-5" />
                  </span>
                </div>
                <div className="p-4 space-y-2">
                  {featuredCourse.category && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      {featuredCourse.category}
                    </span>
                  )}
                  <h2 className="text-sm font-bold text-white line-clamp-2 leading-snug group-hover:text-sky-200 transition-colors">
                    {featuredCourse.title}
                  </h2>
                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                    <span className="font-black text-emerald-300 tabular-nums">
                      {featuredCourse.price > 0 ? formatVND(featuredCourse.price) : 'Miễn phí'}
                    </span>
                    <span className="text-slate-300 font-semibold group-hover:text-white inline-flex items-center gap-1">
                      Xem lộ trình <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. KHÓA HỌC CỦA TÔI (MY ACTIVE ENROLLMENTS) */}
      {(enrollmentsLoading || myCourses.length > 0) && (
        <section className="space-y-4" aria-labelledby="my-courses-heading">
          <div className="flex items-end justify-between gap-3 pb-1 border-b border-slate-200/60">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <h2 id="my-courses-heading" className="text-lg md:text-xl font-black text-slate-900 tracking-tight">
                  Khóa học của tôi
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">Tiếp tục hành trình học tập và hoàn thành chứng chỉ</p>
            </div>
            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-3 py-1 rounded-full">
              {myCourses.length} khóa đang học
            </span>
          </div>

          {enrollmentsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {[1, 2].map(i => (
                <div key={i} className="bg-white rounded-2xl border border-slate-200/80 p-4 flex gap-4 animate-pulse">
                  <div className="w-32 aspect-video bg-slate-200 rounded-xl shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="w-16 h-3 bg-slate-200 rounded" />
                    <div className="w-3/4 h-4 bg-slate-200 rounded" />
                    <div className="w-24 h-6 bg-slate-200 rounded-lg mt-2" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {myCourses.map(course => {
                const enrollment = activeEnrollments.find(item => item.courseId === course.id);
                const rate = enrollment?.completedRate ?? 0;
                return (
                  <article 
                    key={course.id} 
                    className="bg-white rounded-2xl border border-slate-200/80 hover:border-emerald-300 p-4 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between gap-4 group"
                  >
                    <div className="flex gap-4 items-start">
                      <div className="w-28 sm:w-32 aspect-video rounded-xl overflow-hidden shrink-0 bg-slate-900 relative">
                        <CourseThumbnail 
                          src={course.thumbnail} 
                          alt={course.title} 
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                        />
                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <PlayCircle className="w-6 h-6 text-white" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Đã kích hoạt
                        </span>
                        <h3 className="text-xs md:text-sm font-bold text-slate-900 mt-1 line-clamp-2 leading-snug group-hover:text-indigo-600 transition-colors">
                          {course.title}
                        </h3>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                        <span>Tiến độ học tập</span>
                        <span className="font-mono text-indigo-600">{rate}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-500"
                          style={{ width: `${rate}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onEnterLearningRoom(course)}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
                      >
                        <PlayCircle className="w-3.5 h-3.5 text-indigo-400 group-hover:text-white" />
                        <span>Tiếp tục học</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectCourse(course)}
                        className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition-colors cursor-pointer"
                        title="Xem trang giới thiệu khóa học"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* 3. SEARCH & CATEGORIES FLOATING FILTER */}
      <div className="bg-white p-4 md:p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => {
              setSearchQuery(e.target.value);
              setCurrentPage(0);
            }}
            placeholder="Tìm kiếm theo tên khóa học hoặc nội dung..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs md:text-sm focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 bg-slate-50/60 transition-all"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0 scrollbar-none">
          <button
            onClick={() => {
              setSelectedCategoryId('ALL');
              setCurrentPage(0);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
              selectedCategoryId === 'ALL'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Tất cả danh mục
          </button>
          {categories.map(category => (
            <button
              key={category.id}
              onClick={() => {
                setSelectedCategoryId(category.id);
                setCurrentPage(0);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                selectedCategoryId === category.id
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      {categoriesError && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{categoriesError} — bộ lọc danh mục tạm thời không dùng được.</span>
        </div>
      )}

      {/* 4. MAIN LAYOUT: SIDEBAR FILTER & COURSE CARDS */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Left Filter Sidebar */}
        <aside className="space-y-6 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs h-fit">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <span className="font-bold text-sm text-slate-900 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-indigo-600" />
              Bộ lọc nâng cao
            </span>
            <button
              onClick={resetFilters}
              className="text-xs text-indigo-600 hover:underline font-semibold cursor-pointer"
            >
              Đặt lại
            </button>
          </div>

          <div className="space-y-2.5">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Trình độ
            </label>
            <div className="space-y-2">
              {LEVEL_OPTIONS.map(level => (
                <label key={level} className="flex items-center gap-2.5 text-xs text-slate-600 cursor-pointer hover:text-slate-900 font-medium">
                  <input
                    type="radio"
                    name="level"
                    checked={selectedLevel === level}
                    onChange={() => {
                      setSelectedLevel(level);
                      setCurrentPage(0);
                    }}
                    className="accent-indigo-600 w-3.5 h-3.5"
                  />
                  <span>{level}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 pt-4 border-t border-slate-100">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Mức giá
            </label>
            <div className="space-y-2">
              {[
                { key: 'ALL', label: 'Tất cả mức giá' },
                { key: 'PAID', label: 'Khóa có phí' },
                { key: 'FREE', label: 'Khóa miễn phí' }
              ].map(item => (
                <label key={item.key} className="flex items-center gap-2.5 text-xs text-slate-600 cursor-pointer hover:text-slate-900 font-medium">
                  <input
                    type="radio"
                    name="price"
                    checked={priceFilter === item.key}
                    onChange={() => {
                      setPriceFilter(item.key as 'ALL' | 'PAID' | 'FREE');
                      setCurrentPage(0);
                    }}
                    className="accent-indigo-600 w-3.5 h-3.5"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        </aside>

        {/* Course Cards Grid */}
        <div className="lg:col-span-3 space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
            <span>
              {activeLoading
                ? 'Đang tải danh sách...'
                : <>
                    Tìm thấy <strong className="text-slate-900">{catalogCourses.length}</strong> khóa học phù hợp
                    {serverTotalElements > catalogCourses.length && ` (tổng ${serverTotalElements})`}
                  </>}
            </span>
            {serverTotalPages > 1 && !activeLoading && (
              <span>Trang {currentPage + 1} / {serverTotalPages}</span>
            )}
          </div>

          {activeLoading && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs animate-pulse">
                  <div className="aspect-video bg-slate-200" />
                  <div className="p-5 space-y-3">
                    <div className="w-20 h-4 bg-slate-200 rounded-md" />
                    <div className="w-full h-5 bg-slate-200 rounded-md" />
                    <div className="w-3/4 h-3 bg-slate-100 rounded-md" />
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                      <div className="w-24 h-5 bg-slate-200 rounded-md" />
                      <div className="w-16 h-4 bg-slate-200 rounded-md" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!activeLoading && activeError && (
            <div className="p-6 bg-rose-50 border border-rose-200 rounded-2xl text-sm text-rose-700 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Không tải được danh sách khóa học</p>
                  <p className="text-xs mt-1">{activeError}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  onRetry?.();
                  setRefreshTick(t => t + 1);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-rose-200 text-xs font-semibold hover:bg-rose-100 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Thử lại
              </button>
            </div>
          )}

          {!activeLoading && !activeError && catalogCourses.length === 0 && (
            <div className="p-16 text-center text-sm text-slate-500 bg-white rounded-3xl border border-dashed border-slate-200 space-y-3">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="font-bold text-slate-700">
                {serverCourses.length === 0
                  ? hasActiveFilter
                    ? 'Không có khóa học nào khớp bộ lọc hiện tại.'
                    : 'Chưa có khóa học nào được xuất bản.'
                  : 'Bạn đã ghi danh tất cả khóa học khớp bộ lọc.'}
              </p>
              {hasActiveFilter && (
                <button
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-bold text-xs hover:bg-indigo-100 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Xóa bộ lọc và xem tất cả khóa học
                </button>
              )}
            </div>
          )}

          {/* Double-Bezel High-End Course Cards */}
          {!activeLoading && !activeError && catalogCourses.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {catalogCourses.map(course => (
                <div
                  key={course.id}
                  className="bg-white rounded-2xl border border-slate-200/80 hover:border-indigo-300 overflow-hidden shadow-xs hover:shadow-[0_12px_30px_rgba(15,23,42,0.08)] hover:-translate-y-1 transition-all duration-300 flex flex-col group"
                >
                  <div
                    className="relative aspect-video overflow-hidden bg-slate-900 cursor-pointer"
                    onClick={() => onSelectCourse(course)}
                  >
                    <CourseThumbnail
                      src={course.thumbnail}
                      alt={course.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    {course.level && (
                      <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-slate-900/80 backdrop-blur-md text-white text-[10px] font-bold tracking-wide uppercase">
                        {course.level}
                      </div>
                    )}
                    <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="w-10 h-10 rounded-full bg-white/90 text-indigo-600 flex items-center justify-center shadow-lg transform scale-75 group-hover:scale-100 transition-transform">
                        <PlayCircle className="w-6 h-6" />
                      </span>
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-1.5">
                      {course.category && (
                        <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider bg-indigo-50 px-2 py-0.5 rounded-md">
                          {course.category}
                        </span>
                      )}
                      <h3
                        onClick={() => onSelectCourse(course)}
                        className="text-sm font-bold text-slate-900 leading-snug line-clamp-2 hover:text-indigo-600 cursor-pointer transition-colors pt-0.5"
                      >
                        {course.title}
                      </h3>
                      {course.shortDescription && (
                        <p className="text-xs text-slate-500 line-clamp-2 font-normal">
                          {course.shortDescription}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Học phí</span>
                        <span className="text-sm md:text-base font-black text-slate-900 tabular-nums">
                          {course.price > 0 ? formatVND(course.price) : 'Miễn phí'}
                        </span>
                      </div>

                      <button
                        onClick={() => onSelectCourse(course)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-indigo-600 hover:text-white text-slate-700 text-xs font-bold transition-all cursor-pointer group/btn"
                      >
                        <span>Chi tiết</span>
                        <ChevronRight className="w-3.5 h-3.5 group-hover/btn:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Server-side Pagination Bar */}
          {serverTotalPages > 1 && !activeLoading && !activeError && (
            <div className="flex items-center justify-between pt-4 border-t border-slate-200/80">
              <button
                type="button"
                disabled={currentPage === 0}
                onClick={() => setCurrentPage(p => Math.max(0, p - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Trang trước</span>
              </button>

              <span className="text-xs font-semibold text-slate-600">
                Trang <strong className="text-slate-900">{currentPage + 1}</strong> / {serverTotalPages}
              </span>

              <button
                type="button"
                disabled={currentPage + 1 >= serverTotalPages}
                onClick={() => setCurrentPage(p => Math.min(serverTotalPages - 1, p + 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition"
              >
                <span>Trang sau</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CourseCatalog;
