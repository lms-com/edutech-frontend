import { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import confetti from 'canvas-confetti';
import { Loader2, Bell, X } from 'lucide-react';
import type { PortalType, Course, Certificate, NotificationItem } from './types';
import { MainLayout } from './layouts/MainLayout';
import { InstructorLayout } from './layouts/InstructorLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { CourseCatalog } from './components/catalog/CourseCatalog';
import { AuthModal } from './components/auth/AuthModal';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { NotFoundPage } from './components/common/StatusPages';
import {
  CourseDetailWrapper,
  LearningRoomWrapper,
  PaymentResultWrapper,
  InstructorStudioWrapper,
  PublicVerifyWrapper,
} from './routes/RouteWrappers';
import { useNotificationStream } from './hooks/useNotificationStream';
import { useVNPayCallback } from './hooks/useVNPayCallback';
import { canAccessPortal } from './utils/roles';
import { useAuthStore } from './stores/useAuthStore';
import courseApi from './api/courseApi';
import notificationApi from './api/notificationApi';
import { mapCertificate } from './api/mappers/notificationMapper';
import enrollmentApi, { type EnrollmentDto } from './api/enrollmentApi';

const CertificateView = lazy(() =>
  import('./components/certificate/CertificateView').then(m => ({ default: m.CertificateView })),
);
const InstructorCourseManager = lazy(() =>
  import('./components/instructor/InstructorCourseManager').then(m => ({ default: m.InstructorCourseManager })),
);
const AdminPortal = lazy(() =>
  import('./components/admin/AdminPortal').then(m => ({ default: m.AdminPortal })),
);
const OrderHistoryModal = lazy(() =>
  import('./components/payment/OrderHistoryModal').then(m => ({ default: m.OrderHistoryModal })),
);
const MyLearningPage = lazy(() =>
  import('./components/learner/MyLearningPage').then(m => ({ default: m.MyLearningPage })),
);
const ProfilePage = lazy(() =>
  import('./components/learner/ProfilePage').then(m => ({ default: m.ProfilePage })),
);

export default function App() {
  const navigate = useNavigate();
  const location = useLocation();

  const [coursesList, setCoursesList] = useState<Course[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const [myEnrollments, setMyEnrollments] = useState<EnrollmentDto[]>([]);
  const [enrollmentsLoading, setEnrollmentsLoading] = useState(false);
  const [courseCache, setCourseCache] = useState<Record<string, Course>>({});

  const [showCertificateModal, setShowCertificateModal] = useState(false);
  const [showOrderHistoryModal, setShowOrderHistoryModal] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [certificateForPreview, setCertificateForPreview] = useState<Certificate | null>(null);

  const fetchCurrentUser = useAuthStore(state => state.fetchCurrentUser);
  const currentUser = useAuthStore(state => state.user);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);

  const currentPortal: PortalType = location.pathname.startsWith('/instructor')
    ? 'instructor'
    : location.pathname.startsWith('/admin')
    ? 'admin'
    : location.pathname.startsWith('/verify') || location.pathname.startsWith('/certificates/verify')
    ? 'public_verify'
    : 'learner';

  useEffect(() => {
    void fetchCurrentUser();
  }, [fetchCurrentUser]);

  useEffect(() => {
    if (isAuthenticated) return;
    if (location.pathname.startsWith('/instructor') || location.pathname.startsWith('/admin')) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, location.pathname, navigate]);

  const handleSelectPortal = (portal: PortalType) => {
    if (!canAccessPortal(useAuthStore.getState().user?.roles, portal)) return;
    if (portal === 'instructor') navigate('/instructor');
    else if (portal === 'admin') navigate('/admin');
    else if (portal === 'public_verify') navigate('/verify');
    else navigate('/');
  };

  const loadCourses = useCallback(async () => {
    setCoursesLoading(true);
    setCoursesError(null);
    try {
      const page = await courseApi.getCourses({ size: 50 });
      setCoursesList(page.items);
      setCourseCache(prev => {
        const next = { ...prev };
        for (const c of page.items) {
          if (!next[c.id]) next[c.id] = c;
        }
        return next;
      });
    } catch (err: any) {
      setCoursesError(err?.message || 'Không tải được danh sách khóa học.');
    } finally {
      setCoursesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCourses();
  }, [loadCourses]);

  const loadMyEnrollments = useCallback(async () => {
    if (!localStorage.getItem('access_token')) {
      setMyEnrollments([]);
      return;
    }
    setEnrollmentsLoading(true);
    try {
      const items = await enrollmentApi.getAllMyEnrollments();
      setMyEnrollments(items);
    } catch {
      setMyEnrollments([]);
    } finally {
      setEnrollmentsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMyEnrollments();
  }, [loadMyEnrollments, isAuthenticated]);

  const {
    notifications,
    activeNotificationToast,
    setActiveNotificationToast,
    loadNotifications,
    handleMarkAllAsRead,
    handleMarkAsRead,
    pushNotificationToast,
  } = useNotificationStream(currentUser?.id, isAuthenticated);

  useVNPayCallback({
    loadMyEnrollments,
    loadNotifications,
    pushNotificationToast,
  });

  const ensureCourseDetail = useCallback(async (courseOrId: Course | string): Promise<Course> => {
    const id = typeof courseOrId === 'string' ? courseOrId : courseOrId.id;
    const existing = courseCache[id];
    if (existing && existing.sections && existing.sections.length > 0) {
      return existing;
    }
    const detail = await courseApi.getCourseById(id);
    setCourseCache(prev => ({ ...prev, [detail.id]: detail }));
    return detail;
  }, [courseCache]);

  const pollEnrollmentActive = useCallback(async (
    courseId: string,
    maxRetries = 6,
    delayMs = 800,
  ): Promise<EnrollmentDto | null> => {
    for (let i = 0; i < maxRetries; i++) {
      try {
        const enrollment = await enrollmentApi.findMyEnrollmentForCourse(courseId);
        if (enrollment && enrollment.status?.toUpperCase() === 'ACTIVE') {
          return enrollment;
        }
      } catch (err) {
        console.warn(`Lần thử ${i + 1}/${maxRetries} kiểm tra quyền học:`, err);
      }
      if (i < maxRetries - 1) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
    return null;
  }, []);

  const enrollInFreeCourse = async (course: Course) => {
    if (!isAuthenticated) {
      setIsAuthModalOpen(true);
      return;
    }
    const enrollment = await enrollmentApi.enrollInFreeCourse(course.id);
    setMyEnrollments(prev => [enrollment, ...prev.filter(item => item.courseId !== course.id)]);
    navigate(`/learn/${course.id}`);
  };

  const loadCertificates = useCallback(async (): Promise<Certificate[]> => {
    if (!isAuthenticated) {
      setCertificates([]);
      return [];
    }
    try {
      const list = await notificationApi.getMyCertificates();
      const mapped = list.map(dto => mapCertificate(dto, {
        courseTitle: coursesList.find(course => course.id === dto.courseId)?.title,
        studentName: currentUser?.fullName,
        studentEmail: currentUser?.email,
      }));
      setCertificates(mapped);
      return mapped;
    } catch (err) {
      console.warn('Không tải được chứng chỉ:', err);
      return [];
    }
  }, [isAuthenticated, coursesList, currentUser?.fullName, currentUser?.email]);

  useEffect(() => {
    void loadCertificates();
  }, [loadCertificates]);

  const activeCertificate = certificates[0] ?? null;
  const certificateToShow = certificateForPreview ?? activeCertificate;

  const handleOpenCertificate = async (courseId?: string) => {
    const select = (list: Certificate[]) =>
      courseId ? list.find(item => item.courseId === courseId) : list[0];
    const selected = select(certificates) ?? (isAuthenticated ? select(await loadCertificates()) : undefined);
    if (!selected) {
      pushNotificationToast({
        id: `certificate_${Date.now()}`, title: 'Chưa có chứng chỉ',
        message: 'Chưa tìm thấy chứng chỉ. Vui lòng kiểm tra lại sau.',
        type: 'CERTIFICATE', timestamp: 'Vừa xong', isRead: false,
      });
      return;
    }
    setCertificateForPreview(selected);
    setShowCertificateModal(true);
    confetti({ particleCount: 70, spread: 60, origin: { y: 0.4 } });
  };

  const handleOpenPublicVerify = (hash?: string) => {
    setShowCertificateModal(false);
    navigate(hash ? `/verify/${hash}` : '/verify');
  };

  const handleSelectNotification = (item: NotificationItem) => {
    if (item.type === 'CERTIFICATE' || item.type === 'COURSE_COMPLETED') {
      void handleOpenCertificate();
    } else if (item.type === 'ORDER_COMPLETED') {
      setShowOrderHistoryModal(true);
    } else if (
      item.type === 'COURSE_APPROVED' ||
      item.type === 'COURSE_REJECTED' ||
      item.type === 'PAYOUT_APPROVED' ||
      item.type === 'PAYOUT_REJECTED'
    ) {
      if (canAccessPortal(currentUser?.roles || [], 'instructor')) {
        navigate('/instructor');
      }
    }
  };

  const sharedHeaderProps = {
    currentPortal,
    onSelectPortal: handleSelectPortal,
    onOpenLearningRoom: () => {
      const lastEnrolled = myEnrollments.find(e => e.status?.toUpperCase() === 'ACTIVE');
      navigate(lastEnrolled ? `/learn/${lastEnrolled.courseId}` : '/');
    },
    onOpenCertificate: () => void handleOpenCertificate(),
    onOpenPublicVerify: () => handleOpenPublicVerify(),
    notifications,
    onMarkAllAsRead: handleMarkAllAsRead,
    onMarkAsRead: handleMarkAsRead,
    onSelectNotification: handleSelectNotification,
    onOpenAuthModal: () => setIsAuthModalOpen(true),
    onOpenOrderHistory: () => setShowOrderHistoryModal(true),
  };

  return (
    <Suspense
      fallback={
        <div className="min-h-[60vh] flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-[#2563eb]" />
          <span>Đang tải giao diện phân hệ...</span>
        </div>
      }
    >
      <Routes>
        <Route
          path="/"
          element={
            <MainLayout {...sharedHeaderProps}>
              <CourseCatalog
                courses={coursesList}
                enrollments={myEnrollments}
                enrollmentsLoading={enrollmentsLoading}
                loading={coursesLoading}
                error={coursesError}
                onRetry={loadCourses}
                onSelectCourse={(courseOrId) => {
                  const id = typeof courseOrId === 'string' ? courseOrId : courseOrId.id;
                  navigate(`/courses/${id}`);
                }}
                onEnterLearningRoom={(course) => navigate(`/learn/${course.id}`)}
              />
            </MainLayout>
          }
        />

        <Route
          path="/courses/:courseId"
          element={
            <MainLayout {...sharedHeaderProps}>
              <CourseDetailWrapper
                courseCache={courseCache}
                myEnrollments={myEnrollments}
                ensureCourseDetail={ensureCourseDetail}
                onEnrollFreeCourse={enrollInFreeCourse}
              />
            </MainLayout>
          }
        />

        <Route
          path="/learn/:courseId"
          element={
            <LearningRoomWrapper
              ensureCourseDetail={ensureCourseDetail}
              pollEnrollmentActive={pollEnrollmentActive}
              setMyEnrollments={setMyEnrollments}
              isAuthenticated={isAuthenticated}
              onOpenAuthModal={() => setIsAuthModalOpen(true)}
              onOpenCertificate={handleOpenCertificate}
              showCertificateModal={showCertificateModal}
              certificateToShow={certificateToShow}
              setShowCertificateModal={setShowCertificateModal}
              handleOpenPublicVerify={handleOpenPublicVerify}
            />
          }
        />
        <Route
          path="/learn/:courseId/lessons/:lessonId"
          element={
            <LearningRoomWrapper
              ensureCourseDetail={ensureCourseDetail}
              pollEnrollmentActive={pollEnrollmentActive}
              setMyEnrollments={setMyEnrollments}
              isAuthenticated={isAuthenticated}
              onOpenAuthModal={() => setIsAuthModalOpen(true)}
              onOpenCertificate={handleOpenCertificate}
              showCertificateModal={showCertificateModal}
              certificateToShow={certificateToShow}
              setShowCertificateModal={setShowCertificateModal}
              handleOpenPublicVerify={handleOpenPublicVerify}
            />
          }
        />

        <Route
          path="/payment/result"
          element={
            <MainLayout {...sharedHeaderProps}>
              <PaymentResultWrapper />
            </MainLayout>
          }
        />

        <Route
          path="/my-learning"
          element={
            <ProtectedRoute onOpenAuthModal={() => setIsAuthModalOpen(true)}>
              <MainLayout {...sharedHeaderProps}>
                <MyLearningPage
                  courses={coursesList}
                  enrollments={myEnrollments}
                  certificates={certificates}
                  loading={coursesLoading || enrollmentsLoading}
                  onEnterLearningRoom={(id) => navigate(`/learn/${id}`)}
                  onSelectCourse={(id) => navigate(`/courses/${id}`)}
                  onOpenCertificate={(cert) => {
                    setCertificateForPreview(cert);
                    setShowCertificateModal(true);
                  }}
                  onOpenOrderHistory={() => setShowOrderHistoryModal(true)}
                  onExploreCatalog={() => navigate('/')}
                />
              </MainLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <ProtectedRoute onOpenAuthModal={() => setIsAuthModalOpen(true)}>
              <MainLayout {...sharedHeaderProps}>
                <ProfilePage />
              </MainLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/instructor"
          element={
            <ProtectedRoute portal="instructor" onOpenAuthModal={() => setIsAuthModalOpen(true)}>
              <InstructorLayout {...sharedHeaderProps}>
                <InstructorCourseManager
                  onSelectCourse={(course) => navigate(`/instructor/courses/${course.id}`)}
                  onBackToLearner={() => navigate('/')}
                />
              </InstructorLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/instructor/courses/:courseId"
          element={
            <ProtectedRoute portal="instructor" onOpenAuthModal={() => setIsAuthModalOpen(true)}>
              <InstructorLayout {...sharedHeaderProps}>
                <InstructorStudioWrapper ensureCourseDetail={ensureCourseDetail} />
              </InstructorLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/admin"
          element={
            <ProtectedRoute portal="admin" onOpenAuthModal={() => setIsAuthModalOpen(true)}>
              <AdminLayout {...sharedHeaderProps} onBackToLearner={() => navigate('/')}>
                <AdminPortal
                  onPreviewCourse={(course) => navigate(`/learn/${course.id}?preview=true`)}
                  onBackToLearner={() => navigate('/')}
                />
              </AdminLayout>
            </ProtectedRoute>
          }
        />

        <Route
          path="/verify"
          element={
            <PublicVerifyWrapper
              setCertificateForPreview={setCertificateForPreview}
              setShowCertificateModal={setShowCertificateModal}
              showCertificateModal={showCertificateModal}
              certificateToShow={certificateToShow}
              handleOpenPublicVerify={handleOpenPublicVerify}
            />
          }
        />
        <Route
          path="/verify/:hash"
          element={
            <PublicVerifyWrapper
              setCertificateForPreview={setCertificateForPreview}
              setShowCertificateModal={setShowCertificateModal}
              showCertificateModal={showCertificateModal}
              certificateToShow={certificateToShow}
              handleOpenPublicVerify={handleOpenPublicVerify}
            />
          }
        />
        <Route
          path="/certificates/verify/:hash"
          element={
            <PublicVerifyWrapper
              setCertificateForPreview={setCertificateForPreview}
              setShowCertificateModal={setShowCertificateModal}
              showCertificateModal={showCertificateModal}
              certificateToShow={certificateToShow}
              handleOpenPublicVerify={handleOpenPublicVerify}
            />
          }
        />

        <Route
          path="*"
          element={
            <MainLayout {...sharedHeaderProps}>
              <NotFoundPage />
            </MainLayout>
          }
        />
      </Routes>

      {showCertificateModal && certificateToShow && (
        <CertificateView
          certificate={certificateToShow}
          onClose={() => setShowCertificateModal(false)}
          onOpenPublicVerify={handleOpenPublicVerify}
        />
      )}

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={(targetPortal) => {
          if (targetPortal) handleSelectPortal(targetPortal);
        }}
      />

      <OrderHistoryModal
        isOpen={showOrderHistoryModal}
        onClose={() => setShowOrderHistoryModal(false)}
        onSelectCourse={(courseId) => {
          setShowOrderHistoryModal(false);
          navigate(`/courses/${courseId}`);
        }}
      />

      {activeNotificationToast && (
        <div className="fixed top-20 right-5 z-60 max-w-sm w-full bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-200/90 p-4 animate-in slide-in-from-right duration-300">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
              <Bell className="w-4 h-4 text-blue-600" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Thông báo mới</span>
                <button
                  type="button"
                  onClick={() => setActiveNotificationToast(null)}
                  className="text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <h4 className="text-xs font-bold text-slate-900 mt-0.5 line-clamp-1">{activeNotificationToast.title}</h4>
              <p className="text-[11px] text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                {activeNotificationToast.message}
              </p>
              <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-[10px] text-slate-400">Vừa xong</span>
                <button
                  type="button"
                  onClick={() => {
                    handleSelectNotification(activeNotificationToast);
                    setActiveNotificationToast(null);
                  }}
                  className="text-[11px] font-bold text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
                >
                  Xem chi tiết →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Suspense>
  );
}
