import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };

function Svg({ size = 20, children, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  );
}

export const IconPlane = (p: P) => (
  <Svg {...p}><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.2.4c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" /></Svg>
);
export const IconTakeoff = (p: P) => (
  <Svg {...p}><path d="M2 22h20" /><path d="M6.4 14.2 3 9l2-1 5 2.5 5.2-3.2c1-.6 2.4-.4 3 .5.6.9.3 2.1-.7 2.7L10 16z" /></Svg>
);
export const IconLanding = (p: P) => (
  <Svg {...p}><path d="M2 22h20" /><path d="m3 11 1.5-1.5 4 .8 5.5-4 .7-3.6 2 .4.9 4.9 2.4.6c1.1.3 1.8 1.4 1.5 2.4-.3 1-1.4 1.6-2.4 1.3L5 13z" /></Svg>
);
export const IconArrowRight = (p: P) => (<Svg {...p}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></Svg>);
export const IconChevronDown = (p: P) => (<Svg {...p}><path d="m6 9 6 6 6-6" /></Svg>);
export const IconChevronUp = (p: P) => (<Svg {...p}><path d="m18 15-6-6-6 6" /></Svg>);
export const IconChevronRight = (p: P) => (<Svg {...p}><path d="m9 18 6-6-6-6" /></Svg>);
export const IconChevronLeft = (p: P) => (<Svg {...p}><path d="m15 18-6-6 6-6" /></Svg>);
export const IconX = (p: P) => (<Svg {...p}><path d="M18 6 6 18" /><path d="m6 6 12 12" /></Svg>);
export const IconCheck = (p: P) => (<Svg {...p}><path d="M20 6 9 17l-5-5" /></Svg>);
export const IconCheckCircle = (p: P) => (<Svg {...p}><circle cx="12" cy="12" r="10" /><path d="m8 12 3 3 5-6" /></Svg>);
export const IconUser = (p: P) => (<Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></Svg>);
export const IconBell = (p: P) => (<Svg {...p}><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></Svg>);
export const IconMenu = (p: P) => (<Svg {...p}><path d="M4 6h16" /><path d="M4 12h16" /><path d="M4 18h16" /></Svg>);
export const IconSearch = (p: P) => (<Svg {...p}><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></Svg>);
export const IconCalendar = (p: P) => (<Svg {...p}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></Svg>);
export const IconPin = (p: P) => (<Svg {...p}><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z" /><circle cx="12" cy="10" r="3" /></Svg>);
export const IconGrid = (p: P) => (<Svg {...p}><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></Svg>);
export const IconPlus = (p: P) => (<Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>);
export const IconCopy = (p: P) => (<Svg {...p}><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></Svg>);
export const IconCard = (p: P) => (<Svg {...p}><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20" /></Svg>);
export const IconCrown = (p: P) => (<Svg {...p}><path d="m2 8 5 4 5-8 5 8 5-4-2 11H4z" /></Svg>);
export const IconBag = (p: P) => (<Svg {...p}><rect x="5" y="7" width="14" height="14" rx="2" /><path d="M9 7V4h6v3M9 12v5M15 12v5" /></Svg>);
export const IconShield = (p: P) => (<Svg {...p}><path d="M12 3 4 6v6c0 5 3.4 8 8 9 4.6-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></Svg>);
export const IconLeaf = (p: P) => (<Svg {...p}><path d="M11 20A7 7 0 0 1 4 13c0-6 6-9 15-10-1 9-4 15-10 15" /><path d="M4 21c2-6 5-9 9-11" /></Svg>);
export const IconTicket = (p: P) => (<Svg {...p}><path d="M3 9a2 2 0 0 0 0 6v3h18v-3a2 2 0 0 1 0-6V6H3z" /><path d="M13 6v12" strokeDasharray="2 3" /></Svg>);
export const IconCoin = (p: P) => (<Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M9 9.5c.5-1 1.6-1.5 3-1.5 1.7 0 3 .8 3 2s-1.3 1.7-3 2-3 .8-3 2 1.3 2 3 2c1.4 0 2.5-.5 3-1.5M12 6v2M12 16v2" /></Svg>);
export const IconClock = (p: P) => (<Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>);
export const IconSeat = (p: P) => (<Svg {...p}><path d="M5 11V6a3 3 0 0 1 3-3h1a3 3 0 0 1 3 3v5" /><path d="M4 11h13a3 3 0 0 1 3 3v3H4z" /><path d="M7 21v-4M17 21v-4" /></Svg>);
export const IconMail = (p: P) => (<Svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></Svg>);
export const IconCookie = (p: P) => (<Svg {...p}><path d="M12 3a9 9 0 1 0 9 9 4 4 0 0 1-4-4 4 4 0 0 1-5-5z" /><path d="M9 11h.01M14 15h.01M8 16h.01" /></Svg>);
export const IconGift = (p: P) => (<Svg {...p}><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13M5 12v8h14v-8M8 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4-5a2.5 2.5 0 0 1 0 5" /></Svg>);
export const IconStar = (p: P) => (<Svg {...p}><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></Svg>);
export const IconLogout = (p: P) => (<Svg {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5M21 12H9" /></Svg>);
export const IconSwap = (p: P) => (<Svg {...p}><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" /></Svg>);
export const IconLoader = (p: P) => (<Svg {...p} className={`spin ${p.className ?? ""}`}><path d="M21 12a9 9 0 1 1-6.2-8.6" /></Svg>);
export const IconInfo = (p: P) => (<Svg {...p}><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></Svg>);
