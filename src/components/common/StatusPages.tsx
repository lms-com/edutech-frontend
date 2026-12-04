import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, ShieldAlert, Home, ArrowLeft } from 'lucide-react';

/** Trang 404 khi người dùng truy cập đường dẫn không tồn tại. */
export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-xs p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <Compass className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
            404 • Không tìm thấy trang
          </span>
          <h1 className="text-xl font-bold text-slate-900">Đường dẫn này không tồn tại</h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            Trang hoặc khóa học bạn đang tìm có thể đã được di chuyển hoặc thay đổi địa chỉ.
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quay lại
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            Về trang chủ
          </button>
        </div>
      </div>
    </div>
  );
};

/** Trang 403 khi tài khoản không đủ quyền truy cập phân hệ. */
export const ForbiddenPage: React.FC<{ onOpenAuthModal?: () => void; isAuthenticated?: boolean }> = ({
  onOpenAuthModal,
  isAuthenticated = false,
}) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl shadow-xs p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold">
            403 • Không có quyền truy cập
          </span>
          <h1 className="text-xl font-bold text-slate-900">Bạn chưa được cấp quyền vào khu vực này</h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            {isAuthenticated
              ? 'Tài khoản hiện tại không có vai trò phù hợp để mở phân hệ này.'
              : 'Vui lòng đăng nhập bằng tài khoản có thẩm quyền để tiếp tục.'}
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5 pt-2">
          {!isAuthenticated && onOpenAuthModal && (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
            >
              Đăng nhập ngay
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            Về trang chủ
          </button>
        </div>
      </div>
    </div>
  );
};
