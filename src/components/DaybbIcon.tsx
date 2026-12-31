import type { SVGProps } from 'react';

export type DaybbIconName =
  | 'flame'
  | 'star'
  | 'target'
  | 'moon'
  | 'sun'
  | 'water'
  | 'flower'
  | 'book'
  | 'breathe'
  | 'tea'
  | 'sparkles'
  | 'phone'
  | 'no-phone'
  | 'heart'
  | 'leaf'
  | 'mood-happy'
  | 'mood-sleepy'
  | 'mood-cloud'
  | 'bunny'
  | 'lock'
  | 'food';

const EMOJI_TO_ICON: Record<string, DaybbIconName> = {
  '🔥': 'flame',
  '⭐': 'star',
  '★': 'star',
  '🎯': 'target',
  '🌙': 'moon',
  '☀️': 'sun',
  '☀': 'sun',
  '💧': 'water',
  '🌸': 'flower',
  '📖': 'book',
  '🧘': 'breathe',
  '🍵': 'tea',
  '✨': 'sparkles',
  '📱': 'phone',
  '📵': 'no-phone',
  '💛': 'heart',
  '🌿': 'leaf',
  '😊': 'mood-happy',
  '😴': 'mood-sleepy',
  '💭': 'mood-cloud',
  '🐰': 'bunny',
  '🔒': 'lock',
  '🥗': 'food',
};

interface DaybbIconProps extends SVGProps<SVGSVGElement> {
  name?: DaybbIconName;
  emoji?: string;
  size?: number;
}

export function DaybbIcon({
  name,
  emoji,
  size = 20,
  className = '',
  ...rest
}: DaybbIconProps) {
  const resolved: DaybbIconName =
    name ?? (emoji ? EMOJI_TO_ICON[emoji.trim()] : undefined) ?? 'sparkles';

  const common: SVGProps<SVGSVGElement> = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    xmlns: 'http://www.w3.org/2000/svg',
    'aria-hidden': true,
    className: `shrink-0 ${className}`,
    ...rest,
  };

  switch (resolved) {
    case 'flame':
      return (
        <svg {...common}>
          <path
            d="M12.4 2.5C12.4 2.5 18 7.1 18 13.1C18 17 15.3 20.5 12 20.5C8.5 20.5 6 17.5 6 13.8C6 11.2 7.2 9.1 8.6 7.8C8.6 7.8 8.7 10.1 10.2 10.8C10.2 10.8 9.9 6.6 12.4 2.5Z"
            fill="#FF9F43"
            stroke="#E5731B"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M12.2 11.6C12.2 11.6 14.8 13.7 14.8 16.3C14.8 18 13.6 19.3 12 19.3C10.4 19.3 9.2 18.1 9.2 16.5C9.2 14.5 11.1 12.8 12.2 11.6Z"
            fill="#FFE082"
          />
        </svg>
      );

    case 'star':
      return (
        <svg {...common}>
          <path
            d="M12 2.8L14.7 8.4L20.8 9.2L16.3 13.5L17.4 19.6L12 16.6L6.6 19.6L7.7 13.5L3.2 9.2L9.3 8.4L12 2.8Z"
            fill="#FDB338"
            stroke="#E28F14"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="10.2" cy="10.4" r="1.2" fill="#FFF3C4" />
        </svg>
      );

    case 'target':
      return (
        <svg {...common}>
          <circle cx="11" cy="13" r="8" fill="#FEE3EE" stroke="#D05C89" strokeWidth="1.7" />
          <circle cx="11" cy="13" r="4.6" fill="#FFFFFF" stroke="#E07CA3" strokeWidth="1.6" />
          <circle cx="11" cy="13" r="2" fill="#D05C89" />
          <path
            d="M12.2 11.8L19.2 4.8"
            stroke="#B43F6D"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <path
            d="M17.2 4.8H19.2V6.8M15.8 6.2H17.8V8.2"
            stroke="#B43F6D"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'moon':
      return (
        <svg {...common}>
          <path
            d="M16.8 14.9A6.6 6.6 0 0 1 9.1 7.2A6.9 6.9 0 0 1 9.7 4.4A7.6 7.6 0 1 0 19.6 14.3A6.9 6.9 0 0 1 16.8 14.9Z"
            fill="#C9B6F2"
            stroke="#7C5CC4"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M16.5 4.8V7.4M15.2 6.1H17.8" stroke="#F59E0B" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="19.8" cy="9.2" r="1" fill="#FDB338" />
        </svg>
      );

    case 'sun':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4.6" fill="#FCD34D" stroke="#E58E17" strokeWidth="1.5" />
          <path
            d="M12 3V5.2M12 18.8V21M3 12H5.2M18.8 12H21M5.6 5.6L7.2 7.2M16.8 16.8L18.4 18.4M18.4 5.6L16.8 7.2M7.2 16.8L5.6 18.4"
            stroke="#E59A24"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <circle cx="10.6" cy="10.8" r="1.1" fill="#FEF3C7" />
        </svg>
      );

    case 'water':
      return (
        <svg {...common}>
          <path
            d="M12 3.2C12 3.2 6.2 10 6.2 14.3C6.2 17.6 8.8 20.2 12 20.2C15.2 20.2 17.8 17.6 17.8 14.3C17.8 10 12 3.2 12 3.2Z"
            fill="#8ED6FA"
            stroke="#3B9AD4"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M9.6 14.4C9.6 15.8 10.4 17 11.7 17.4"
            stroke="#FFFFFF"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'flower':
      return (
        <svg {...common}>
          <circle cx="12" cy="7" r="3.4" fill="#FBCFE0" stroke="#D05C89" strokeWidth="1.3" />
          <circle cx="16.7" cy="10.4" r="3.4" fill="#FBCFE0" stroke="#D05C89" strokeWidth="1.3" />
          <circle cx="14.9" cy="16" r="3.4" fill="#FBCFE0" stroke="#D05C89" strokeWidth="1.3" />
          <circle cx="9.1" cy="16" r="3.4" fill="#FBCFE0" stroke="#D05C89" strokeWidth="1.3" />
          <circle cx="7.3" cy="10.4" r="3.4" fill="#FBCFE0" stroke="#D05C89" strokeWidth="1.3" />
          <circle cx="12" cy="12" r="2.7" fill="#FDE047" stroke="#E59A24" strokeWidth="1.2" />
        </svg>
      );

    case 'book':
      return (
        <svg {...common}>
          <path
            d="M3.5 6.4C3.5 5.4 4.3 4.6 5.3 4.6H9.8C11.1 4.6 12 5.5 12 6.8V19.2C12 18.2 11.1 17.4 9.8 17.4H5.3C4.3 17.4 3.5 16.6 3.5 15.6V6.4Z"
            fill="#FDE8F1"
            stroke="#C95282"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M20.5 6.4C20.5 5.4 19.7 4.6 18.7 4.6H14.2C12.9 4.6 12 5.5 12 6.8V19.2C12 18.2 12.9 17.4 14.2 17.4H18.7C19.7 17.4 20.5 16.6 20.5 15.6V6.4Z"
            fill="#FFFFFF"
            stroke="#C95282"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M6.4 8.5H9.2M6.4 11.5H9.2M14.8 8.5H17.6M14.8 11.5H17.6" stroke="#E599B8" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'breathe':
      return (
        <svg {...common}>
          <path
            d="M12 5C14.2 7.5 14.8 10.7 12 15.4C9.2 10.7 9.8 7.5 12 5Z"
            fill="#B7EED1"
            stroke="#2E9D66"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M12 15.4C14.9 15.4 18.5 13.7 19.3 10.3C16.2 9.9 13.5 11.8 12 15.4Z"
            fill="#D4F6E4"
            stroke="#2E9D66"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M12 15.4C9.1 15.4 5.5 13.7 4.7 10.3C7.8 9.9 10.5 11.8 12 15.4Z"
            fill="#D4F6E4"
            stroke="#2E9D66"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M6.8 18.5C8.5 17.6 10.3 17.2 12 17.2C13.7 17.2 15.5 17.6 17.2 18.5" stroke="#2E9D66" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'tea':
      return (
        <svg {...common}>
          <path
            d="M5 10.2H16.2V14.8C16.2 17.6 13.9 19.8 11.1 19.8H10.1C7.3 19.8 5 17.6 5 14.8V10.2Z"
            fill="#D8F3E5"
            stroke="#348F64"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M16.2 11.5H17.8C19.1 11.5 20.1 12.5 20.1 13.8C20.1 15.1 19.1 16.1 17.8 16.1H16.2" stroke="#348F64" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M8.5 4.8C8.5 6 7.5 6.4 7.5 7.6M12.2 4.8C12.2 6 11.2 6.4 11.2 7.6" stroke="#76B597" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M6.8 10.2C8.4 11.4 12.8 11.4 14.4 10.2" stroke="#62B58A" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );

    case 'sparkles':
      return (
        <svg {...common}>
          <path
            d="M11 3.5L12.5 8.5L17.5 10L12.5 11.5L11 16.5L9.5 11.5L4.5 10L9.5 8.5L11 3.5Z"
            fill="#FDE047"
            stroke="#E59A24"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M18 14L18.8 16.2L21 17L18.8 17.8L18 20L17.2 17.8L15 17L17.2 16.2L18 14Z"
            fill="#F9A8D4"
            stroke="#D05C89"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'phone':
      return (
        <svg {...common}>
          <rect
            x="6.5"
            y="2.8"
            width="11"
            height="18.4"
            rx="2.8"
            fill="#FDE8F1"
            stroke="#C95282"
            strokeWidth="1.6"
          />
          <path d="M10.2 5.4H13.8" stroke="#E088AD" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="8.8" y="7.5" width="6.4" height="9.2" rx="1.2" fill="#FFFFFF" />
          <circle cx="12" cy="18.8" r="0.9" fill="#C95282" />
        </svg>
      );

    case 'no-phone':
      return (
        <svg {...common}>
          <rect
            x="6.8"
            y="3"
            width="10.4"
            height="18"
            rx="2.6"
            fill="#FDE8F1"
            stroke="#C95282"
            strokeWidth="1.6"
          />
          <rect x="9" y="6.8" width="6" height="9.8" rx="1" fill="#FFFFFF" />
          <circle cx="12" cy="18.7" r="0.85" fill="#C95282" />
          <path d="M4.5 19.5L19.5 4.5" stroke="#B43F6D" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );

    case 'heart':
      return (
        <svg {...common}>
          <path
            d="M12 19.8C12 19.8 4.2 15.1 4.2 9.4C4.2 6.8 6.2 4.8 8.7 4.8C10.2 4.8 11.4 5.6 12 6.8C12.6 5.6 13.8 4.8 15.3 4.8C17.8 4.8 19.8 6.8 19.8 9.4C19.8 15.1 12 19.8 12 19.8Z"
            fill="#FDE08A"
            stroke="#E59A24"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M7.6 8.8C7.6 7.9 8.3 7.2 9.2 7.2" stroke="#FFFBEB" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'leaf':
      return (
        <svg {...common}>
          <path
            d="M5.2 18.8C5.2 10.6 10.4 4.8 19 4.5C19.2 12.8 13.8 18.8 5.2 18.8Z"
            fill="#BDEFD4"
            stroke="#2E9D66"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M4.8 19.2C8.8 15.2 12.4 11.6 15.6 8.4" stroke="#2E9D66" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'mood-happy':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" fill="#FEE8F1" stroke="#D05C89" strokeWidth="1.5" />
          <circle cx="9" cy="10.2" r="1.15" fill="#4B283A" />
          <circle cx="15" cy="10.2" r="1.15" fill="#4B283A" />
          <ellipse cx="7" cy="12.6" rx="1.4" ry="0.9" fill="#F9A8D4" />
          <ellipse cx="17" cy="12.6" rx="1.4" ry="0.9" fill="#F9A8D4" />
          <path d="M8.8 13.6C9.6 15.1 10.7 15.7 12 15.7C13.3 15.7 14.4 15.1 15.2 13.6" stroke="#C95282" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );

    case 'mood-sleepy':
      return (
        <svg {...common}>
          <circle cx="12" cy="12.5" r="8.6" fill="#EDE7FA" stroke="#7C5CC4" strokeWidth="1.5" />
          <path d="M7.6 11.8C8.3 12.7 9.7 12.7 10.4 11.8" stroke="#4D3775" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M13.6 11.8C14.3 12.7 15.7 12.7 16.4 11.8" stroke="#4D3775" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M10.8 15.5C11.4 16 12.6 16 13.2 15.5" stroke="#7C5CC4" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M17.2 4.2H20L17.2 7H20" stroke="#7C5CC4" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'mood-cloud':
      return (
        <svg {...common}>
          <path
            d="M7.2 17.5H17.4C19.4 17.5 21 15.9 21 14C21 12.3 19.7 10.9 18 10.6C17.5 7.9 15.2 6 12.4 6C9.8 6 7.7 7.7 7 10.1C4.9 10.3 3.2 12 3.2 14.1C3.2 16 4.9 17.5 7.2 17.5Z"
            fill="#F4EAF2"
            stroke="#9B7A96"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="9.6" cy="12.8" r="0.95" fill="#9B7A96" />
          <circle cx="12.6" cy="12.8" r="0.95" fill="#9B7A96" />
          <circle cx="15.6" cy="12.8" r="0.95" fill="#9B7A96" />
        </svg>
      );

    case 'bunny':
      return (
        <svg {...common}>
          <ellipse cx="9" cy="6.8" rx="2.1" ry="4.4" transform="rotate(-8 9 6.8)" fill="#FFF5F9" stroke="#D05C89" strokeWidth="1.4" />
          <ellipse cx="15" cy="6.8" rx="2.1" ry="4.4" transform="rotate(8 15 6.8)" fill="#FFF5F9" stroke="#D05C89" strokeWidth="1.4" />
          <ellipse cx="9" cy="7" rx="1" ry="2.4" transform="rotate(-8 9 7)" fill="#F9B8D2" />
          <ellipse cx="15" cy="7" rx="1" ry="2.4" transform="rotate(8 15 7)" fill="#F9B8D2" />
          <ellipse cx="12" cy="14.5" rx="6.4" ry="5.5" fill="#FFF5F9" stroke="#D05C89" strokeWidth="1.4" />
          <circle cx="9.6" cy="13.8" r="0.95" fill="#3D2231" />
          <circle cx="14.4" cy="13.8" r="0.95" fill="#3D2231" />
          <ellipse cx="7.9" cy="15.4" rx="1.1" ry="0.65" fill="#F9B8D2" />
          <ellipse cx="16.1" cy="15.4" rx="1.1" ry="0.65" fill="#F9B8D2" />
          <path d="M11 15.8C11.4 16.4 12.6 16.4 13 15.8" stroke="#D05C89" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );

    case 'lock':
      return (
        <svg {...common}>
          <path
            d="M8.2 10.5V7.9C8.2 5.8 9.9 4.2 12 4.2C14.1 4.2 15.8 5.8 15.8 7.9V10.5"
            stroke="#9B8D9B"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <rect
            x="5.8"
            y="10.2"
            width="12.4"
            height="10"
            rx="2.6"
            fill="#EDE6EC"
            stroke="#9B8D9B"
            strokeWidth="1.5"
          />
          <circle cx="12" cy="14.6" r="1.3" fill="#7D6F7D" />
          <path d="M12 15.8V17.4" stroke="#7D6F7D" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );

    case 'food':
      return (
        <svg {...common}>
          <path
            d="M4.2 12.2H19.8C19.5 16.4 16.3 19.5 12 19.5C7.7 19.5 4.5 16.4 4.2 12.2Z"
            fill="#FFE6F0"
            stroke="#D05C89"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="8.8" cy="10.2" r="2.7" fill="#7CD49E" stroke="#3FA66C" strokeWidth="1.2" />
          <circle cx="13.8" cy="9.5" r="2.9" fill="#63C789" stroke="#3FA66C" strokeWidth="1.2" />
          <circle cx="11.2" cy="11.1" r="2.1" fill="#FF8C8C" stroke="#E05A5A" strokeWidth="1.1" />
          <circle cx="16.2" cy="11.3" r="1.6" fill="#FFD166" stroke="#E09F1F" strokeWidth="1.1" />
        </svg>
      );
  }
}
