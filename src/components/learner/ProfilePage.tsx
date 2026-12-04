import React, { useEffect, useState } from 'react';
import { Laptop, ShieldCheck, KeyRound, Lock, Mail, User as UserIcon, Loader2 } from 'lucide-react';
import { useAuthStore } from '../../stores/useAuthStore';
import deviceApi, { type UserDeviceItem } from '../../api/deviceApi';
import { getDeviceFingerprint } from '../../utils/fingerprint';
import { primaryRoleLabel } from '../../utils/roles';
import { formatDateTime } from '../../utils/format';
import { UserSecuritySettingsModal } from '../security/UserSecuritySettingsModal';

export const ProfilePage: React.FC = () => {
  const user = useAuthStore(state => state.user);
  const [devices, setDevices] = useState<UserDeviceItem[]>([]);
  const [devicesLoading, setDevicesLoading] = useState(true);
  const [devicesError, setDevicesError] = useState<string | null>(null);
  const [currentFingerprint, setCurrentFingerprint] = useState<string>('');
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [securityInitialTab, setSecurityInitialTab] = useState<'password' | 'pin'>('password');

  useEffect(() => {
    let cancelled = false;
    const loadProfileDevices = async () => {
      setDevicesLoading(true);
      setDevicesError(null);
      try {
        const [fp, list] = await Promise.all([
          getDeviceFingerprint(),
          deviceApi.getMyDevices(),
        ]);
        if (!cancelled) {
          setCurrentFingerprint(fp);
          setDevices(list);
        }
      } catch (err: any) {
        if (!cancelled) {
          setDevicesError(err?.message || 'Không tải được danh sách thiết bị đang đăng nhập.');
        }
      } finally {
        if (!cancelled) setDevicesLoading(false);
      }
    };

    void loadProfileDevices();
    return () => {
      cancelled = true;
    };
  }, []);

  const formatFriendlyDeviceName = (fp: string) => {
    if (fp === currentFingerprint) {
      return 'Trình duyệt hiện tại';
    }
    const shortTag = fp.length > 6 ? fp.slice(0, 6).toUpperCase() : fp;
    return `Phiên thiết bị #${shortTag}`;
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-16">
      {/* Thông tin tài khoản */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-6 md:p-8 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center text-2xl font-black shadow-md">
              {(user?.fullName || user?.email || 'U').charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-slate-900">{user?.fullName || 'Người dùng EduTech'}</h1>
                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[11px] font-bold border border-indigo-200/80 capitalize">
                  {primaryRoleLabel(user?.roles)}
                </span>
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                {user?.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setSecurityInitialTab('password');
                setIsSecurityModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              Đổi mật khẩu
            </button>
            <button
              type="button"
              onClick={() => {
                setSecurityInitialTab('pin');
                setIsSecurityModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-600" />
              Mã PIN ví
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-xs">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
              <UserIcon className="w-3.5 h-3.5" /> Họ và tên hiển thị
            </span>
            <p className="font-bold text-slate-800">{user?.fullName || 'Chưa cập nhật'}</p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Trạng thái bảo mật
            </span>
            <p className="font-bold text-emerald-700">Giới hạn tối đa 2 thiết bị hoạt động song song</p>
          </div>
        </div>
      </section>

      {/* Thiết bị đang đăng nhập */}
      <section className="bg-white rounded-3xl border border-slate-200/80 p-6 md:p-8 shadow-2xs space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Laptop className="w-4 h-4 text-blue-600" />
            Thiết bị đang đăng nhập
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Khi đăng nhập thiết bị thứ 3, phiên đăng nhập cũ nhất sẽ tự động được đăng xuất để bảo vệ tài khoản.
          </p>
        </div>

        {devicesLoading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            Đang tải danh sách thiết bị...
          </div>
        ) : devicesError ? (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {devicesError}
          </div>
        ) : devices.length === 0 ? (
          <p className="text-xs text-slate-500">Chưa ghi nhận thiết bị nào đang hoạt động.</p>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
            {devices.map((device, index) => {
              const isCurrent = device.deviceFingerprint === currentFingerprint;
              return (
                <div key={`${device.deviceFingerprint}-${index}`} className="p-4 flex items-center justify-between gap-4 bg-white">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isCurrent ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Laptop className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          {formatFriendlyDeviceName(device.deviceFingerprint)}
                        </span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                            Đang dùng
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Đăng nhập lúc: {device.loginAt ? formatDateTime(device.loginAt) : 'Vừa xong'}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <UserSecuritySettingsModal
        isOpen={isSecurityModalOpen}
        initialTab={securityInitialTab}
        onClose={() => setIsSecurityModalOpen(false)}
      />
    </div>
  );
};
