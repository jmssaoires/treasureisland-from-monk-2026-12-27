import type {
  CompanionPet,
  PartnerId,
  RpgState,
  TreehouseFurnitureId,
  TreehouseSlot,
  TreehouseThemeId,
  WeatherId,
} from '../types';
import { BESTIARY_SPECIES } from '../data/rpgData';
import { PARTY_COMPANIONS } from '../data/partyAtelierData';
import {
  getTreehouseThemeById,
  TREEHOUSE_SLOT_META,
} from '../data/treehouseData';
import { getPetStageForXp } from '../data/depthSystemsData';
import { WEATHER_BY_ID } from '../data/deepExpansionData';
import { HeroPaperDoll } from './HeroPaperDoll';
import { PetAvatar } from './PetAvatar';

interface TreehouseSceneProps {
  rpg: RpgState;
  activePet: CompanionPet;
  invitedPartnerId: PartnerId;
  weatherId?: WeatherId;
  previewThemeId?: TreehouseThemeId | null;
  previewFurniture?: { slot: TreehouseSlot; id: TreehouseFurnitureId | null } | null;
  activeSlot?: TreehouseSlot | null;
  partnerSpeech?: string | null;
  partnerMood?: string | null;
  hideSpeechBubble?: boolean;
  photoMode?: boolean;
  onSelectSlot?: (slot: TreehouseSlot) => void;
}

function PartnerChibiAvatar({ partnerId }: { partnerId: PartnerId }) {
  const partner = PARTY_COMPANIONS.find((p) => p.id === partnerId) ?? PARTY_COMPANIONS[0];
  return (
    <svg
      viewBox="0 0 120 148"
      className="h-full w-full drop-shadow-sm"
      role="img"
      aria-label={`${partner.name} ${partner.roleTitle}`}
    >
      {/* Ground shadow */}
      <ellipse cx="60" cy="138" rx="30" ry="7" fill="rgba(34,24,18,0.16)" />

      {/* Back hair */}
      {partnerId === 'luna' && (
        <path
          d="M27 52 C22 86, 26 112, 38 118 L82 118 C94 112, 98 86, 93 52 Z"
          fill={partner.hairColor}
        />
      )}
      {partnerId === 'moko' && (
        <>
          <ellipse cx="26" cy="70" rx="12" ry="24" transform="rotate(14 26 70)" fill={partner.hairColor} />
          <ellipse cx="94" cy="70" rx="12" ry="24" transform="rotate(-14 94 70)" fill={partner.hairColor} />
        </>
      )}
      {partnerId === 'kuri' && (
        <path
          d="M32 54 C28 74, 30 92, 40 96 L80 96 C90 92, 92 74, 88 54 Z"
          fill={partner.hairColor}
        />
      )}

      {/* Shoes */}
      <ellipse cx="48" cy="133" rx="9" ry="5" fill="#5D3D2B" />
      <ellipse cx="72" cy="133" rx="9" ry="5" fill="#5D3D2B" />

      {/* Dress / Outfit */}
      <path
        d="M40 90 L80 90 L88 128 C78 133, 42 133, 32 128 Z"
        fill={partner.primaryColor}
        stroke="#2C2420"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Apron / Collar */}
      <path
        d="M46 92 L60 105 L74 92 Z"
        fill="#FFF9F0"
        stroke="#2C2420"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Sash / Ribbon */}
      <rect x="40" y="106" width="40" height="6" rx="3" fill={partner.accentColor} />
      <circle cx="60" cy="109" r="4.5" fill="#FFFDF8" stroke={partner.accentColor} strokeWidth="1.8" />

      {/* Arms & Teacup held warmly */}
      <path
        d="M39 95 C29 102, 28 112, 36 115"
        fill="none"
        stroke={partner.primaryColor}
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M81 95 C90 103, 90 112, 81 114"
        fill="none"
        stroke={partner.primaryColor}
        strokeWidth="8"
        strokeLinecap="round"
      />
      <circle cx="35" cy="115" r="5" fill="#FDE3CF" stroke="#2C2420" strokeWidth="1.4" />
      <circle cx="82" cy="114" r="5" fill="#FDE3CF" stroke="#2C2420" strokeWidth="1.4" />
      {/* Mini teacup in left hand */}
      <rect x="26" y="106" width="12" height="9" rx="3" fill="#FFFDF9" stroke="#8C6245" strokeWidth="1.4" />
      <path d="M38 109 C41 109, 41 113, 38 113" fill="none" stroke="#8C6245" strokeWidth="1.4" />
      <path d="M30 103 Q32 99 30 96" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />

      {/* Head */}
      <circle cx="60" cy="59" r="28" fill="#FDE3CF" stroke="#2C2420" strokeWidth="2.2" />

      {/* Hair Bangs */}
      <path
        d="M31 55 C32 32, 48 25, 60 26 C74 26, 88 33, 89 55 C82 47, 75 44, 68 50 C63 44, 56 44, 50 51 C44 45, 37 46, 31 55 Z"
        fill={partner.hairColor}
        stroke="#2C2420"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Signature Headpiece per Partner */}
      {partnerId === 'luna' && (
        <g>
          <circle cx="40" cy="36" r="6" fill="#F7A7BC" stroke="#2C2420" strokeWidth="1.4" />
          <circle cx="40" cy="36" r="2.2" fill="#FFF3B0" />
          <circle cx="50" cy="30" r="5.5" fill="#FFF7FA" stroke="#2C2420" strokeWidth="1.4" />
          <circle cx="50" cy="30" r="2" fill="#F4C542" />
          <path d="M33 41 C28 38, 29 32, 35 34 Z" fill="#63B878" stroke="#2C2420" strokeWidth="1.2" />
        </g>
      )}
      {partnerId === 'moko' && (
        <g>
          <polygon points="35,40 31,19 49,30" fill="#483D6B" stroke="#2C2420" strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="36,36 34,24 45,31" fill="#F7B2C8" />
          <polygon points="85,40 89,19 71,30" fill="#483D6B" stroke="#2C2420" strokeWidth="1.8" strokeLinejoin="round" />
          <polygon points="84,36 86,24 75,31" fill="#F7B2C8" />
          <circle cx="80" cy="37" r="4" fill="#F4C542" stroke="#2C2420" strokeWidth="1.3" />
        </g>
      )}
      {partnerId === 'kuri' && (
        <g>
          {/* Maple leaf ranger hairclip & beret accent */}
          <path
            d="M42 28 C52 20, 72 20, 81 30 C71 33, 52 33, 42 28 Z"
            fill="#4A8A5C"
            stroke="#2C2420"
            strokeWidth="1.6"
          />
          <path
            d="M78 33 L85 27 L84 35 L90 38 L82 40 L79 45 L77 39 Z"
            fill="#E27B38"
            stroke="#2C2420"
            strokeWidth="1.2"
          />
        </g>
      )}

      {/* Expressive Warm Maple Eyes */}
      <ellipse cx="49" cy="61" rx="4.2" ry="5" fill="#231F20" />
      <ellipse cx="71" cy="61" rx="4.2" ry="5" fill="#231F20" />
      <circle cx="50.5" cy="59" r="1.6" fill="#FFFFFF" />
      <circle cx="72.5" cy="59" r="1.6" fill="#FFFFFF" />
      <circle cx="48" cy="63.5" r="0.9" fill="#FFFFFF" opacity="0.7" />
      <circle cx="70" cy="63.5" r="0.9" fill="#FFFFFF" opacity="0.7" />

      {/* Blush & Warm Smile */}
      <ellipse cx="40" cy="68" rx="5" ry="2.8" fill="#F59BA4" opacity="0.55" />
      <ellipse cx="80" cy="68" rx="5" ry="2.8" fill="#F59BA4" opacity="0.55" />
      <path d="M55 71 Q60 76 65 71" fill="none" stroke="#8C4E3B" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

function BestiaryMiniFigurine({
  speciesId,
  cx,
  cy,
}: {
  speciesId: string;
  cx: number;
  cy: number;
}) {
  const sp = BESTIARY_SPECIES.find((s) => s.id === speciesId);
  if (!sp) return null;
  return (
    <g transform={`translate(${cx}, ${cy})`}>
      {/* Wooden mini pedestal */}
      <ellipse cx="0" cy="14" rx="14" ry="4" fill="rgba(45,30,18,0.22)" />
      <rect x="-12" y="10" width="24" height="5" rx="2" fill="#D9A86C" stroke="#7A4F28" strokeWidth="1.2" />
      {/* Mini Cute Monster Figurine */}
      <ellipse cx="0" cy="0" rx="13" ry="11" fill={sp.primaryColor} stroke="#2B2320" strokeWidth="1.5" />
      {/* Top cap / leaf / crystal / ear accent */}
      {(sp.visual === 'mushroom' || sp.visual === 'spore_king') && (
        <path d="M-15 -2 C-14 -16, 14 -16, 15 -2 Z" fill={sp.accentColor} stroke="#2B2320" strokeWidth="1.4" />
      )}
      {(sp.visual === 'slime' || sp.visual === 'elite_slime') && (
        <path d="M0 -11 C4 -18, 9 -14, 3 -9" fill="none" stroke={sp.accentColor} strokeWidth="2.5" strokeLinecap="round" />
      )}
      {(sp.visual === 'golem' || sp.visual === 'mimic_chest') && (
        <rect x="-11" y="-12" width="22" height="6" rx="2" fill={sp.accentColor} stroke="#2B2320" strokeWidth="1.2" />
      )}
      {(sp.visual === 'sakura_kitsune' || sp.visual === 'tidal_spirit' || sp.visual === 'honey_queen') && (
        <polygon points="0,-17 5,-9 -5,-9" fill={sp.accentColor} stroke="#2B2320" strokeWidth="1.2" />
      )}
      {(sp.visual === 'star_dragon' || sp.visual === 'frost_wyrm' || sp.visual === 'sand_pharaoh' || sp.visual === 'piglet') && (
        <>
          <polygon points="-9,-9 -13,-17 -4,-11" fill={sp.accentColor} stroke="#2B2320" strokeWidth="1.2" />
          <polygon points="9,-9 13,-17 4,-11" fill={sp.accentColor} stroke="#2B2320" strokeWidth="1.2" />
        </>
      )}
      {/* Cute dot eyes */}
      <circle cx="-4.5" cy="1" r="1.8" fill="#1D2E25" />
      <circle cx="4.5" cy="1" r="1.8" fill="#1D2E25" />
      <circle cx="-4" cy="0.3" r="0.6" fill="#FFFFFF" />
      <circle cx="5" cy="0.3" r="0.6" fill="#FFFFFF" />
    </g>
  );
}

export function TreehouseScene({
  rpg,
  activePet,
  invitedPartnerId,
  weatherId,
  previewThemeId,
  previewFurniture,
  activeSlot,
  partnerSpeech,
  partnerMood,
  hideSpeechBubble = false,
  photoMode = false,
  onSelectSlot,
}: TreehouseSceneProps) {
  const th = rpg.treehouse;
  const theme = getTreehouseThemeById(previewThemeId ?? th.themeId);
  const placed: Record<TreehouseSlot, TreehouseFurnitureId | null> = {
    ...th.placedFurniture,
    ...(previewFurniture ? { [previewFurniture.slot]: previewFurniture.id } : {}),
  };

  const partner = PARTY_COMPANIONS.find((p) => p.id === invitedPartnerId) ?? PARTY_COMPANIONS[0];
  const activeWeather = weatherId ? WEATHER_BY_ID[weatherId] : null;
  const isStarlight = theme.id === 'theme_starlight_dome';
  const isNightWindow = activeWeather ? Boolean(activeWeather.isNight) : isStarlight;
  const isSakura = theme.id === 'theme_sakura_loft';
  const isCandy = theme.id === 'theme_candy_bakery';
  const windowSkyTop = activeWeather ? activeWeather.skyTop : theme.skyTop;
  const windowSkyBottom = activeWeather ? activeWeather.skyBottom : theme.skyBottom;
  const hasCafeSign = (rpg.treehouseCafe?.reputation ?? 0) >= 80;

  const displayedSpecies = (th.displayedBestiaryIds ?? []).slice(0, 3);

  const slotButtonClass = (slot: TreehouseSlot) =>
    `group absolute rounded-xl border transition-all ${
      activeSlot === slot
        ? 'border-[#F4C542] bg-[#F4C542]/15 ring-2 ring-[#F4C542]/60'
        : 'border-transparent hover:border-white/80 hover:bg-white/10'
    }`;

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border border-[#D4DEC9] bg-[#F7F2E8] shadow-sm">
      {/* 16:9 Cozy Treehouse Stage */}
      <div className="relative aspect-[16/9] w-full select-none">
        <svg
          viewBox="0 0 960 540"
          className="h-full w-full"
          preserveAspectRatio="xMidYMid slice"
          role="img"
          aria-label={`浮岛树屋室内场景：${theme.name}${activeWeather ? ` · ${activeWeather.nameZh}` : ''}`}
        >
          <defs>
            <linearGradient id="thWallGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={theme.wallTop} />
              <stop offset="100%" stopColor={theme.wallBottom} />
            </linearGradient>
            <linearGradient id="thSkyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={windowSkyTop} />
              <stop offset="100%" stopColor={windowSkyBottom} />
            </linearGradient>
            <clipPath id="thWindowClip">
              <path d="M332 276 L332 146 C332 82, 628 82, 628 146 L628 276 Z" />
            </clipPath>
            <linearGradient id="thSunBeam" x1="0" y1="0" x2="0.4" y2="1">
              <stop offset="0%" stopColor={isNightWindow ? '#D6DFFF' : '#FFF7D4'} stopOpacity={isNightWindow ? '0.16' : '0.32'} />
              <stop offset="100%" stopColor={isNightWindow ? '#D6DFFF' : '#FFF7D4'} stopOpacity="0" />
            </linearGradient>
            <linearGradient id="thFloorGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={theme.floorColor} />
              <stop offset="100%" stopColor={theme.floorPlank} />
            </linearGradient>
          </defs>

          {/* ── Room Wall & Wainscoting ──────────────────────────────────────── */}
          <rect x="0" y="0" width="960" height="368" fill="url(#thWallGrad)" />

          {/* Subtle Theme Wallpaper Stripes / Pattern */}
          {isCandy &&
            Array.from({ length: 16 }).map((_, i) => (
              <rect
                key={i}
                x={i * 64}
                y="0"
                width="32"
                height="368"
                fill="#FFFFFF"
                opacity="0.22"
              />
            ))}
          {isStarlight &&
            [
              [110, 62],
              [190, 95],
              [790, 74],
              [865, 112],
              [720, 56],
            ].map(([sx, sy], idx) => (
              <circle key={idx} cx={sx} cy={sy} r={idx % 2 === 0 ? 2.2 : 1.5} fill="#FCE79C" opacity="0.7" />
            ))}

          {/* Lower wooden wainscoting */}
          <rect x="0" y="294" width="960" height="74" fill={theme.beamColor} opacity="0.16" />
          <rect x="0" y="290" width="960" height="8" fill={theme.beamColor} opacity="0.38" />

          {/* ── Wooden Floor & Plank Lines ───────────────────────────────────── */}
          <rect x="0" y="366" width="960" height="174" fill="url(#thFloorGrad)" />
          <line x1="0" y1="366" x2="960" y2="366" stroke={theme.beamColor} strokeWidth="5" />
          {[404, 444, 488, 532].map((y) => (
            <line key={y} x1="0" y1={y} x2="960" y2={y} stroke={theme.beamColor} strokeWidth="1.4" opacity="0.32" />
          ))}
          {[140, 310, 480, 650, 820].map((x) => (
            <line
              key={x}
              x1={x}
              y1="366"
              x2={x + (x - 480) * 0.28}
              y2="540"
              stroke={theme.beamColor}
              strokeWidth="1.2"
              opacity="0.22"
            />
          ))}

          {/* ── Curved Treehouse Timber Arch & Side Pillars ──────────────────── */}
          <path
            d="M0 0 L960 0 L960 72 C790 22, 170 22, 0 72 Z"
            fill={theme.beamColor}
          />
          <rect x="0" y="0" width="34" height="540" fill={theme.beamColor} />
          <rect x="926" y="0" width="34" height="540" fill={theme.beamColor} />
          {/* Warm curved wooden ribs */}
          <path d="M34 95 Q110 38 210 36" fill="none" stroke={theme.beamColor} strokeWidth="14" strokeLinecap="round" />
          <path d="M926 95 Q850 38 750 36" fill="none" stroke={theme.beamColor} strokeWidth="14" strokeLinecap="round" />

          {/* Hanging warm fairy lights string */}
          <path
            d="M34 86 Q260 124 480 94 Q700 124 926 86"
            fill="none"
            stroke="#593A22"
            strokeWidth="2"
            opacity="0.55"
          />
          {[120, 210, 305, 400, 560, 655, 750, 840].map((lx, i) => {
            const ly = i % 2 === 0 ? 105 : 109;
            return (
              <g key={lx}>
                <circle cx={lx} cy={ly} r="10" fill="#FFE699" opacity={isNightWindow ? '0.48' : '0.26'} />
                <circle cx={lx} cy={ly} r="4" fill="#FFF2BA" stroke="#D99B38" strokeWidth="1" />
              </g>
            );
          })}

          {/* ── Big Center-Top Arched Treehouse Window (Dynamic Weather) ────── */}
          <g>
            <path
              d="M332 276 L332 146 C332 82, 628 82, 628 146 L628 276 Z"
              fill="url(#thSkyGrad)"
              stroke={theme.beamColor}
              strokeWidth="12"
            />
            <g clipPath="url(#thWindowClip)">
              {/* Floating Distant Maple Island Silhouette */}
              <ellipse cx="415" cy="242" rx="56" ry="20" fill={isNightWindow ? '#445896' : '#8CCB9B'} opacity="0.72" />
              <ellipse cx="558" cy="248" rx="48" ry="17" fill={isNightWindow ? '#37487D' : '#7BC08D'} opacity="0.68" />

              {/* Dynamic Weather Sky Details */}
              {weatherId === 'starfall_night' || (!weatherId && isStarlight) ? (
                <>
                  <circle cx="545" cy="148" r="24" fill="#FCE594" />
                  <circle cx="556" cy="141" r="21" fill={windowSkyTop} />
                  {/* Golden shooting star */}
                  <line x1="378" y1="126" x2="444" y2="164" stroke="#FFF4B8" strokeWidth="2.4" strokeLinecap="round" opacity="0.88" />
                  <circle cx="445" cy="165" r="3.4" fill="#FFF9D6" />
                  {[
                    [388, 134],
                    [432, 118],
                    [480, 152],
                    [590, 180],
                    [392, 188],
                    [516, 124],
                  ].map(([sx, sy], i) => (
                    <circle key={i} cx={sx} cy={sy} r={i % 2 === 0 ? 2.5 : 1.7} fill="#FFF7CC" />
                  ))}
                </>
              ) : weatherId === 'sakura_rain' || (!weatherId && isSakura) ? (
                <>
                  <ellipse cx="408" cy="154" rx="34" ry="13" fill="#FFFFFF" opacity="0.82" />
                  <ellipse cx="556" cy="170" rx="28" ry="11" fill="#FFFFFF" opacity="0.75" />
                  {[
                    [375, 132],
                    [446, 162],
                    [505, 126],
                    [570, 148],
                    [418, 208],
                    [538, 204],
                    [474, 182],
                  ].map(([px, py], i) => (
                    <ellipse
                      key={i}
                      cx={px}
                      cy={py}
                      rx="6.2"
                      ry="3.6"
                      transform={`rotate(${i * 32 - 20} ${px} ${py})`}
                      fill="#F59AB3"
                    />
                  ))}
                </>
              ) : weatherId === 'rainbow_shower' ? (
                <>
                  {/* Rainbow arch across window */}
                  <path d="M352 246 A128 118 0 0 1 608 246" fill="none" stroke="#F07B8B" strokeWidth="6" opacity="0.65" />
                  <path d="M359 246 A121 111 0 0 1 601 246" fill="none" stroke="#F4C542" strokeWidth="6" opacity="0.65" />
                  <path d="M366 246 A114 104 0 0 1 594 246" fill="none" stroke="#6AC78C" strokeWidth="6" opacity="0.65" />
                  <path d="M373 246 A107 97 0 0 1 587 246" fill="none" stroke="#6AB2E8" strokeWidth="6" opacity="0.65" />
                  {/* Sunlit rain streaks */}
                  {[370, 415, 462, 512, 560, 598].map((rx, idx) => (
                    <line
                      key={rx}
                      x1={rx}
                      y1={118 + (idx % 2) * 18}
                      x2={rx - 14}
                      y2={158 + (idx % 2) * 18}
                      stroke="#FFFFFF"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      opacity="0.65"
                    />
                  ))}
                </>
              ) : weatherId === 'misty_dawn' ? (
                <>
                  <circle cx="480" cy="216" r="30" fill="#FFE6B8" opacity="0.88" />
                  <rect x="330" y="198" width="300" height="22" rx="11" fill="#FFFFFF" opacity="0.45" />
                  <rect x="348" y="226" width="268" height="20" rx="10" fill="#F2EFFC" opacity="0.52" />
                </>
              ) : (
                <>
                  <circle cx="562" cy="142" r="22" fill="#FFF3B8" opacity="0.92" />
                  <ellipse cx="410" cy="150" rx="36" ry="14" fill="#FFFFFF" opacity="0.88" />
                  <ellipse cx="436" cy="144" rx="22" ry="12" fill="#FFFFFF" opacity="0.92" />
                  <ellipse cx="526" cy="186" rx="28" ry="10" fill="#FFFFFF" opacity="0.75" />
                </>
              )}
            </g>

            {/* Window Mullions */}
            <line x1="480" y1="98" x2="480" y2="276" stroke={theme.beamColor} strokeWidth="6" />
            <line x1="332" y1="194" x2="628" y2="194" stroke={theme.beamColor} strokeWidth="6" />
            {/* Window Sill */}
            <rect x="314" y="272" width="332" height="16" rx="6" fill={theme.beamColor} />
            <rect x="320" y="274" width="320" height="5" rx="2.5" fill="#FFF3D6" opacity="0.22" />

            {/* Subtle Café Prestige Hanging Signboard (Unlocked at Lv.2 Café, Rep >= 80) */}
            {hasCafeSign && (
              <g>
                <line x1="264" y1="112" x2="264" y2="132" stroke="#6E4927" strokeWidth="2.2" />
                <line x1="308" y1="112" x2="308" y2="132" stroke="#6E4927" strokeWidth="2.2" />
                <rect x="250" y="130" width="72" height="32" rx="7" fill="#FFF8EB" stroke="#B57A3D" strokeWidth="2.4" />
                <text x="286" y="145" textAnchor="middle" fill="#8C5318" fontSize="9.5" fontWeight="800">
                  STAR CAFE
                </text>
                <text x="286" y="156" textAnchor="middle" fill="#1F8A5B" fontSize="8" fontWeight="700">
                  营业中
                </text>
              </g>
            )}

            {/* Soft Diagonal Sunbeam */}
            <polygon points="340,276 620,276 700,470 260,470" fill="url(#thSunBeam)" />
          </g>

          {/* ── SLOT 1: WINDOW DECOR (window_decor) ──────────────────────────── */}
          {placed.window_decor === 'furn_win_ivy' && (
            <g>
              {/* Terracotta pots on sill */}
              <polygon points="348,272 378,272 372,250 354,250" fill="#D4794E" stroke="#6E3B21" strokeWidth="1.8" />
              <circle cx="363" cy="245" r="11" fill="#4BA366" />
              <circle cx="353" cy="248" r="8" fill="#63BD7B" />
              <circle cx="373" cy="247" r="8" fill="#3C8D55" />
              <circle cx="358" cy="241" r="3" fill="#FFF6C4" />
              <circle cx="369" cy="244" r="2.8" fill="#FFF6C4" />
              {/* Trailing ivy leaves on right sill */}
              <polygon points="576,272 606,272 600,250 582,250" fill="#D4794E" stroke="#6E3B21" strokeWidth="1.8" />
              <path d="M591 250 C600 272, 608 292, 602 316" fill="none" stroke="#3C8D55" strokeWidth="2.5" />
              {[
                [586, 245],
                [598, 246],
                [602, 266],
                [607, 286],
                [600, 304],
              ].map(([ix, iy], idx) => (
                <ellipse key={idx} cx={ix} cy={iy} rx="7" ry="4.5" transform={`rotate(${idx * 25 - 20} ${ix} ${iy})`} fill="#58B372" />
              ))}
            </g>
          )}
          {placed.window_decor === 'furn_win_chime' && (
            <g>
              {/* Hanging glass wind chimes from top of window */}
              {[
                { x: 392, len: 54, c: '#6DB9E8' },
                { x: 438, len: 68, c: '#F59BB4' },
                { x: 522, len: 64, c: '#86D1B0' },
                { x: 568, len: 50, c: '#F4C542' },
              ].map((ch, idx) => (
                <g key={idx}>
                  <line x1={ch.x} y1="108" x2={ch.x} y2={108 + ch.len} stroke="#A88964" strokeWidth="1.6" />
                  <path
                    d={`M${ch.x - 10} ${116 + ch.len} C${ch.x - 10} ${102 + ch.len}, ${ch.x + 10} ${102 + ch.len}, ${ch.x + 10} ${116 + ch.len} Z`}
                    fill={ch.c}
                    opacity="0.88"
                    stroke="#FFFFFF"
                    strokeWidth="1.3"
                  />
                  <rect x={ch.x - 3} y={118 + ch.len} width="6" height="18" rx="2" fill="#FFFDF8" stroke={ch.c} strokeWidth="1.2" />
                </g>
              ))}
            </g>
          )}
          {placed.window_decor === 'furn_gift_luna_vase' && (
            <g>
              {/* Luna's porcelain vase with lily-of-the-valley & peach roses */}
              <path
                d="M466 272 C460 256, 464 242, 472 238 L472 228 L488 228 L488 238 C496 242, 500 256, 494 272 Z"
                fill="#FFFDF9"
                stroke="#C78A9D"
                strokeWidth="2"
              />
              <ellipse cx="480" cy="256" rx="6" ry="3.5" fill="#F59BB4" opacity="0.65" />
              {/* Stems & blossoms */}
              <path d="M480 228 Q465 204 456 206" fill="none" stroke="#4BA366" strokeWidth="2.4" />
              <path d="M480 228 Q480 198 480 194" fill="none" stroke="#4BA366" strokeWidth="2.4" />
              <path d="M480 228 Q495 204 506 208" fill="none" stroke="#4BA366" strokeWidth="2.4" />
              <circle cx="480" cy="193" r="9" fill="#F59BB4" stroke="#C76985" strokeWidth="1.4" />
              <circle cx="480" cy="193" r="3.5" fill="#FFF2A6" />
              <circle cx="458" cy="208" r="5.5" fill="#FFFFFF" stroke="#C7D9C9" strokeWidth="1.2" />
              <circle cx="465" cy="215" r="4.5" fill="#FFFFFF" stroke="#C7D9C9" strokeWidth="1.2" />
              <circle cx="504" cy="209" r="6" fill="#F9B8C9" stroke="#C76985" strokeWidth="1.2" />
              <circle cx="496" cy="216" r="4.5" fill="#FFFFFF" stroke="#C7D9C9" strokeWidth="1.2" />
            </g>
          )}

          {/* ── SLOT 2: BOOKSHELF (bookshelf, Left Wall) ─────────────────────── */}
          {placed.bookshelf === 'furn_shelf_oak' && (
            <g>
              <rect x="64" y="138" width="142" height="236" rx="8" fill="#9E6A3B" stroke="#5E3A1C" strokeWidth="3" />
              <rect x="74" y="148" width="122" height="216" rx="4" fill="#7D5029" />
              {/* 3 Shelves */}
              {[204, 260, 316].map((sy) => (
                <rect key={sy} x="72" y={sy} width="126" height="8" fill="#B57E4B" />
              ))}
              {/* Books Row 1 */}
              {[
                { x: 80, w: 14, h: 44, c: '#E06B6B' },
                { x: 96, w: 12, h: 38, c: '#F0B85A' },
                { x: 110, w: 15, h: 46, c: '#5B9E74' },
                { x: 127, w: 13, h: 41, c: '#5C85B8' },
                { x: 142, w: 16, h: 44, c: '#D67EA0' },
                { x: 160, w: 14, h: 36, c: '#E89B54' },
              ].map((b, i) => (
                <rect key={i} x={b.x} y={204 - b.h} width={b.w} height={b.h} rx="2" fill={b.c} stroke="#3B2514" strokeWidth="1.2" />
              ))}
              {/* Books Row 2 */}
              {[
                { x: 82, w: 15, h: 40, c: '#6B9CC4' },
                { x: 99, w: 13, h: 44, c: '#E38A68' },
                { x: 114, w: 16, h: 38, c: '#74B584' },
                { x: 132, w: 14, h: 42, c: '#B385C7' },
              ].map((b, i) => (
                <rect key={i} x={b.x} y={260 - b.h} width={b.w} height={b.h} rx="2" fill={b.c} stroke="#3B2514" strokeWidth="1.2" />
              ))}
              {/* Cute mini potted succulent on shelf 2 */}
              <polygon points="164,260 184,260 181,246 167,246" fill="#E3956B" />
              <circle cx="174" cy="242" r="8" fill="#5CB574" />
              {/* Storage wicker baskets Row 3 */}
              <rect x="82" y="280" width="48" height="36" rx="5" fill="#DEC196" stroke="#8C6239" strokeWidth="1.5" />
              <rect x="138" y="280" width="48" height="36" rx="5" fill="#DEC196" stroke="#8C6239" strokeWidth="1.5" />
            </g>
          )}
          {placed.bookshelf === 'furn_shelf_star' && (
            <g>
              <rect x="64" y="132" width="142" height="242" rx="10" fill="#3B4B80" stroke="#F4C542" strokeWidth="2.8" />
              <rect x="74" y="144" width="122" height="218" rx="5" fill="#2A3661" />
              {[204, 260, 316].map((sy) => (
                <rect key={sy} x="72" y={sy} width="126" height="7" fill="#576BB0" />
              ))}
              {/* Glowing crystal orb & mini globe on top shelf */}
              <circle cx="104" cy="184" r="14" fill="#9BD7F5" opacity="0.88" stroke="#FFF4C2" strokeWidth="1.6" />
              <rect x="94" y="196" width="20" height="8" rx="3" fill="#E6B84C" />
              <circle cx="158" cy="182" r="15" fill="#63A89C" stroke="#E6B84C" strokeWidth="2" />
              <path d="M148 180 Q158 172 168 182" fill="none" stroke="#FCE79C" strokeWidth="1.5" />
              <rect x="150" y="197" width="16" height="7" rx="2" fill="#E6B84C" />
              {/* Gilded magic books */}
              {[
                { x: 80, w: 14, h: 42, c: '#7D63B8' },
                { x: 96, w: 16, h: 46, c: '#D67EA0' },
                { x: 114, w: 14, h: 39, c: '#4F98B8' },
                { x: 130, w: 15, h: 45, c: '#E6A64C' },
                { x: 147, w: 14, h: 41, c: '#5B9E74' },
                { x: 163, w: 16, h: 44, c: '#9B75C7' },
              ].map((b, i) => (
                <rect key={i} x={b.x} y={260 - b.h} width={b.w} height={b.h} rx="2" fill={b.c} stroke="#FCE79C" strokeWidth="1" />
              ))}
              {/* Starlight drawers */}
              <rect x="82" y="276" width="106" height="36" rx="5" fill="#465894" stroke="#E6B84C" strokeWidth="1.4" />
              <circle cx="135" cy="294" r="4" fill="#FCE79C" />
            </g>
          )}

          {/* ── SLOT 3: TROPHY SHELF (trophy_shelf, Right Wall) ──────────────── */}
          {placed.trophy_shelf === 'furn_trophy_wood' && (
            <g>
              <rect x="742" y="150" width="154" height="130" rx="8" fill="#B57F4A" stroke="#6B4421" strokeWidth="3" />
              <rect x="752" y="160" width="134" height="108" rx="4" fill="#F2DEC1" />
              {/* 3 Alcove dividers */}
              <line x1="797" y1="160" x2="797" y2="268" stroke="#9C6A3B" strokeWidth="3" />
              <line x1="842" y1="160" x2="842" y2="268" stroke="#9C6A3B" strokeWidth="3" />
              <rect x="740" y="276" width="158" height="12" rx="4" fill="#8C592D" />
              {/* Label plaque */}
              <rect x="786" y="142" width="66" height="15" rx="4" fill="#6B4421" />
              <text x="819" y="153" textAnchor="middle" fill="#FFF3D6" fontSize="9" fontWeight="700">
                词怪展柜
              </text>
            </g>
          )}
          {placed.trophy_shelf === 'furn_trophy_royal' && (
            <g>
              <rect x="742" y="146" width="154" height="134" rx="10" fill="#FFF9EC" stroke="#D99B26" strokeWidth="3" />
              <rect x="752" y="158" width="134" height="110" rx="5" fill="#FDF3DC" />
              {/* Warm gallery spotlights */}
              {[774, 819, 864].map((sx) => (
                <polygon key={sx} points={`${sx - 10},158 ${sx + 10},158 ${sx + 20},268 ${sx - 20},268`} fill="#FFE9A3" opacity="0.34" />
              ))}
              <line x1="797" y1="158" x2="797" y2="268" stroke="#E8C270" strokeWidth="2.5" />
              <line x1="842" y1="158" x2="842" y2="268" stroke="#E8C270" strokeWidth="2.5" />
              <rect x="738" y="276" width="162" height="13" rx="5" fill="#D99B26" />
              <rect x="782" y="138" width="74" height="16" rx="5" fill="#D99B26" />
              <text x="819" y="149" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="700">
                琉璃博古柜
              </text>
            </g>
          )}
          {/* Render up to 3 Bestiary Miniature Figurines inside Trophy Shelf */}
          {placed.trophy_shelf &&
            [0, 1, 2].map((idx) => {
              const cx = 774 + idx * 45;
              const cy = 242;
              const spId = displayedSpecies[idx];
              if (spId) {
                return <BestiaryMiniFigurine key={`${spId}-${idx}`} speciesId={spId} cx={cx} cy={cy} />;
              }
              return (
                <circle
                  key={`empty-${idx}`}
                  cx={cx}
                  cy={cy + 6}
                  r="7"
                  fill="none"
                  stroke="#B89B74"
                  strokeDasharray="3 3"
                  strokeWidth="1.4"
                  opacity="0.7"
                />
              );
            })}

          {/* ── SLOT 4: MUSIC BOX CORNER (music_box, Right-Side Stand) ───────── */}
          {placed.music_box && (
            <g>
              {/* Small wooden side table for music box */}
              <rect x="760" y="348" width="108" height="12" rx="4" fill="#9E6A3B" stroke="#5E3A1C" strokeWidth="2" />
              <rect x="772" y="360" width="10" height="48" rx="3" fill="#7D5029" />
              <rect x="846" y="360" width="10" height="48" rx="3" fill="#7D5029" />
            </g>
          )}
          {placed.music_box === 'furn_music_gramophone' && (
            <g>
              <rect x="786" y="324" width="54" height="24" rx="4" fill="#8C5327" stroke="#4F2D14" strokeWidth="2" />
              <ellipse cx="813" cy="324" rx="22" ry="5" fill="#2A2726" />
              <path
                d="M826 322 C832 308, 822 296, 808 294 L792 282 C784 294, 788 310, 802 312 Z"
                fill="#E3AC44"
                stroke="#8F6218"
                strokeWidth="1.8"
              />
              {/* Floating musical notes */}
              <text x="774" y="290" fill="#E3AC44" fontSize="16" fontWeight="800">♪</text>
              <text x="844" y="298" fill="#E3AC44" fontSize="13" fontWeight="800">♫</text>
            </g>
          )}
          {placed.music_box === 'furn_music_crystal' && (
            <g>
              <rect x="788" y="330" width="52" height="18" rx="5" fill="#7D5EB8" stroke="#FCE08A" strokeWidth="1.8" />
              <path
                d="M792 330 C792 296, 836 296, 836 330 Z"
                fill="#D9E8FF"
                opacity="0.72"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <circle cx="814" cy="316" r="9" fill="#FCE08A" />
              <circle cx="818" cy="313" r="7" fill="#D9E8FF" />
              <text x="776" y="294" fill="#9D7CE0" fontSize="15" fontWeight="800">♪</text>
              <text x="842" y="292" fill="#E6B84C" fontSize="14" fontWeight="800">✦</text>
            </g>
          )}
          {placed.music_box === 'furn_gift_kuri_harp' && (
            <g>
              {/* Kuri's carved wooden forest mini harp */}
              <path
                d="M794 348 L800 296 C814 292, 832 302, 836 322 L830 348 Z"
                fill="none"
                stroke="#C98236"
                strokeWidth="6"
                strokeLinejoin="round"
              />
              {[805, 811, 817, 823].map((hx) => (
                <line key={hx} x1={hx} y1="302" x2={hx} y2="346" stroke="#7AD1A2" strokeWidth="1.5" />
              ))}
              <ellipse cx="800" cy="296" rx="7" ry="4" fill="#5BB57A" />
              <text x="778" y="294" fill="#5BB57A" fontSize="15" fontWeight="800">♫</text>
            </g>
          )}

          {/* ── SLOT 5: RUG (rug, Center Floor) ──────────────────────────────── */}
          {placed.rug === 'furn_rug_clover' && (
            <g>
              <ellipse cx="480" cy="466" rx="224" ry="48" fill="#6DC08B" stroke="#469666" strokeWidth="3.5" />
              <ellipse cx="480" cy="466" rx="196" ry="38" fill="none" stroke="#FFF6D8" strokeWidth="2.5" strokeDasharray="8 6" />
              {/* Clover motif in center */}
              <circle cx="474" cy="462" r="7" fill="#FFF6D8" opacity="0.65" />
              <circle cx="486" cy="462" r="7" fill="#FFF6D8" opacity="0.65" />
              <circle cx="474" cy="472" r="7" fill="#FFF6D8" opacity="0.65" />
              <circle cx="486" cy="472" r="7" fill="#FFF6D8" opacity="0.65" />
            </g>
          )}
          {placed.rug === 'furn_rug_cloud' && (
            <g>
              <g fill="#FFFDF7" stroke="#E8D8BE" strokeWidth="3">
                <ellipse cx="480" cy="468" rx="195" ry="44" />
                <ellipse cx="348" cy="466" rx="64" ry="26" />
                <ellipse cx="612" cy="466" rx="64" ry="26" />
              </g>
              <ellipse cx="480" cy="468" rx="188" ry="40" fill="#FFFDF7" />
              <text x="342" y="472" fill="#F2C95A" fontSize="16">★</text>
              <text x="606" y="472" fill="#F2C95A" fontSize="16">★</text>
            </g>
          )}
          {placed.rug === 'furn_gift_moko_cushion' && (
            <g>
              <ellipse cx="480" cy="468" rx="218" ry="48" fill="#B87AD1" stroke="#7E4D96" strokeWidth="3" />
              <ellipse cx="480" cy="472" rx="76" ry="20" fill="#F7B2C8" opacity="0.82" />
              {/* Cute cat paw toe pads */}
              <ellipse cx="382" cy="456" rx="22" ry="11" fill="#F7B2C8" opacity="0.82" />
              <ellipse cx="442" cy="442" rx="24" ry="11" fill="#F7B2C8" opacity="0.82" />
              <ellipse cx="518" cy="442" rx="24" ry="11" fill="#F7B2C8" opacity="0.82" />
              <ellipse cx="578" cy="456" rx="22" ry="11" fill="#F7B2C8" opacity="0.82" />
            </g>
          )}

          {/* ── SLOT 6: TEA TABLE (tea_table, Center Focal Point) ────────────── */}
          {placed.tea_table === 'furn_tea_honey' && (
            <g>
              {/* Table shadow & legs */}
              <ellipse cx="480" cy="472" rx="92" ry="16" fill="rgba(45,28,16,0.18)" />
              <rect x="466" y="416" width="28" height="52" rx="6" fill="#8C5728" />
              <ellipse cx="480" cy="468" rx="44" ry="10" fill="#73451E" />
              {/* Table top */}
              <ellipse cx="480" cy="404" rx="108" ry="26" fill="#C98A4B" stroke="#73451E" strokeWidth="3" />
              {/* Warm gingham cloth */}
              <ellipse cx="480" cy="401" rx="82" ry="19" fill="#FFF7E8" stroke="#E55A4B" strokeWidth="1.8" strokeDasharray="6 4" />
              {/* Ceramic Teapot */}
              <ellipse cx="480" cy="390" rx="18" ry="14" fill="#FFFDF9" stroke="#C98A4B" strokeWidth="2" />
              <circle cx="480" cy="375" r="4" fill="#E55A4B" />
              <path d="M498 386 C508 382, 510 392, 498 394" fill="none" stroke="#C98A4B" strokeWidth="2.5" />
              <path d="M462 390 L452 384" stroke="#C98A4B" strokeWidth="3" strokeLinecap="round" />
              {/* Rising warm tea steam */}
              <path d="M475 367 Q471 356 477 347" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.72" />
              <path d="M487 365 Q492 355 486 346" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
              {/* 2 Teacups & Maple Cookie Plate */}
              <rect x="424" y="392" width="16" height="11" rx="3" fill="#FFFDF9" stroke="#A66D3F" strokeWidth="1.6" />
              <rect x="520" y="392" width="16" height="11" rx="3" fill="#FFFDF9" stroke="#A66D3F" strokeWidth="1.6" />
              <ellipse cx="454" cy="406" rx="15" ry="5" fill="#FFFDF9" stroke="#D9B78C" strokeWidth="1.2" />
              <circle cx="450" cy="404" r="4" fill="#D98B42" />
              <circle cx="458" cy="405" r="4" fill="#C4742E" />
            </g>
          )}
          {placed.tea_table === 'furn_tea_sakura' && (
            <g>
              <ellipse cx="480" cy="472" rx="98" ry="17" fill="rgba(45,28,16,0.18)" />
              <rect x="467" y="416" width="26" height="52" rx="6" fill="#C98A9D" />
              <ellipse cx="480" cy="468" rx="46" ry="10" fill="#B06D82" />
              {/* Lace-draped sakura tea table */}
              <ellipse cx="480" cy="404" rx="112" ry="27" fill="#FFF8FA" stroke="#E89CB2" strokeWidth="3" />
              <ellipse cx="480" cy="402" rx="92" ry="20" fill="#FDE8EE" stroke="#F2A3B8" strokeWidth="1.6" strokeDasharray="5 4" />
              {/* 3-Tier Macaron & Strawberry Cake Stand */}
              <line x1="480" y1="346" x2="480" y2="400" stroke="#E6B84C" strokeWidth="3" />
              <ellipse cx="480" cy="396" rx="26" ry="7" fill="#FFFDF9" stroke="#E6B84C" strokeWidth="1.6" />
              <ellipse cx="480" cy="378" rx="20" ry="6" fill="#FFFDF9" stroke="#E6B84C" strokeWidth="1.6" />
              <ellipse cx="480" cy="361" rx="14" ry="4.5" fill="#FFFDF9" stroke="#E6B84C" strokeWidth="1.6" />
              {/* Colorful macarons & strawberry cake */}
              <ellipse cx="468" cy="393" rx="6" ry="3.5" fill="#F29BB0" />
              <ellipse cx="492" cy="393" rx="6" ry="3.5" fill="#8CD4A4" />
              <ellipse cx="472" cy="375" rx="5.5" ry="3" fill="#FCE08A" />
              <ellipse cx="488" cy="375" rx="5.5" ry="3" fill="#B89AE8" />
              <circle cx="480" cy="356" r="4.5" fill="#E85A6B" />
              {/* Rose Teapot & Cups */}
              <ellipse cx="430" cy="392" rx="14" ry="11" fill="#F7B2C8" stroke="#C76985" strokeWidth="1.8" />
              <circle cx="430" cy="380" r="3" fill="#FCE08A" />
              <rect x="524" y="392" width="15" height="10" rx="3" fill="#FFFDF9" stroke="#E08AA3" strokeWidth="1.6" />
              <path d="M430 374 Q426 363 432 354" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.72" />
            </g>
          )}
        </svg>

        {/* ── Live Hero Paper Doll (Left of Tea Table) ─────────────────────── */}
        <div
          className="pointer-events-none absolute bottom-[12%] left-[24%] z-10 w-[16.5%] max-w-[155px]"
          aria-label="你的浮岛冒险家角色"
        >
          <HeroPaperDoll rpg={rpg} size={150} showMedal={false} className="h-auto w-full" />
        </div>

        {/* ── Live Active Companion Pet (Near Bookshelf / Rug) ─────────────── */}
        <div
          className="pointer-events-none absolute bottom-[11%] left-[12.5%] z-10 w-[8.2%] max-w-[74px]"
          aria-label={`跟随伙伴宠物：${activePet.name}`}
        >
          <PetAvatar
            pet={activePet}
            size={74}
            stage={getPetStageForXp(rpg.petGrowth?.[activePet.id]?.xp ?? 0)}
            className="h-auto w-full"
          />
        </div>

        {/* ── Purified Mist Sprite Fireflies Twinkling Near Window ─────────── */}
        {(rpg.mistPurification?.purifiedTotal ?? 0) > 0 && (
          <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
            {[
              { left: '38%', top: '24%', delay: '0s' },
              { left: '46%', top: '18%', delay: '0.6s' },
              { left: '54%', top: '26%', delay: '1.1s' },
              { left: '61%', top: '20%', delay: '0.3s' },
              { left: '42%', top: '34%', delay: '1.4s' },
              { left: '58%', top: '33%', delay: '0.9s' },
              { left: '32%', top: '28%', delay: '1.7s' },
              { left: '66%', top: '28%', delay: '0.4s' },
            ]
              .slice(0, Math.min(8, rpg.mistPurification?.purifiedTotal ?? 0))
              .map((pos, idx) => (
                <span
                  key={idx}
                  className="animate-float-gentle absolute h-2.5 w-2.5 rounded-full bg-[#FEF08A] shadow-[0_0_12px_4px_rgba(250,204,21,0.75)]"
                  style={{ left: pos.left, top: pos.top, animationDelay: pos.delay }}
                />
              ))}
          </div>
        )}

        {/* ── Invited Partner Avatar (Right of Tea Table) ──────────────────── */}
        <div className="pointer-events-none absolute bottom-[13%] right-[23.5%] z-10 w-[13.5%] max-w-[126px]">
          <PartnerChibiAvatar partnerId={invitedPartnerId} />
          {!photoMode && (
            <div className="mt-0.5 text-center">
              <span className="inline-block rounded-md bg-white/90 px-2 py-0.5 text-[11px] font-bold text-[#1D2E25] shadow-xs">
                {partner.name} · {partner.enName}
              </span>
            </div>
          )}
        </div>

        {/* ── Partner Warm Speech Bubble (Hidden when decorating/viewing shelf or in photo mode) ── */}
        {partnerSpeech && !photoMode && !hideSpeechBubble && (
          <div className="pointer-events-none absolute right-[4%] top-[6%] z-20 max-w-[54%] rounded-xl border border-[#DCE5DA] bg-white/95 px-2.5 py-1.5 shadow-md backdrop-blur-xs sm:right-[6%] sm:top-[8%] sm:max-w-[42%] sm:rounded-2xl sm:px-3.5 sm:py-2.5">
            <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-[#1F8A5B] sm:text-[11px]">
              <span>{partner.name} ({partner.enName})</span>
              {partnerMood && <span className="hidden font-medium text-[#7A6B5D] sm:inline">{partnerMood}</span>}
            </div>
            <p className="mt-0.5 line-clamp-3 text-[11px] font-semibold leading-snug text-[#1D2E25] sm:mt-1 sm:text-xs">
              {partnerSpeech}
            </p>
          </div>
        )}

        {/* ── Interactive Slot Hotspots (Hidden in Photo Mode) ─────────────── */}
        {!photoMode && onSelectSlot && (
          <>
            <button
              type="button"
              onClick={() => onSelectSlot('bookshelf')}
              className={`${slotButtonClass('bookshelf')} left-[6%] top-[24%] h-[46%] w-[16%]`}
              title={`点击布置：${TREEHOUSE_SLOT_META.bookshelf.label}`}
            >
              <span className="absolute -top-2.5 left-2 rounded-md bg-[#1D2E25]/82 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                {TREEHOUSE_SLOT_META.bookshelf.label}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectSlot('window_decor')}
              className={`${slotButtonClass('window_decor')} left-[34%] top-[18%] h-[36%] w-[32%]`}
              title={`点击布置：${TREEHOUSE_SLOT_META.window_decor.label}`}
            >
              <span className="absolute -top-2.5 left-2 rounded-md bg-[#1D2E25]/82 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                {TREEHOUSE_SLOT_META.window_decor.label}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectSlot('trophy_shelf')}
              className={`${slotButtonClass('trophy_shelf')} right-[6%] top-[25%] h-[28%] w-[18%]`}
              title={`点击布置：${TREEHOUSE_SLOT_META.trophy_shelf.label}`}
            >
              <span className="absolute -top-2.5 right-2 rounded-md bg-[#1D2E25]/82 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                {TREEHOUSE_SLOT_META.trophy_shelf.label}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectSlot('music_box')}
              className={`${slotButtonClass('music_box')} right-[8%] top-[54%] h-[24%] w-[14%]`}
              title={`点击布置：${TREEHOUSE_SLOT_META.music_box.label}`}
            >
              <span className="absolute -top-2.5 right-1 rounded-md bg-[#1D2E25]/82 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                {TREEHOUSE_SLOT_META.music_box.label}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectSlot('tea_table')}
              className={`${slotButtonClass('tea_table')} left-[39%] top-[63%] h-[24%] w-[22%]`}
              title={`点击布置：${TREEHOUSE_SLOT_META.tea_table.label}`}
            >
              <span className="absolute -top-2.5 left-2 rounded-md bg-[#1D2E25]/82 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                {TREEHOUSE_SLOT_META.tea_table.label}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectSlot('rug')}
              className={`${slotButtonClass('rug')} bottom-[3%] left-[28%] h-[15%] w-[44%]`}
              title={`点击布置：${TREEHOUSE_SLOT_META.rug.label}`}
            >
              <span className="absolute -top-2.5 left-3 rounded-md bg-[#1D2E25]/82 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
                {TREEHOUSE_SLOT_META.rug.label}
              </span>
            </button>
          </>
        )}

        {/* Photo-mode gentle watermark */}
        {photoMode && (
          <div className="pointer-events-none absolute bottom-3 right-4 rounded-lg bg-[#1D2E25]/65 px-2.5 py-1 text-[11px] font-semibold text-white/95 backdrop-blur-xs">
            枫语浮岛 · {theme.name}
          </div>
        )}
      </div>
    </div>
  );
}
