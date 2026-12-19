export type PortalType = 'learner' | 'instructor' | 'admin' | 'public_verify';

export interface Lesson {
  id: string;
  title: string;
  durationMinutes: number;
  videoUrl?: string;
  mediaId: string;
  isHlsEncrypted: boolean;
  isPreview: boolean;
  summary: string;
  resources: { name: string; size: string; type: string; url: string }[];
  isCompleted?: boolean;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: { key: 'A' | 'B' | 'C' | 'D'; text: string; answerId?: string }[];
  /** Backend ẩn đáp án đúng với học viên; điểm do server chấm từ answerId đã chọn. */
  correctAnswer?: 'A' | 'B' | 'C' | 'D';
  explanation: string;
}

export interface Quiz {
  id: string;
  title: string;
  durationMinutes: number;
  passScore: number; // e.g. 80%
  questions: QuizQuestion[];
  isCompleted?: boolean;
  score?: number;
}

export interface CourseSection {
  id: string;
  title: string;
  lessons: Lesson[];
  quiz?: Quiz;
}

export interface InstructorProfile {
  id: string;
  name: string;
  title: string;
  avatar: string;
  bio: string;
  totalStudents: number;
  totalCourses: number;
  rating: number;
}

export interface Course {
  id: string;
  title: string;
  slug: string;
  categoryId?: string;
  category: string;
  subcategory: string;
  thumbnail: string;
  trailerVideoUrl: string;
  instructor: InstructorProfile;
  rating: number;
  reviewsCount: number;
  price: number;
  discountPrice?: number;
  /**
   * Backend trả enum tiếng Anh (BEGINNER/INTERMEDIATE/ADVANCED) nên không thể khai
   * báo là union tiếng Việt. Bộ chuyển đổi ở src/api/mappers dịch sang nhãn hiển thị.
   */
  level: string;
  durationHours: number;
  totalLessons: number;
  updatedAt: string;
  language: string;
  shortDescription: string;
  whatYouWillLearn: string[];
  sections: CourseSection[];
  /** PUBLISHED / PENDING / DRAFT / REJECTED tuỳ enum phía backend. */
  status: string;
  rejectionNote?: string;
  overrideCommissionRate?: number;
}

export interface Certificate {
  id: string;
  courseId: string;
  courseTitle: string;
  studentName: string;
  studentEmail: string;
  issueDate: string;
  qrCodeHash: string;
  pdfUrl: string;
  instructorName: string;
  directorName: string;
  grade: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  /**
   * Phản chiếu enum NotificationType của backend:
   * ORDER_COMPLETED | COURSE_APPROVED | COURSE_REJECTED | COURSE_COMPLETED | OTP_SENT
   */
  type: string;
  timestamp: string;
  isRead: boolean;
  link?: string;
}

export interface DeviceSession {
  deviceId: string;
  deviceFingerprint?: string;
  deviceName: string;
  userId?: string;
  userEmail?: string;
  userFullName?: string;
  ipAddress?: string;
  browser?: string;
  os?: string;
  lastActive: string;
  loginAt?: string;
  isCurrent: boolean;
  isBlocked?: boolean;
}

export interface PayoutRequest {
  id: string;
  instructorId: string;
  instructorName?: string;
  amount: number;
  currencyCode?: string;
  bankName: string;
  bankAccount: string;
  bankOwner: string;
  status: 'PENDING' | 'APPROVED' | 'SUCCESS' | 'REJECTED';
  requestedAt: string;
  processedAt?: string;
  rejectReason?: string;
  bankReferenceNo?: string;
}

export interface InstructorWalletBalance {
  actualBalance: number;
  availableBalance: number;
  blockedBalance: number;
  pendingBalance: number;
}

export interface InstructorBankAccount {
  id: string;
  instructorId: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  isPrimary: boolean;
}

export interface ReviewItem {
  id: string;
  userName: string;
  userAvatar: string;
  rating: number;
  date: string;
  comment: string;
}

export interface RatingSummary {
  courseId: string;
  averageRating: number;
  totalReviews: number;
  starDistribution: Record<number, number>;
}

export interface QuizQuestionResult {
  questionId: string;
  questionText: string;
  selectedAnswerId?: string | null;
  correctAnswerIds: string[];
  isCorrect: boolean;
  explanation: string;
}

export interface VNPayPaymentResult {
  isSuccess: boolean;
  responseCode: string;
  orderId?: string;
  amount?: number;
  bankCode?: string;
  transactionNo?: string;
  cardType?: string;
  payDate?: string;
  orderInfo?: string;
  message: string;
}

export interface OrderItem {
  id: string;
  courseId: string;
  courseName: string;
  instructorId: string;
  originalPrice: number;
  discountAmount: number;
  finalPrice: number;
}

export interface OrderSummary {
  id: string;
  totalPrice: number;
  currencyCode: string;
  status: 'PENDING' | 'CANCELLED' | 'PAID' | 'REFUND_REQUESTED' | 'REFUNDED' | 'DELETED';
  transactionNo?: string;
  paidAt?: string;
  createdAt: string;
  rawCreatedAt?: string;
  rawPaidAt?: string;
  items: OrderItem[];
}

export interface RefundRequestItem {
  courseId: string;
  courseName: string;
  instructorId: string;
  finalPrice: number;
}

export interface RefundRequest {
  id: string;
  orderId: string;
  learnerId: string;
  amount: number;
  currencyCode: string;
  reason: string;
  detail?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminNote?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
  orderCreatedAt?: string;
  items?: RefundRequestItem[];
}

export interface InstructorAnalyticsOverview {
  totalStudents: number;
  totalCourses: number;
  thisMonthRevenue: number;
  lastMonthRevenue: number;
  growthRate: number;
  thisMonthSales: number;
  availableBalance: number;
  pendingBalance: number;
  actualBalance: number;
  allTimeRevenue: number;
}

export interface RevenueChartPoint {
  period: string;
  label: string;
  revenue: number;
  grossSales: number;
  orderCount: number;
}

export interface CourseRevenueBreakdown {
  courseId: string;
  courseTitle: string;
  basePrice: number;
  grossRevenue: number;
  netRevenue: number;
  platformFee: number;
  commissionRate: number;
  salesCount: number;
}

export * from './types/auth';

