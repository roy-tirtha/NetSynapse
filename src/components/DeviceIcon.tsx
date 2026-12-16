import { DeviceType } from '../engine/types';

interface DeviceIconProps {
  type: DeviceType;
  size?: number;
}

export function DeviceIcon({ type, size = 34 }: DeviceIconProps) {
  switch (type) {
    case 'router':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <ellipse cx="18" cy="23" rx="14" ry="6.5" fill="var(--node-fill)" stroke="var(--node-stroke)" strokeWidth="1.6" />
          <path d="M4 15v8c0 3.6 6.3 6.5 14 6.5s14-2.9 14-6.5v-8" fill="var(--node-fill)" stroke="var(--node-stroke)" strokeWidth="1.6" />
          <ellipse cx="18" cy="15" rx="14" ry="6.5" fill="var(--node-fill)" stroke="var(--node-stroke)" strokeWidth="1.6" />
          <path d="M12 13l4 4m0-4l-4 4M20 13l4 4m0-4l-4 4" stroke="var(--node-stroke)" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'switch':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <rect x="4" y="10" width="28" height="16" rx="2" fill="var(--node-fill)" stroke="var(--node-stroke)" strokeWidth="1.6" />
          <path d="M9 15h10m-2-2l2 2-2 2M27 21H17m2-2l-2 2 2 2" stroke="var(--node-stroke)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'server':
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <rect x="7" y="5" width="22" height="26" rx="2" fill="var(--node-fill)" stroke="var(--node-stroke)" strokeWidth="1.6" />
          <line x1="7" y1="13" x2="29" y2="13" stroke="var(--node-stroke)" strokeWidth="1.3" />
          <line x1="7" y1="21" x2="29" y2="21" stroke="var(--node-stroke)" strokeWidth="1.3" />
          <circle cx="12" cy="9" r="1.4" fill="var(--green)" />
          <circle cx="12" cy="17" r="1.4" fill="var(--blue)" />
          <circle cx="12" cy="25.5" r="1.4" fill="var(--amber)" />
        </svg>
      );
    case 'pc':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <rect x="6" y="7" width="24" height="16" rx="2" fill="var(--node-fill)" stroke="var(--node-stroke)" strokeWidth="1.6" />
          <line x1="18" y1="23" x2="18" y2="28" stroke="var(--node-stroke)" strokeWidth="1.6" />
          <line x1="11" y1="28" x2="25" y2="28" stroke="var(--node-stroke)" strokeWidth="1.6" strokeLinecap="round" />
          <line x1="10" y1="12" x2="20" y2="12" stroke="var(--node-stroke)" strokeWidth="1.2" opacity="0.7" />
          <line x1="10" y1="16" x2="16" y2="16" stroke="var(--node-stroke)" strokeWidth="1.2" opacity="0.7" />
        </svg>
      );
  }
}
