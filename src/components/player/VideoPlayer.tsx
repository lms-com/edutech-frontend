import React, { useState, useRef, useEffect, useCallback } from 'react';

import { Play, Pause, Volume2, VolumeX, Maximize2, ShieldCheck, CheckCircle2, Sparkles, Video, AlertCircle, Loader2, MonitorX, RefreshCw } from 'lucide-react';

import type Hls from 'hls.js';

import courseApi from '../../api/courseApi';

import { videoStreamApi } from '../../api/videoStreamApi';

import { getDeviceFingerprint } from '../../utils/fingerprint';



interface VideoPlayerProps {

  lessonId: string;

  lessonTitle: string;

  mediaId: string;

  isEncrypted: boolean;

  onLessonComplete: (lessonId: string) => void;

  onEnded?: () => void;

  isCompleted?: boolean;

}



export const VideoPlayer: React.FC<VideoPlayerProps> = ({

  lessonId,

  mediaId,

  isEncrypted,

  onLessonComplete,

  onEnded,

  isCompleted = false

}) => {

  const videoRef = useRef<HTMLVideoElement>(null);

  const hlsRef = useRef<Hls | null>(null);



  const [isPlaying, setIsPlaying] = useState(false);

  const [currentTime, setCurrentTime] = useState(0);

  const [duration, setDuration] = useState(120); // fallback 120s

  const [volume, setVolume] = useState(0.85);

  const [isMuted, setIsMuted] = useState(false);

  const [playbackRate, setPlaybackRate] = useState(1);

  const [qualityLevels, setQualityLevels] = useState<{ index: number; label: string }[]>([]);

  const [selectedQuality, setSelectedQuality] = useState<number>(-1);

  const [progressPercent, setProgressPercent] = useState(0);

  const [completedTriggered, setCompletedTriggered] = useState(isCompleted);

  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const [resolvedVideoUrl, setResolvedVideoUrl] = useState<string | null>(null);



  // Cơ chế giới hạn thiết bị xem đồng thời (Concurrent Video Session Limiter)

  const [streamConflict, setStreamConflict] = useState<{

    isConflict: boolean;

    message: string;

    activeDevice?: string;

  } | null>(null);

  const [isClaiming, setIsClaiming] = useState(false);

  const sessionIdRef = useRef<string>(

    sessionStorage.getItem('edutech_stream_session_id') ||

    'sess_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36)

  );

  const heartbeatTimerRef = useRef<NodeJS.Timeout | null>(null);



  useEffect(() => {

    sessionStorage.setItem('edutech_stream_session_id', sessionIdRef.current);

  }, []);



  const sendHeartbeat = useCallback(async () => {

    try {

      const fp = await getDeviceFingerprint().catch(() => 'unknown-device');

      const platform = navigator.userAgent.includes('Windows')

        ? 'Windows PC'

        : navigator.userAgent.includes('Mac')

        ? 'macOS'

        : navigator.userAgent.includes('Android')

        ? 'Android Phone'

        : navigator.userAgent.includes('iPhone')

        ? 'iPhone'

        : 'Trình duyệt Web';



      const res = await videoStreamApi.heartbeat(lessonId, {

        sessionId: sessionIdRef.current,

        deviceFingerprint: fp,

        clientPlatform: platform,

      });



      if (res && (!res.active || res.conflict)) {

        // Có xung đột thiết bị -> Pause video ngay

        if (videoRef.current && !videoRef.current.paused) {

          videoRef.current.pause();

        }

        setIsPlaying(false);

        setStreamConflict({

          isConflict: true,

          message: res.message || 'Tài khoản đang phát trên thiết bị khác.',

          activeDevice: res.activeDevice,

        });

      }

    } catch (err) {

      console.warn('Lỗi kiểm tra phiên phát video:', err);

    }

  }, [lessonId]);



  // Khi đang phát video, gửi heartbeat mỗi 15 giây

  useEffect(() => {

    if (isPlaying && !streamConflict?.isConflict) {

      // Gửi ngay 1 nhịp tim đầu tiên

      void sendHeartbeat();

      heartbeatTimerRef.current = setInterval(() => {

        void sendHeartbeat();

      }, 15000);

    } else {

      if (heartbeatTimerRef.current) {

        clearInterval(heartbeatTimerRef.current);

        heartbeatTimerRef.current = null;

      }

    }



    return () => {

      if (heartbeatTimerRef.current) {

        clearInterval(heartbeatTimerRef.current);

        heartbeatTimerRef.current = null;

      }

    };

  }, [isPlaying, streamConflict, sendHeartbeat]);



  // Giải phóng phiên khi đổi bài học hoặc rời phòng

  useEffect(() => {

    const currentLesson = lessonId;

    const currentSession = sessionIdRef.current;

    return () => {

      void videoStreamApi.releaseSession(currentLesson, currentSession);

    };

  }, [lessonId]);



  // Chiếm lại quyền phát video trên thiết bị này

  const handleClaimSession = async () => {

    setIsClaiming(true);

    try {

      const fp = await getDeviceFingerprint().catch(() => 'unknown-device');

      const platform = navigator.userAgent.includes('Windows')

        ? 'Windows PC'

        : navigator.userAgent.includes('Mac')

        ? 'macOS'

        : 'Trình duyệt Web';



      const res = await videoStreamApi.claimSession(lessonId, {

        sessionId: sessionIdRef.current,

        deviceFingerprint: fp,

        clientPlatform: platform,

      });



      if (res && res.active) {

        setStreamConflict(null);

        if (videoRef.current) {

          await videoRef.current.play();

          setIsPlaying(true);

        }

      }

    } catch (e: any) {

      console.error('Không thể chiếm lại quyền phát:', e);

    } finally {

      setIsClaiming(false);

    }

  };



  // Never use a video URL embedded in course metadata. Ask the server for a

  // short-lived play URL; course-service checks enrollment/ownership first.

  useEffect(() => {

    let cancelled = false;

    setPlaybackError(null);

    setResolvedVideoUrl(null);

    setStreamConflict(null);

    void courseApi.getLessonPlayUrl(lessonId)

      .then(url => { if (!cancelled) setResolvedVideoUrl(url); })

      .catch((err: any) => {

        if (cancelled) return;

        setPlaybackError(err?.status === 403

          ? 'Bạn cần có quyền học đang hoạt động để xem bài giảng này.'

          : err?.message || 'Không lấy được quyền phát video. Vui lòng thử lại.');

      });

    return () => { cancelled = true; };

  }, [lessonId]);



  // Ngưỡng hoàn thành bài học theo đặc tả THẺ 6: tự động hoàn thành khi xem đạt từ 80%

  const COMPLETION_THRESHOLD = 80;



  // 1. Khởi tạo phát luồng HLS (.m3u8) với Hls.js hoặc fallback native/mp4

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !resolvedVideoUrl) return;

    let cancelled = false;

    // Hủy phiên HLS cũ nếu đang chạy
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isHlsUrl = resolvedVideoUrl.includes('.m3u8') || resolvedVideoUrl.includes('/stream/') || resolvedVideoUrl.includes('/view');

    const initPlayer = async () => {
      if (isHlsUrl) {
        const { default: HlsLib } = await import('hls.js');
        if (cancelled) return;

        if (HlsLib.isSupported()) {
          const hls = new HlsLib({
            enableWorker: true,
            lowLatencyMode: false,
            startLevel: -1,
            capLevelToPlayerSize: true,
            maxBufferLength: 20,
            maxMaxBufferLength: 40,
            backBufferLength: 30,
            abrEwmaDefaultEstimate: 1500000,
            xhrSetup: (xhr, url) => {
              if (url.includes('/media-service/')) {
                const token = localStorage.getItem('access_token');
                if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
                const fp = sessionStorage.getItem('device_fingerprint');
                if (fp) xhr.setRequestHeader('X-Device-Fingerprint', fp);
              }
            },
          });
          hls.loadSource(resolvedVideoUrl);
          hls.attachMedia(video);

          hls.on(HlsLib.Events.MANIFEST_PARSED, () => {
            const levels = (hls.levels ?? []).map((lvl, idx) => ({
              index: idx,
              label: lvl.height ? `${lvl.height}p` : `${Math.round((lvl.bitrate || 0) / 1000)}k`,
            }));
            setQualityLevels(levels);
            setSelectedQuality(-1);

            // Khôi phục mốc thời gian xem dở từ localStorage
            const savedTime = localStorage.getItem(`edutech_video_pos_${lessonId}`);
            if (savedTime) {
              const time = parseFloat(savedTime);
              video.currentTime = time;
              setCurrentTime(time);
            }
          });

          hls.on(HlsLib.Events.ERROR, (_event, data) => {
            if (data.fatal) {
              // Báo lỗi thật cho người học.
              console.error('Luồng HLS gặp lỗi không phục hồi được:', data);
              setPlaybackError('Không phát được video bài giảng. Vui lòng thử lại sau.');
            }
          });

          hlsRef.current = hls;
          return;
        }

        if (video.canPlayType('application/vnd.apple.mpegurl')) {
          // Hỗ trợ Native HLS trên Safari iOS/macOS
          video.src = resolvedVideoUrl;
          return;
        }
      }

      // Định dạng thông thường hoặc fallback MP4
      video.src = resolvedVideoUrl;
    };

    void initPlayer();

    return () => {
      cancelled = true;
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [resolvedVideoUrl, lessonId]);



  // 2. Khôi phục vị trí lưu dở khi đổi bài học

  useEffect(() => {

    setCompletedTriggered(isCompleted);

    const savedTime = localStorage.getItem(`edutech_video_pos_${lessonId}`);

    if (savedTime && videoRef.current) {

      const time = parseFloat(savedTime);

      videoRef.current.currentTime = time;

      setCurrentTime(time);

    }

  }, [lessonId, isCompleted]);



  // 3. Xử lý Time Update & ghi nhận tiến độ

  const handleTimeUpdate = () => {

    if (!videoRef.current) return;

    const current = videoRef.current.currentTime;

    const dur = videoRef.current.duration || duration;

    setCurrentTime(current);

    setDuration(dur);

    const pct = dur > 0 ? (current / dur) * 100 : 0;

    setProgressPercent(pct);



    // Lưu checkpoint vào localStorage

    localStorage.setItem(`edutech_video_pos_${lessonId}`, current.toString());



    // Tự động đánh dấu hoàn thành khi xem đạt từ 80% (Theo chuẩn THẺ 6)

    if (pct >= COMPLETION_THRESHOLD && !completedTriggered) {

      setCompletedTriggered(true);

      onLessonComplete(lessonId);

    }

  };



  const togglePlay = () => {

    if (!videoRef.current) return;

    if (isPlaying) {

      videoRef.current.pause();

      setIsPlaying(false);

    } else {

      videoRef.current.play();

      setIsPlaying(true);

    }

  };



  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {

    const val = parseFloat(e.target.value);

    if (videoRef.current) {

      videoRef.current.currentTime = val;

      setCurrentTime(val);

    }

  };



  const handleSpeedChange = () => {

    const speeds = [1, 1.25, 1.5, 1.75, 2];

    const nextIndex = (speeds.indexOf(playbackRate) + 1) % speeds.length;

    const nextSpeed = speeds[nextIndex];

    setPlaybackRate(nextSpeed);

    if (videoRef.current) {

      videoRef.current.playbackRate = nextSpeed;

    }

  };



  const toggleMute = () => {

    if (!videoRef.current) return;

    videoRef.current.muted = !isMuted;

    setIsMuted(!isMuted);

  };



  // Shortcut thử nghiệm nhanh: Tua thẳng đến 80% để kích hoạt tự động hoàn thành bài học

  const handleFastTrack80 = () => {

    if (videoRef.current) {

      const targetTime = (videoRef.current.duration || 120) * 0.81;

      videoRef.current.currentTime = targetTime;

      setCurrentTime(targetTime);

      setProgressPercent(81);

      setCompletedTriggered(true);

      onLessonComplete(lessonId);

    }

  };



  const formatTime = (secs: number) => {

    const mins = Math.floor(secs / 60);

    const remainingSecs = Math.floor(secs % 60);

    return `${mins}:${remainingSecs < 10 ? '0' : ''}${remainingSecs}`;

  };



  // Bài học chưa có video: báo thật thay vì phát một video mẫu không liên quan

  // (trước đây component mặc định phát video demo của Google khi thiếu videoUrl).

  if (!resolvedVideoUrl) {

    return (

      <div className="relative rounded-2xl overflow-hidden bg-[#0f172a] shadow-2xl border border-slate-800 flex flex-col items-center justify-center aspect-video gap-3">

        {playbackError ? <AlertCircle className="w-8 h-8 text-amber-400" /> : <Loader2 className="w-8 h-8 animate-spin text-slate-400" />}

        <p className="text-sm font-semibold text-slate-300">{playbackError || 'Đang xác minh quyền xem bài giảng...'}</p>

        {!playbackError && <Video className="w-5 h-5 text-slate-600" />}

      </div>

    );

  }



  return (

    <div className="relative rounded-2xl overflow-hidden bg-black shadow-2xl border border-slate-800 group">

      {/* Overlay cảnh báo phát hiện nhiều thiết bị cùng xem (Concurrent Limiter) */}

      {streamConflict?.isConflict && (

        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-slate-950/92 px-6 text-center backdrop-blur-sm animate-in fade-in duration-200">

          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 mb-1">

            <MonitorX className="w-8 h-8" />

          </div>

          <h4 className="text-base font-bold text-white tracking-wide">

            Tài khoản đang phát trên thiết bị khác

          </h4>

          <p className="text-xs text-slate-300 max-w-md leading-relaxed">

            {streamConflict.message}

          </p>

          {streamConflict.activeDevice && (

            <div className="text-[11px] font-mono text-amber-400/90 bg-amber-950/40 px-3 py-1 rounded-md border border-amber-800/40">

              Phiên đang hoạt động: {streamConflict.activeDevice}

            </div>

          )}

          <div className="flex items-center gap-3 mt-2">

            <button

              onClick={handleClaimSession}

              disabled={isClaiming}

              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold shadow-lg transition-all cursor-pointer disabled:opacity-60"

            >

              {isClaiming ? (

                <>

                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />

                  Đang chuyển quyền...

                </>

              ) : (

                'Tiếp tục xem trên thiết bị này'

              )}

            </button>

          </div>

          <p className="text-[10px] text-slate-500 mt-1">

            Chính sách bảo mật giới hạn 1 phiên phát video hoạt động cùng một thời điểm.

          </p>

        </div>

      )}



      {playbackError && (

        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-slate-950/85 px-6 text-center">

          <AlertCircle className="w-8 h-8 text-rose-400" />

          <p className="text-sm font-semibold text-slate-200">{playbackError}</p>

          <button

            onClick={() => {

              setPlaybackError(null);

              videoRef.current?.load();

            }}

            className="mt-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 border border-slate-700 cursor-pointer"

          >

            Thử lại

          </button>

        </div>

      )}



      {/* AES-128 Encryption & Security Overlay Header */}

      <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between pointer-events-none transition-opacity duration-300">

        {isEncrypted ? (

          <div className="flex items-center gap-2 bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-700/60 pointer-events-auto shadow-md">

            <ShieldCheck className="w-4 h-4 text-emerald-400" />

            <span className="text-xs font-semibold text-slate-200">

              HLS AES-128 Stream: <span className="text-emerald-400 font-mono text-[11px]">{mediaId}.m3u8</span>

            </span>

            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono uppercase">

              Bảo Mật

            </span>

          </div>

        ) : (

          <div /> /* Không phải luồng mã hoá thì không hiển thị nhãn AES-128 giả */

        )}



        {/* Quick Testing Shortcut */}

        <button

          onClick={handleFastTrack80}

          className="pointer-events-auto bg-[#2563eb]/90 hover:bg-[#2563eb] text-white text-xs font-semibold px-3 py-1.5 rounded-lg shadow-lg flex items-center gap-1.5 transition-all hover:scale-105"

          title="Tua đến 80% để tự động kích hoạt tiến độ hoàn thành bài học"

        >

          <Sparkles className="w-3.5 h-3.5" />

          Tua 80% (Kích hoạt hoàn thành)

        </button>

      </div>



      {/* HTML5 Video Element */}

      <video

        ref={videoRef}

        className="w-full aspect-video object-contain bg-black cursor-pointer"

        onClick={togglePlay}

        onTimeUpdate={handleTimeUpdate}

        onEnded={() => {

          setIsPlaying(false);

          onLessonComplete(lessonId);

          onEnded?.();

        }}

        playsInline

      />



      {/* Center Play/Pause Overlay Icon when paused */}

      {!isPlaying && (

        <div 

          onClick={togglePlay}

          className="absolute inset-0 flex items-center justify-center bg-black/40 cursor-pointer z-10"

        >

          <div className="w-16 h-16 rounded-full bg-[#2563eb] text-white flex items-center justify-center shadow-xl hover:scale-110 transition-transform">

            <Play className="w-8 h-8 ml-1" />

          </div>

        </div>

      )}



      {/* Modern Video Controls Bar */}

      <div className="bg-gradient-to-t from-black via-slate-900/90 to-transparent pt-6 pb-3 px-4 flex flex-col gap-2">

        {/* Scrub Bar */}

        <div className="flex items-center gap-3">

          <input

            type="range"

            min="0"

            max={duration || 100}

            step="0.1"

            value={currentTime}

            onChange={handleSeek}

            className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-[#2563eb]"

          />

        </div>



        <div className="flex items-center justify-between text-white text-xs">

          {/* Left Controls: Play, Timestamps, Mute */}

          <div className="flex items-center gap-3">

            <button

              onClick={togglePlay}

              className="p-1.5 hover:text-[#2563eb] transition-colors"

            >

              {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}

            </button>



            <button

              onClick={toggleMute}

              className="p-1.5 hover:text-[#2563eb] transition-colors"

            >

              {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}

            </button>



            <span className="font-mono text-slate-300 text-[11px]">

              {formatTime(currentTime)} / {formatTime(duration)}

            </span>



            {progressPercent >= COMPLETION_THRESHOLD && (

              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-700/50">

                <CheckCircle2 className="w-3.5 h-3.5" /> Đạt yêu cầu hoàn thành bài học (&ge; 80%)

              </span>

            )}

          </div>



          {/* Right Controls: Speed, Security Key Info, Fullscreen */}

          <div className="flex items-center gap-3">

            {qualityLevels.length > 1 && (
              <select
                value={selectedQuality}
                onChange={(e) => {
                  const nextLevel = Number(e.target.value);
                  setSelectedQuality(nextLevel);
                  if (hlsRef.current) {
                    hlsRef.current.currentLevel = nextLevel;
                  }
                }}
                aria-label="Chọn chất lượng video"
                title="Chọn chất lượng video (ABR)"
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 font-mono text-[11px] font-bold text-slate-200 border border-slate-700 focus:outline-none cursor-pointer"
              >
                <option value={-1}>Tự động</option>
                {qualityLevels.map((lvl) => (
                  <option key={lvl.index} value={lvl.index}>
                    {lvl.label}
                  </option>
                ))}
              </select>
            )}

            <button

              onClick={handleSpeedChange}

              className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 font-mono text-[11px] font-bold text-slate-200 transition-colors"

              title="Thay đổi tốc độ phát video"

            >

              {playbackRate}x

            </button>



            <div className="hidden md:flex items-center gap-1.5 text-[11px] text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded border border-emerald-800/40">

              <ShieldCheck className="w-3.5 h-3.5" />

              <span>HLS.js Protected</span>

            </div>



            <button

              onClick={() => {

                if (videoRef.current) {

                  if (document.fullscreenElement) {

                    document.exitFullscreen();

                  } else {

                    videoRef.current.requestFullscreen();

                  }

                }

              }}

              className="p-1.5 hover:text-[#2563eb] transition-colors"

              title="Toàn màn hình"

            >

              <Maximize2 className="w-4 h-4" />

            </button>

          </div>

        </div>

      </div>

    </div>

  );

};

