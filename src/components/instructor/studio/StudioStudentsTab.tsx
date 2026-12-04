import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  Search,
  User,
  Users,
} from 'lucide-react';
import enrollmentApi, { type EnrollmentDto } from '../../../api/enrollmentApi';

interface StudioStudentsTabProps {
  courseId: string;
}

const PAGE_SIZE = 15;

/**
 * Tab theo dõi danh sách học viên ghi danh và tiến độ hoàn thành khóa học trong Instructor Studio.
 */
export const StudioStudentsTab: React.FC<StudioStudentsTabProps> = ({ courseId }) => {
  const [students, setStudents] = useState<EnrollmentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');

  const loadStudents = useCallback(async (targetPage: number) => {
    setLoading(true);
    setError(null);
    try {
      const result = await enrollmentApi.getCourseEnrollments(courseId, targetPage, PAGE_SIZE);
      setStudents(result.items);
      setTotalPages(Math.max(1, result.totalPages || 1));
      setTotalElements(result.totalElements ?? result.items.length);
    } catch (err: any) {
      setError(err?.message || 'Không tải được danh sách học viên.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    setPage(0);
  }, [courseId]);

  useEffect(() => {
    void loadStudents(page);
  }, [page, loadStudents]);

  const keyword = searchQuery.trim().toLowerCase();
  const visibleStudents = keyword
    ? students.filter(s =>
        (s.learnerName || '').toLowerCase().includes(keyword) ||
        s.learnerId.toLowerCase().includes(keyword),
      )
    : students;

  const formatDate = (iso?: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('vi-VN');
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Học viên &amp; Tiến độ học tập</h2>
            <p className="text-xs text-slate-500">
              Tổng cộng <strong className="text-slate-800">{totalElements}</strong> lượt ghi danh
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Lọc theo tên hoặc ID..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-indigo-500 bg-slate-50"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadStudents(page)}
            disabled={loading}
            className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
            title="Làm mới danh sách"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadStudents(page)}
            className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 font-semibold hover:bg-rose-100 cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {loading ? (
        <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
          <span>Đang tải danh sách học viên...</span>
        </div>
      ) : visibleStudents.length === 0 ? (
        <div className="py-14 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-2xl">
          {students.length === 0
            ? 'Khóa học này chưa có học viên nào ghi danh.'
            : 'Không có học viên nào trong trang hiện tại khớp từ khóa.'}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 px-3">Học viên</th>
                <th className="py-3 px-3">Ngày ghi danh</th>
                <th className="py-3 px-3">Tiến độ hoàn thành</th>
                <th className="py-3 px-3">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {visibleStudents.map(student => {
                const progress = Math.min(100, Math.max(0, Math.round(Number(student.completedRate ?? 0))));
                const isRevoked = student.status?.toUpperCase() === 'REVOKED';
                return (
                  <tr key={student.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-2.5">
                        {student.learnerAvatar ? (
                          <img
                            src={student.learnerAvatar}
                            alt={student.learnerName || 'Học viên'}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                            <User className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">
                            {student.learnerName || 'Học viên ẩn danh'}
                          </p>
                          <p className="text-[11px] text-slate-400 font-mono truncate">
                            {student.learnerId.slice(0, 8)}…
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-slate-600 font-medium">
                      {formatDate(student.startedAt)}
                    </td>
                    <td className="py-3.5 px-3 min-w-[180px]">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              progress >= 100 ? 'bg-emerald-500' : 'bg-indigo-600'
                            }`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <span className="font-bold text-slate-700 w-10 text-right">{progress}%</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          isRevoked
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        }`}
                      >
                        {isRevoked ? 'Đã thu hồi' : 'Đang học'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <button
            type="button"
            disabled={page === 0 || loading}
            onClick={() => setPage(p => Math.max(0, p - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Trang trước</span>
          </button>
          <span className="text-xs font-semibold text-slate-500">
            Trang {page + 1} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page + 1 >= totalPages || loading}
            onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <span>Trang sau</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
