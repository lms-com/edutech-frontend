import React, { useMemo, useState } from 'react';

interface CourseThumbnailProps {
  src?: string;
  alt: string;
  className?: string;
}

const FALLBACK_COVERS = [
  '/images/course-nodejs.jpg',
  '/images/course-springboot.jpg',
  '/images/course-react.jpg',
  '/images/course-cicd-devops.jpg',
  '/images/hero-banner.jpg',
];

function pickTopicCover(alt: string, src?: string): string {
  const text = `${alt} ${src ?? ''}`.toLowerCase();
  if (text.includes('node')) return '/images/course-nodejs.jpg';
  if (text.includes('spring') || text.includes('java') || text.includes('oop')) return '/images/course-springboot.jpg';
  if (text.includes('react') || text.includes('frontend') || text.includes('web') || text.includes('figma') || text.includes('ui/ux')) {
    return '/images/course-react.jpg';
  }
  if (text.includes('cicd') || text.includes('ci/cd') || text.includes('devops') || text.includes('docker') || text.includes('cloud')) {
    return '/images/course-cicd-devops.jpg';
  }
  // Chọn ổn định theo tên khóa học để mỗi khóa luôn có bìa đồng bộ
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_COVERS[hash % FALLBACK_COVERS.length];
}

function isKnownPlaceholderUrl(url?: string): boolean {
  if (!url) return true;
  const trimmed = url.trim().toLowerCase();
  if (!trimmed) return true;
  return trimmed.includes('example.com/') || trimmed.includes('via.placeholder.com');
}

/**
 * Ảnh bìa khóa học kèm ảnh nghệ thuật dự phòng theo đúng chủ đề.
 * Tự động thay thế các URL seed hỏng (như example.com) hoặc ảnh lỗi bằng bộ ảnh
 * 3D đồng bộ trong /images/ để không bao giờ hiện ảnh vỡ hay khung xám trống.
 */
export const CourseThumbnail: React.FC<CourseThumbnailProps> = ({ src, alt, className = '' }) => {
  const [failed, setFailed] = useState(false);

  const fallbackCover = useMemo(() => pickTopicCover(alt, src), [alt, src]);
  const resolvedSrc = !failed && !isKnownPlaceholderUrl(src) ? src! : fallbackCover;

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={className}
      onError={() => {
        if (!failed && resolvedSrc !== fallbackCover) {
          setFailed(true);
        }
      }}
    />
  );
};

export default CourseThumbnail;
