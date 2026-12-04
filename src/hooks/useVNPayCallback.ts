import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { NotificationItem, VNPayPaymentResult } from '../types';

interface UseVNPayCallbackOptions {
  loadMyEnrollments: () => Promise<void>;
  loadNotifications: () => Promise<void>;
  pushNotificationToast: (toast: NotificationItem) => void;
}

/**
 * Hook đồng bộ callback thanh toán VNPay từ URL gốc, QR verify và BroadcastChannel giữa các tab.
 */
export function useVNPayCallback({
  loadMyEnrollments,
  loadNotifications,
  pushNotificationToast,
}: UseVNPayCallbackOptions) {
  const location = useLocation();
  const navigate = useNavigate();

  // Đồng bộ kết quả thanh toán từ các tab khác qua BroadcastChannel
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    let bc: BroadcastChannel | null = null;
    try {
      bc = new BroadcastChannel('edutech_payment');
      bc.onmessage = (event) => {
        if (event.data?.type === 'VNPAY_PAYMENT_COMPLETED') {
          const res = event.data.result as VNPayPaymentResult;
          void loadMyEnrollments();
          void loadNotifications();
          if (res?.isSuccess) {
            pushNotificationToast({
              id: `bc_pay_${Date.now()}`,
              title: 'Thanh toán thành công',
              message: res.message || 'Khóa học của bạn đã được kích hoạt thành công!',
              type: 'PAYMENT',
              timestamp: 'Vừa xong',
              isRead: false,
            });
          }
        }
      };
    } catch (e) {
      console.warn('Lỗi lắng nghe BroadcastChannel:', e);
    }
    return () => {
      if (bc) bc.close();
    };
  }, [loadMyEnrollments, loadNotifications, pushNotificationToast]);

  // Chuyển hướng query VNPay callback nếu người dùng quay về URL gốc
  useEffect(() => {
    if (location.pathname === '/' && location.search && location.search.includes('vnp_')) {
      navigate(`/payment/result${location.search}`, { replace: true });
    }
  }, [location.pathname, location.search, navigate]);

  // Chuyển hướng query verify QR code nếu truy cập /?verify=...
  useEffect(() => {
    const verifyHash = new URLSearchParams(location.search).get('verify');
    if (verifyHash) {
      navigate(`/verify/${verifyHash}`, { replace: true });
    }
  }, [location.search, navigate]);
}
