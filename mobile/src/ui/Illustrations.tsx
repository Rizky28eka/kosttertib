import React from "react";
import Svg, { Circle, Path, Rect } from "react-native-svg";

type Props = { size?: number; accent: string; ink: string; soft: string };

/** Grafis buatan sendiri (bentuk dasar), bukan salinan aset referensi. Dekoratif: disembunyikan dari pembaca layar. */
function Frame({ size = 220, children }: { size?: number; children: React.ReactNode }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 200 200"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {children}
    </Svg>
  );
}

/** Slide 1: lembar tagihan dengan centang. */
export function BillIllustration({ size, accent, ink, soft }: Props) {
  return (
    <Frame size={size}>
      <Circle cx="100" cy="100" r="86" fill={soft} />
      <Rect x="56" y="38" width="88" height="118" rx="10" fill={ink} />
      <Rect x="68" y="56" width="44" height="7" rx="3.5" fill={accent} />
      <Rect x="68" y="76" width="64" height="5" rx="2.5" fill={soft} />
      <Rect x="68" y="90" width="52" height="5" rx="2.5" fill={soft} />
      <Rect x="68" y="104" width="60" height="5" rx="2.5" fill={soft} />
      <Circle cx="132" cy="140" r="22" fill={accent} />
      <Path
        d="M121 140 l8 8 l14 -16"
        stroke={ink}
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Frame>
  );
}

/** Slide 2: kamera dengan keran/percikan keluhan. */
export function TicketIllustration({ size, accent, ink, soft }: Props) {
  return (
    <Frame size={size}>
      <Circle cx="100" cy="100" r="86" fill={soft} />
      <Rect x="46" y="68" width="108" height="76" rx="14" fill={ink} />
      <Path d="M78 68 l8 -14 h28 l8 14 z" fill={ink} />
      <Circle cx="100" cy="106" r="24" fill={accent} />
      <Circle cx="100" cy="106" r="11" fill={ink} />
      <Circle cx="138" cy="84" r="4" fill={accent} />
      <Path d="M150 42 q8 12 0 20 q-8 -8 0 -20 z" fill={accent} />
    </Frame>
  );
}

/** Slide 3: pengeras suara untuk pengumuman. */
export function AnnounceIllustration({ size, accent, ink, soft }: Props) {
  return (
    <Frame size={size}>
      <Circle cx="100" cy="100" r="86" fill={soft} />
      <Path d="M50 86 h26 l44 -28 v84 l-44 -28 h-26 z" fill={ink} />
      <Rect x="56" y="128" width="16" height="30" rx="6" fill={ink} />
      <Path
        d="M136 80 q16 20 0 40"
        stroke={accent}
        strokeWidth="8"
        fill="none"
        strokeLinecap="round"
      />
      <Path
        d="M152 66 q28 34 0 68"
        stroke={accent}
        strokeWidth="8"
        fill="none"
        strokeLinecap="round"
      />
    </Frame>
  );
}

/** Layar masuk: rumah dengan pintu rapi. */
export function HomeIllustration({ size, accent, ink, soft }: Props) {
  return (
    <Frame size={size}>
      <Circle cx="100" cy="100" r="86" fill={soft} />
      <Path d="M44 102 L100 54 L156 102 Z" fill={accent} />
      <Rect x="56" y="100" width="88" height="56" rx="6" fill={ink} />
      <Rect x="88" y="120" width="24" height="36" rx="5" fill={accent} />
      <Rect x="64" y="112" width="16" height="16" rx="3" fill={soft} />
      <Rect x="120" y="112" width="16" height="16" rx="3" fill={soft} />
    </Frame>
  );
}

/** Logo: rumah kecil dalam kotak membulat. */
export function Logo({ size = 72, accent, ink }: { size?: number; accent: string; ink: string }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      accessibilityLabel="Logo KostTertib"
      accessibilityRole="image"
    >
      <Rect width="100" height="100" rx="24" fill={accent} />
      <Path d="M24 52 L50 28 L76 52 Z" fill={ink} />
      <Rect x="31" y="50" width="38" height="24" rx="3" fill={ink} />
      <Rect x="45" y="58" width="10" height="16" rx="2" fill={accent} />
    </Svg>
  );
}
