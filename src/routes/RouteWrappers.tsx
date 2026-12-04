import React, { useState, useEffect, lazy } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle } from 'lucide-react';
import type { Course, Certificate, NotificationItem, VNPayPaymentResult } from '../types';
import { LearningLayout } from '../layouts/LearningLayout';
import { CourseDetail } from '../components/catalog/CourseDetail';
import courseApi from '../api/courseApi';
import orderApi from '../api/orderApi';
import enrollmentApi, { type EnrollmentDto } from '../api/enrollmentApi';
import { parseVNPayCallback, cleanUrlQueryParams } from '../utils/vnpayHelper';
import { getPendingPurchase, clearPendingPurchase } from '../utils/pendingPurchase';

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
  onOpenCertificate: () => void;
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
      onOpenCertificate={onOpenCertificate}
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
        onOpenCertificate={onOpenCertificate}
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
export function PaymentResultWrapper({
  coursesList,
  loadMyEnrollments,
  loadNotifications,
  pushNotificationToast,
}: {
  coursesList: Course[];
  loadMyEnrollments: () => Promise<void>;
  loadNotifications: () => Promise<void>;
  pushNotificationToast: (n: NotificationItem) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();

  const [paymentResult, setPaymentResult] = useState<VNPayPaymentResult | null>(() =>
    parseVNPayCallback(location.search),
  );
  const [resolvedCourse, setResolvedCourse] = useState<Course | null>(null);
  const [resolvedCourseId, setResolvedCourseId] = useState<string>(() => getPendingPurchase() || '');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const res = parseVNPayCallback(location.search);
    if (res) {
      setPaymentResult(res);
      cleanUrlQueryParams();

      if (res.isSuccess) {
        void loadMyEnrollments();
        void loadNotifications();
      }

      pushNotificationToast({
        id: `pay_${Date.now()}`,
        title: res.isSuccess ? 'Thanh toán thành công' : 'Thanh toán không thành công',
        message: res.message,
        type: 'PAYMENT',
        timestamp: 'Vừa xong',
        isRead: false,
      });
    }
  }, [location.search, loadMyEnrollments, loadNotifications, pushNotificationToast]);

  useEffect(() => {
    let cancelled = false;

    const resolveCourse = async () => {
      let targetId = resolvedCourseId || getPendingPurchase() || '';

      if (!targetId) {
        try {
          const myEnr = await enrollmentApi.getMyEnrollments();
          if (myEnr.items && myEnr.items.length > 0) {
            const active = myEnr.items.find(e => e.status?.toUpperCase() === 'ACTIVE') || myEnr.items[0];
            if (active) targetId = active.courseId;
          }
        } catch (e) {
          console.warn('Lỗi kiểm tra enrollments:', e);
        }
      }

      if (!targetId && paymentResult?.orderId) {
        try {
          const rawOrderId = paymentResult.orderId.split('_')[0];
          const order = await orderApi.getOrderDetail(rawOrderId);
          if (order?.items?.[0]?.courseId) {
            targetId = order.items[0].courseId;
          }
        } catch (e) {
          console.warn('Lỗi kiểm tra đơn hàng từ orderApi:', e);
        }
      }

      if (targetId && !cancelled) {
        setResolvedCourseId(targetId);
        const fromList = coursesList.find(c => c.id === targetId);
        if (fromList) {
          setResolvedCourse(fromList);
        } else {
          try {
            const fetched = await courseApi.getCourseById(targetId);
            if (!cancelled) setResolvedCourse(fetched);
          } catch (err) {
            console.warn('Không tải được chi tiết khóa học:', err);
          }
        }
      }
    };

    void resolveCourse();

    return () => {
      cancelled = true;
    };
  }, [paymentResult?.orderId, coursesList, resolvedCourseId]);

  const handleStartLearning = async (overrideId?: string) => {
    setErrorMessage(null);
    try {
      let id = overrideId || resolvedCourseId || resolvedCourse?.id || getPendingPurchase();

      if (!id) {
        try {
          const myEnr = await enrollmentApi.getMyEnrollments();
          if (myEnr.items && myEnr.items.length > 0) {
            const active = myEnr.items.find(e => e.status?.toUpperCase() === 'ACTIVE') || myEnr.items[0];
            if (active) id = active.courseId;
          }
        } catch {}
      }

      if (!id && paymentResult?.orderId) {
        try {
          const rawOrderId = paymentResult.orderId.split('_')[0];
          const order = await orderApi.getOrderDetail(rawOrderId);
          if (order?.items?.[0]?.courseId) id = order.items[0].courseId;
        } catch {}
      }

      if (!id) {
        setErrorMessage('Không xác định được khóa học. Đang chuyển về Trang chủ...');
        setTimeout(() => navigate('/'), 1500);
        return;
      }

      clearPendingPurchase();
      navigate(`/learn/${id}`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Có lỗi khi vào phòng học.');
    }
  };

  if (!paymentResult) {
    return (
      <div className="max-w-md mx-auto my-24 p-6 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-3">
        <p className="text-sm text-slate-600">Không có dữ liệu giao dịch cần hiển thị.</p>
        <button
          onClick={() => navigate('/')}
          className="px-4 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-500 transition cursor-pointer"
        >
          Về Trang Chủ
        </button>
      </div>
    );
  }

  return (
    <PaymentResultView
      result={paymentResult}
      courseTitle={resolvedCourse?.title || 'Khóa học của bạn'}
      courseId={resolvedCourseId}
      onStartLearning={(cId) => void handleStartLearning(cId)}
      accessError={errorMessage}
      onRetry={() => {
        clearPendingPurchase();
        navigate(resolvedCourseId ? `/courses/${resolvedCourseId}` : '/');
      }}
      onBackHome={() => {
        clearPendingPurchase();
        navigate('/');
      }}
    />
  );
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
