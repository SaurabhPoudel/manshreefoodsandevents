import type { SVGProps } from "react";

/** Line drawing of a Newari pagoda temple, after the Manshree logo. */
export function Pagoda(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 200 220" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden {...props}>
      <path d="M100 6v16" />
      <circle cx="100" cy="8" r="3" />
      <path d="M92 22h16l-2 8H94z" />
      <path d="M60 46c14-4 26-12 40-16 14 4 26 12 40 16l-8 6H68z" />
      <path d="M70 52v12M130 52v12M84 52v12M116 52v12M100 52v12" />
      <path d="M42 82c20-5 38-14 58-20 20 6 38 15 58 20l-10 7H52z" />
      <path d="M56 89v16M144 89v16M76 89v16M124 89v16M100 89v16" />
      <path d="M24 124c26-6 50-17 76-24 26 7 50 18 76 24l-12 8H36z" />
      <path d="M40 132v44M160 132v44" />
      <rect x="58" y="138" width="84" height="38" />
      <path d="M72 176v-26a6 6 0 0 1 12 0v26M116 176v-26a6 6 0 0 1 12 0v26" />
      <path d="M92 176v-30h16v30" />
      <path d="M30 176h140M20 186h160M12 196h176" />
      <path d="M8 206h184" />
    </svg>
  );
}

/** Carved Newari window (Ankhijhyal) used as a decorative divider. */
export function Ankhijhyal(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden {...props}>
      <rect x="6" y="6" width="108" height="108" rx="2" />
      <rect x="18" y="18" width="84" height="84" />
      <path d="M18 18l84 84M102 18l-84 84M60 18v84M18 60h84" />
      <circle cx="60" cy="60" r="16" />
      <circle cx="60" cy="60" r="6" />
      <path d="M6 30h12M6 90h12M102 30h12M102 90h12M30 6v12M90 6v12M30 102v12M90 102v12" />
    </svg>
  );
}

export function Divider({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-center gap-4 text-brass-500 ${className}`} aria-hidden>
      <span className="h-px w-16 bg-gradient-to-r from-transparent to-brass-400" />
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
        <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.3L12 16.7l-6.2 4.5 2.4-7.3L2 9.4h7.6z" opacity=".85" />
      </svg>
      <span className="h-px w-16 bg-gradient-to-l from-transparent to-brass-400" />
    </div>
  );
}

export const DEFAULT_LOGO = "/brand/logo-160.webp";

/** The client's emblem. Falls back to the bundled logo when the admin has not uploaded one. */
export function Logo({ name, logoUrl, className = "h-14 w-14" }: { name: string; logoUrl?: string; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={logoUrl || DEFAULT_LOGO} alt={`${name} logo`} width={160} height={160} className={`object-contain ${className}`} />;
}
