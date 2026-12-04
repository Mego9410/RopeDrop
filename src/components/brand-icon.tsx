// Generated from design/icons/*.svg. Custom 24px stroke icons; stroke follows currentColor.
import type { SVGProps } from "react";

const paths: Record<string, string> = {
  "boat": '<path d="M3 15h18l-2 5H5zM6 15V9h9l3 6M12 9V4"/>',
  "bus": '<rect x="4" y="4" width="16" height="13" rx="2"/><path d="M4 11h16M8 17v3M16 17v3"/>',
  "early-entry": '<path d="M12 3v3M4.5 8.5l2 2M19.5 8.5l-2 2M7 17a5 5 0 0 1 10 0M2 17h20M6 21h12"/>',
  "fireworks": '<path d="M12 12V3M12 12l6-6M12 12l-6-6M12 12h8M12 12H4M12 12l5 6M12 12l-5 6M12 15v6"/>',
  "height": '<path d="M7 3v18M4 6l3-3 3 3M4 18l3 3 3-3M14 6h6M14 10h4M14 14h6M14 18h4"/>',
  "lightning-lane": '<path d="M13 2 5 13h6l-1 9 8-11h-6z"/>',
  "mug": '<path d="M5 6h11v11a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM16 9h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2"/>',
  "quick-service": '<path d="M4 11a8 8 0 0 1 16 0zM3 15h18M5 15v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2"/>',
  "rider-switch": '<path d="M4 8h13l-3-3M20 16H7l3 3"/><circle cx="6" cy="16" r="0.5"/>',
  "snack": '<path d="M7 10a5 5 0 0 1 10 0zM7.5 10 12 22l4.5-12"/>',
  "storm": '<path d="M7 15a4 4 0 0 1 .5-8 5.5 5.5 0 0 1 10.5 1.5A3.5 3.5 0 0 1 17.5 15M12 13l-2 4h3l-2 4"/>',
  "ticket": '<path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4zM14 6v12"/>',
};

export type BrandIconName = keyof typeof paths;
export const brandIconNames = Object.keys(paths);

export function BrandIcon({ name, size = 20, ...rest }: { name: string; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}
      dangerouslySetInnerHTML={{ __html: paths[name] ?? "" }} />
  );
}
