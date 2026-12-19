import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  PlayCircle,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import type { Certificate, Course } from '../../types';
import courseApi from '../../api/courseApi';
import type { EnrollmentDto } from '../../api/enrollmentApi';
import { CourseThumbnail } from '../common/CourseThumbnail';

interface MyLearningPageProps {
  courses: Course[];
  enrollments: EnrollmentDto[];
  certificates: Certificate[];
  loading?: boolean;
  onEnterLearningRoom: (courseId: string) => void;
  onSelectCourse: (courseId: string) => void;
  onOpenCertificate: (cert: Certificate) => void;
  onOpenOrderHistory: () => void;
  onExploreCatalog: () => void;
}

type FilterTab = 'ALL' | 'IN_PROGRESS' | 'COMPLETED';

export const MyLearningPage: React.FC<MyLearningPageProps> = ({
  courses,
  enrollments,
  certificates,
  loading = false,
  onEnterLearningRoom,
  onSelectCourse,
  onOpenCertificate,
  onOpenOrderHistory,
  onExploreCatalog,
}) => {
  const [activeTab, setActiveTab] = useState<FilterTab>('ALL');

  const activeEnrollments = useMemo(
    () => enrollments.filter(item => item.status?.toUpperCase() === 'ACTIVE'),
    [enrollments],
  );

  const [details, setDetails] = useState<Record<string, Course>>({});
  const catalog = useMemo(() => new Map(courses.map(course => [course.id, course])), [courses]);

  useEffect(() => {
    let cancelled = false;
    async function loadMissing() {
      const ids = [...new Set(activeEnrollments.map(item => item.courseId))].filter(id => !catalog.has(id));
      for (let index = 0; index < ids.length && !cancelled; index += 6) {
        const batch = await Promise.allSettled(ids.slice(index, index + 6).map(id => courseApi.getCourseById(id)));
        if (cancelled) return;
        const found = batch.flatMap(result => result.status === 'fulfilled' ? [[result.value.id, result.value]] : []);
        setDetails(previous => ({ ...previous, ...Object.fromEntries(found) }));
      }
    }
    void loadMissing();
    return () => { cancelled = true; };
  }, [activeEnrollments, catalog]);

  const enrolledItems = activeEnrollments.map(enrollment => ({
    enrollment, course: catalog.get(enrollment.courseId) ?? details[enrollment.courseId],
  }));

  const filteredItems = useMemo(() => {
    if (activeTab === 'COMPLETED') {
      return enrolledItems.filter(item => (item.enrollment.completedRate ?? 0) >= 100);
    }
    if (activeTab === 'IN_PROGRESS') {
      return enrolledItems.filter(item => (item.enrollment.completedRate ?? 0) < 100);
    }
    return enrolledItems;
  }, [enrolledItems, activeTab]);

  return (
    <div className="space-y-8 pb-16">
      <section className="relative rounded-3xl overflow-hidden bg-[#070d1f] text-white border border-slate-800 p-6 md:p-8 shadow-xl flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <img
          src="/images/hero-banner.jpg"
          alt="Không gian học tập cá nhân EduTech"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-55 select-none pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#070d1f] via-[#070d1f]/90 to-[#070d1f]/40 pointer-events-none" />

        <div className="relative z-10 space-y-1.5 max-w-xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-400/15 border border-sky-300/25 text-sky-200 text-[11px] font-bold">
            <Sparkles className="w-3.5 h-3.5 text-sky-300" />
            Không gian học tập cá nhân
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">Khóa học của tôi</h1>
          <p className="text-xs md:text-sm text-slate-300">
            Theo dõi tiến độ học tập, tiếp tục bài giảng đang dở và xem chứng chỉ số hóa bạn đã đạt được.
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenOrderHistory}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/15 bg-white/10 hover:bg-white/20 backdrop-blur-md text-white text-xs font-bold transition cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-amber-300" />
            Lịch sử đơn hàng
          </button>
          <button
            type="button"
            onClick={onExploreCatalog}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition shadow-sm cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Khám phá thêm khóa học
          </button>
        </div>
      </section>

      {/* Bộ lọc trạng thái học tập */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'ALL', label: `Tất cả (${enrolledItems.length})` },
            {
              id: 'IN_PROGRESS',
              label: `Đang học (${enrolledItems.filter(i => (i.enrollment.completedRate ?? 0) < 100).length})`,
            },
            {
              id: 'COMPLETED',
              label: `Đã hoàn thành (${enrolledItems.filter(i => (i.enrollment.completedRate ?? 0) >= 100).length})`,
            },
          ] as const
        ).map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Danh sách khóa học đã ghi danh */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map(idx => (
            <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 animate-pulse">
              <div className="aspect-video bg-slate-200 rounded-xl" />
              <div className="h-4 bg-slate-200 rounded w-3/4" />
              <div className="h-3 bg-slate-200 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">Chưa có khóa học phù hợp trong mục này</h3>
          <p className="text-xs text-slate-500">
            Hãy chọn khóa học mới từ thư viện hoặc chuyển sang tab khác để kiểm tra tiến độ của bạn.
          </p>
          <button
            type="button"
            onClick={onExploreCatalog}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
          >
            Xem danh mục khóa học
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map(({ enrollment, course }) => {
            const rate = enrollment.completedRate ?? 0;
            const isDone = rate >= 100;
            return (
              <article
                key={enrollment.id}
                className="bg-white rounded-2xl border border-slate-200/80 hover:border-blue-300 p-4 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="aspect-video rounded-xl overflow-hidden bg-slate-900 relative">
                    <CourseThumbnail
                      src={course?.thumbnail}
                      alt={(course?.title ?? 'Khóa học đã ghi danh')}
                      className="w-full h-full object-cover"
                    />
                    <span
                      className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        isDone
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-900/80 text-white backdrop-blur-xs'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {isDone ? 'Đã hoàn thành' : 'Đang học'}
                    </span>
                  </div>

                  <div>
                    <p className="text-[11px] font-semibold text-blue-600">{course?.category || 'Khóa học'}</p>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5 line-clamp-2">{(course?.title ?? 'Khóa học đã ghi danh')}</h3>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                      <span>Tiến độ hoàn thành</span>
                      <span className="font-mono text-blue-600">{rate}%</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 rounded-full transition-all"
                        style={{ width: `${Math.min(100, Math.max(0, rate))}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onEnterLearningRoom(enrollment.courseId)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    {isDone ? 'Xem lại bài học' : 'Tiếp tục học'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectCourse(enrollment.courseId)}
                    className="px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold transition cursor-pointer"
                  >
                    Chi tiết
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Chứng chỉ đạt được */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">Chứng chỉ đã đạt ({certificates.length})</h2>
          </div>
        </div>

        {certificates.length === 0 ? (
          <p className="text-xs text-slate-500">
            Hoàn thành 100% bài học và bài kiểm tra trong một khóa học để tự động nhận chứng chỉ số có mã QR.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {certificates.map(cert => (
              <div
                key={cert.id}
                className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 truncate">{cert.courseTitle}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Cấp ngày: {cert.issueDate} • Mã: <span className="font-mono">{cert.qrCodeHash}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenCertificate(cert)}
                  className="shrink-0 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer"
                >
                  Xem chứng chỉ
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
