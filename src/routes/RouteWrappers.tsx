import React, { useState, useEffect, lazy } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import type { Course, Certificate, OrderSummary } from '../types';
import { LearningLayout } from '../layouts/LearningLayout';
import { CourseDetail } from '../components/catalog/CourseDetail';
import orderApi from '../api/orderApi';
import type { EnrollmentDto } from '../api/enrollmentApi';

const LearningRoom = lazy(() =>
  import('../components/learning/LearningRoom').then(m => ({ default: m.LearningRoom })),
);
const CertificateView = lazy(() =>
  import('../components/certificate/CertificateView').then(m => ({ default: m.CertificateView })),
);
const PublicVerifyView = lazy(() =>
  import('../components/certificate/PublicVerifyView').then(m => ({ default: m.PublicVerifyView })),
);
const InstructorStudio = lazy(() =>
  import('../components/instructor/InstructorStudio').then(m => ({ default: m.InstructorStudio })),
);
const PaymentResultView = lazy(() =>
  import('../components/payment/PaymentResultView').then(m => ({ default: m.PaymentResultView })),
);

/** Wrapper chi tiết khóa học: /courses/:courseId */
export function CourseDetailWrapper({
  courseCache,
  myEnrollments,
  ensureCourseDetail,
  onEnrollFreeCourse,
}: {
  courseCache: Record<string, Course>;
  myEnrollments: EnrollmentDto[];
  ensureCourseDetail: (c: Course | string) => Promise<Course>;
  onEnrollFreeCourse: (c: Course) => Promise<void>;
}) {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(courseCache[courseId || ''] || null);
  const [loading, setLoading] = useState(!course);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    ensureCourseDetail(courseId)
      .then((detail) => {
        if (!cancelled) setCourse(detail);
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(
            err?.code === 401
              ? 'Bạn cần đăng nhập để xem chi tiết khóa học này.'
              : err?.message || 'Không tải được chi tiết khóa học.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [courseId, ensureCourseDetail]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-32 text-sm text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        Đang tải chi tiết khóa học...
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="max-w-xl mx-auto my-16 p-6 bg-rose-50 border border-rose-200 rounded-2xl text-sm text-rose-700 space-y-3">
        <div className="flex items-start gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error || 'Không tìm thấy thông tin khóa học.'}</span>
        </div>
        <button
          onClick={() => navigate('/')}
          className="px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-xs font-semibold hover:bg-rose-100 transition cursor-pointer"
        >
          Quay lại danh mục khóa học
        </button>
      </div>
    );
  }

  const isEnrolled = myEnrollments.some(
    (item) => item.courseId === course.id && item.status?.toUpperCase() === 'ACTIVE',
  );

  return (
    <CourseDetail
      course={course}
      isEnrolled={isEnrolled}
      onBack={() => navigate('/')}
      onStartLearning={(c) => navigate(`/learn/${c.id}`)}
      onEnrollFreeCourse={onEnrollFreeCourse}
      onSelectRelatedCourse={(c) => {
        const id = typeof c === 'string' ? c : c.id;
        navigate(`/courses/${id}`);
      }}
    />
  );
}

/** Wrapper phòng học trực tuyến LMS: /learn/:courseId */
export function LearningRoomWrapper({
  ensureCourseDetail,
  pollEnrollmentActive,
  setMyEnrollments,
  isAuthenticated,
  onOpenAuthModal,
  onOpenCertificate,
  showCertificateModal,
  certificateToShow,
  setShowCertificateModal,
  handleOpenPublicVerify,
}: {
  ensureCourseDetail: (c: Course | string) => Promise<Course>;
  pollEnrollmentActive: (id: string) => Promise<EnrollmentDto | null>;
  setMyEnrollments: React.Dispatch<React.SetStateAction<EnrollmentDto[]>>;
  isAuthenticated: boolean;
  onOpenAuthModal: () => void;
  onOpenCertificate: (courseId?: string) => void;
  showCertificateModal: boolean;
  certificateToShow: Certificate | null;
  setShowCertificateModal: (show: boolean) => void;
  handleOpenPublicVerify: (hash?: string) => void;
}) {
  const { courseId, lessonId } = useParams<{ courseId: string; lessonId?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const isPreview = searchParams.get('preview') === 'true';

  const [course, setCourse] = useState<Course | null>(null);
  const [enrollment, setEnrollment] = useState<EnrollmentDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    const initLearning = async () => {
      try {
        if (!isPreview && !isAuthenticated) {
          onOpenAuthModal();
          setError('Bạn cần đăng nhập để tham gia phòng học.');
          setLoading(false);
          return;
        }

        let currentEnrollment: EnrollmentDto | null = null;
        if (!isPreview) {
          currentEnrollment = await pollEnrollmentActive(courseId);
          if (!currentEnrollment || currentEnrollment.status?.toUpperCase() !== 'ACTIVE') {
            setError('Khóa học chưa được kích hoạt. Hãy hoàn tất thanh toán và kiểm tra lại.');
            setLoading(false);
            return;
          }
          if (!cancelled) {
            setEnrollment(currentEnrollment);
            setMyEnrollments(prev => [currentEnrollment!, ...prev.filter(i => i.courseId !== courseId)]);
          }
        }

        const fullCourse = await ensureCourseDetail(courseId);
        if (!cancelled) {
          setCourse(fullCourse);
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.message || 'Không thể mở phòng học.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void initLearning();

    return () => {
      cancelled = true;
    };
  }, [courseId, isPreview, isAuthenticated, ensureCourseDetail, pollEnrollmentActive, onOpenAuthModal, setMyEnrollments]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex flex-col items-center justify-center gap-3 text-white">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
        <span className="text-sm font-medium text-slate-300">Đang chuẩn bị phòng học và tải bài giảng...</span>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#1e293b] border border-slate-700 rounded-3xl p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-white text-base">Chưa thể vào phòng học</h3>
          <p className="text-xs text-slate-400 leading-relaxed">{error || 'Không tìm thấy thông tin khóa học.'}</p>
          <div className="pt-2 flex flex-col gap-2">
            <button
              onClick={() => navigate(`/courses/${courseId}`)}
              className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition cursor-pointer"
            >
              Xem trang khóa học
            </button>
            <button
              onClick={() => navigate('/')}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition cursor-pointer"
            >
              Về trang chủ
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <LearningLayout
      courseTitle={course.title}
      progressPercent={enrollment?.completedRate ?? 0}
      onBack={() => navigate(`/courses/${course.id}`)}
      onOpenCertificate={() => onOpenCertificate(courseId)}
    >
      <LearningRoom
        course={course}
        enrollment={enrollment}
        previewMode={isPreview}
        initialLessonId={lessonId}
        onSelectLesson={(newLessonId) => {
          navigate(`/learn/${course.id}/lessons/${newLessonId}${isPreview ? '?preview=true' : ''}`, { replace: true });
        }}
        onBack={() => navigate(`/courses/${course.id}`)}
        onOpenCertificate={() => onOpenCertificate(courseId)}
      />

      {showCertificateModal && certificateToShow && (
        <CertificateView
          certificate={certificateToShow}
          onClose={() => setShowCertificateModal(false)}
          onOpenPublicVerify={handleOpenPublicVerify}
        />
      )}
    </LearningLayout>
  );
}

/** Wrapper trang kết quả thanh toán VNPay: /payment/result */
export function PaymentResultWrapper() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const reference = new URLSearchParams(search).get('vnp_TxnRef') ?? '';
  const orderId = reference.replace(/_\d+$/, '');
  const [order, setOrder] = useState<OrderSummary | null>(null);
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let polls = 0;
    setOrder(null);
    setNotice('');
    async function refresh() {
      try {
        const current = await orderApi.getOrderDetail(orderId);
        if (!active) return;
        setOrder(current);
        if (current.status === 'PENDING' && ++polls < 6) timer = setTimeout(refresh, 1500);
      } catch {
        if (active) setNotice('Chưa tải được đơn hàng. Vui lòng kiểm tra lại hoặc mở lịch sử đơn hàng.');
      }
    }
    if (orderId) void refresh();
    return () => { active = false; clearTimeout(timer); };
  }, [orderId, attempt]);

  const verified = order?.id === orderId ? order : null;
  const result = React.useMemo(() => {
    if (!verified || !['PAID', 'CANCELLED'].includes(verified.status)) return null;
    const paid = verified.status === 'PAID';
    return {
      isSuccess: paid, responseCode: paid ? '00' : '24', orderId: verified.id,
      amount: verified.totalPrice, transactionNo: verified.transactionNo, payDate: verified.paidAt,
      message: paid ? 'EduTech đã xác nhận thanh toán đơn hàng.' : 'Đơn hàng đã bị hủy.',
    };
  }, [verified]);

  if (!verified || !result) {
    const status = verified?.status;
    const message = !orderId ? 'Thiếu mã đơn hàng.' : notice || (
      status === 'REFUNDED' ? 'Đơn hàng đã hoàn tiền.' :
      status === 'REFUND_REQUESTED' ? 'Đơn hàng đang được xét hoàn tiền.' :
      status === 'DELETED' ? 'Đơn hàng đã bị xóa.' : 'Đang chờ EduTech xác nhận đơn hàng.'
    );
    return <section className="max-w-md mx-auto my-24 p-6 text-center space-y-4">
      <p role="status">{message}</p>
      {orderId && <button onClick={() => setAttempt(n => n + 1)}>Kiểm tra lại</button>}
      <button className="block mx-auto underline" onClick={() => navigate('/orders')}>Lịch sử đơn hàng</button>
    </section>;
  }

  const item = verified.items.length === 1 ? verified.items[0] : undefined;
  return <PaymentResultView result={result} courseTitle={item?.courseName} courseId={item?.courseId}
    onStartLearning={() => navigate(item?.courseId ? `/learn/${item.courseId}` : '/my-learning')}
    onRetry={() => navigate(item?.courseId ? `/courses/${item.courseId}` : '/orders')}
    onBackHome={() => navigate('/')} />;
}

/** Wrapper Studio Giảng viên: /instructor/courses/:courseId */
export function InstructorStudioWrapper({
  ensureCourseDetail,
}: {
  ensureCourseDetail: (c: Course | string) => Promise<Course>;
}) {
  const { courseId } = useParams<{ courseId: string }>();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!courseId) return;
    let cancelled = false;
    setLoading(true);

    ensureCourseDetail(courseId)
      .then((detail) => {
        if (!cancelled) setCourse(detail);
      })
      .catch((err) => {
        console.error('Không tải được studio khóa học:', err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [courseId, ensureCourseDetail]);

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-32 text-sm text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
        Đang nạp dữ liệu Studio Giảng viên...
      </div>
    );
  }

  if (!course) {
    return (
      <div className="max-w-xl mx-auto my-16 p-6 bg-rose-50 border border-rose-200 rounded-2xl text-sm text-rose-700 space-y-3">
        <span>Không tìm thấy thông tin khóa học giảng dạy.</span>
        <div>
          <button
            onClick={() => navigate('/instructor')}
            className="px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-xs font-semibold hover:bg-rose-100 transition cursor-pointer"
          >
            Về danh sách khóa học giảng viên
          </button>
        </div>
      </div>
    );
  }

  return (
    <InstructorStudio
      course={course}
      onEnterLearningRoom={(c) => navigate(`/learn/${c.id}?preview=true`)}
      onBackToCourseList={() => navigate('/instructor')}
      onBackToLearner={() => navigate('/')}
    />
  );
}

/** Wrapper trang xác thực chứng chỉ công khai: /verify hoặc /verify/:hash */
export function PublicVerifyWrapper({
  setCertificateForPreview,
  setShowCertificateModal,
  showCertificateModal,
  certificateToShow,
  handleOpenPublicVerify,
}: {
  setCertificateForPreview: (c: Certificate | null) => void;
  setShowCertificateModal: (show: boolean) => void;
  showCertificateModal: boolean;
  certificateToShow: Certificate | null;
  handleOpenPublicVerify: (hash?: string) => void;
}) {
  const { hash } = useParams<{ hash: string }>();
  const navigate = useNavigate();

  return (
    <>
      <PublicVerifyView
        hash={hash || ''}
        onBackToApp={() => navigate('/')}
        onOpenCertificatePreview={(found) => {
          setCertificateForPreview(found);
          setShowCertificateModal(true);
        }}
      />
      {showCertificateModal && certificateToShow && (
        <CertificateView
          certificate={certificateToShow}
          onClose={() => setShowCertificateModal(false)}
          onOpenPublicVerify={handleOpenPublicVerify}
        />
      )}
    </>
  );
}
