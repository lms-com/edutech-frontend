import React from 'react';
import { Loader2 } from 'lucide-react';
import type { PortalType } from '../../types';
import { useAuthStore } from '../../stores/useAuthStore';
import { canAccessPortal } from '../../utils/roles';
import { ForbiddenPage } from './StatusPages';

interface ProtectedRouteProps {
  portal?: PortalType;
  requireAuth?: boolean;
  onOpenAuthModal?: () => void;
  children: React.ReactNode;
}

/**
 * Bảo vệ route theo trạng thái đăng nhập và vai trò portal.
 * Chờ fetchCurrentUser hoàn tất (nếu có token) trước khi kết luận 403.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  portal,
  requireAuth = true,
  onOpenAuthModal,
  children,
}) => {
  const user = useAuthStore(state => state.user);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const isInitializing = useAuthStore(state => state.isLoading);

  if (isInitializing && localStorage.getItem('access_token') && !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
        <span>Đang xác thực quyền truy cập...</span>
      </div>
    );
  }

  if (requireAuth && !isAuthenticated) {
    return <ForbiddenPage isAuthenticated={false} onOpenAuthModal={onOpenAuthModal} />;
  }

  if (portal && !canAccessPortal(user?.roles, portal)) {
    return <ForbiddenPage isAuthenticated={isAuthenticated} onOpenAuthModal={onOpenAuthModal} />;
  }

  return <>{children}</>;
};
