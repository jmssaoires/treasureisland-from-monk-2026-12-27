import { useId, useState } from 'react';
import type {
  ConsumableKey,
  CraftMaterialKey,
  EquipmentTemplate,
  ItemRarity,
  TreehouseFurnitureDef,
} from '../types';
import heroFloatingIslandImg from '../assets/images/hero_floating_island_1798363944310.jpg';
import atelierDressingStudioImg from '../assets/images/atelier_dressing_studio_1798363941146.jpg';
import adventureShopBannerImg from '../assets/images/adventure_shop_banner_1798363942575.jpg';
import victoryTreasureGladeImg from '../assets/images/victory_treasure_glade_1798363945566.jpg';

/* ── Generated Storybook Scenic Art Assets (Bundled by Vite) ──────────────── */

export const SCENIC_ART = {
  heroFloatingIsland: heroFloatingIslandImg,
  atelierDressingStudio: atelierDressingStudioImg,
  adventureShopBanner: adventureShopBannerImg,
  victoryTreasureGlade: victoryTreasureGladeImg,
} as const;

export function ScenicBackdropImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

/* ── Rarity Frame Palette ─────────────────────────────────────────────────── */

const RARITY_FRAME: Record<
  ItemRarity,
  {
    bgTop: string;
    bgBottom: string;
    borderOuter: string;
    borderInner: string;
    glow: string;
    sparkle: string;
  }
> = {
  common: {
    bgTop: '#FCFDFB',
    bgBottom: '#EDF3EC',
    borderOuter: '#C6D4C4',
    borderInner: '#FFFFFF',
    glow: '#8AA896',
    sparkle: '#9CB3A4',
  },
  rare: {
    bgTop: '#F4F8FF',
    bgBottom: '#DCE9FC',
    borderOuter: '#6A98D9',
    borderInner: '#EEF5FF',
    glow: '#4B82D1',
    sparkle: '#7FB2F5',
  },
  epic: {
    bgTop: '#FAF5FF',
    bgBottom: '#EAE0FA',
    borderOuter: '#9B6FD1',
    borderInner: '#F6EEFF',
    glow: '#8B54C9',
    sparkle: '#C69CF2',
  },
  legendary: {
    bgTop: '#FFFDF2',
    bgBottom: '#FCE8B6',
    borderOuter: '#D9931E',
    borderInner: '#FFF8DF',
    glow: '#E8A52A',
    sparkle: '#FFE17D',
  },
};

/* ── 1. Bespoke Illustrated Equipment Icon ────────────────────────────────── */

interface EquipmentIconProps {
  template: EquipmentTemplate;
  stars?: number;
  size?: number;
  showFrame?: boolean;
  className?: string;
}

export function EquipmentIcon({
  template,
  stars = 0,
  size = 56,
  showFrame = true,
  className = '',
}: EquipmentIconProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const frame = RARITY_FRAME[template.rarity];
  const p = template.primaryColor;
  const a = template.accentColor;

  const renderArtwork = () => {
    switch (template.visual) {
      /* ── WEAPONS ──────────────────────────────────────────────────────── */
      case 'wooden_sword':
        return (
          <g>
            {/* Blade */}
            <path
              d="M46 14 L50 18 L27 41 L23 37 Z"
              fill={p}
              stroke={a}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path d="M46 16 L26 36" stroke="#F4D8B0" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
            {/* Crossguard */}
            <path d="M18 33 L31 46 L28 49 L15 36 Z" fill={a} stroke="#4A2D12" strokeWidth="1.2" />
            {/* Hilt & Pommel */}
            <path d="M21 43 L14 50" stroke="#6E441E" strokeWidth="4.4" strokeLinecap="round" />
            <circle cx="13" cy="51" r="2.8" fill="#E8B86B" stroke="#6E441E" strokeWidth="1.2" />
          </g>
        );

      case 'maple_blade':
        return (
          <g>
            {/* Glowing aura behind blade */}
            <path d="M49 11 L53 15 L28 42 L22 36 Z" fill={p} opacity="0.22" />
            {/* Crimson metallic blade */}
            <path
              d="M48 12 L51 15 L48 21 L27 42 L22 37 L43 16 Z"
              fill={`url(#eq-g-${uid})`}
              stroke={a}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path d="M46 16 L26 36" stroke="#FFE4C4" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
            {/* Maple-wing crossguard */}
            <path
              d="M17 31 Q24 34 26 38 Q30 40 33 47 L28 48 Q24 44 16 36 Z"
              fill="#F5C453"
              stroke="#8A4B12"
              strokeWidth="1.3"
            />
            <circle cx="24.5" cy="39.5" r="2.4" fill="#D94532" stroke="#FFF2C6" strokeWidth="0.9" />
            <path d="M21 43 L14 50" stroke={a} strokeWidth="4.2" strokeLinecap="round" />
            <circle cx="13" cy="51" r="3" fill="#F5C453" stroke="#8A4B12" strokeWidth="1.2" />
          </g>
        );

      case 'holy_greatsword':
        return (
          <g>
            <path d="M51 9 L55 13 L29 44 L20 35 Z" fill="#F7D560" opacity="0.28" />
            {/* Broad golden greatsword blade */}
            <path
              d="M50 10 L53 13 L49 23 L29 43 L21 35 L41 15 Z"
              fill={`url(#eq-g-${uid})`}
              stroke={a}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Inner fuller */}
            <path d="M47 15 L27 35" stroke="#FFF9D8" strokeWidth="2.4" strokeLinecap="round" />
            {/* Winged golden guard */}
            <path
              d="M14 29 L23 34 L30 41 L35 50 L29 48 L22 42 L16 35 Z"
              fill="#FFE07D"
              stroke="#8F4D12"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <polygon points="25,36 28,39 25,42 22,39" fill="#52C4B8" stroke="#FFF" strokeWidth="0.8" />
            <path d="M21 43 L14 50" stroke="#7A3C12" strokeWidth="4.6" strokeLinecap="round" />
            <circle cx="13" cy="51" r="3.4" fill="#FFE07D" stroke="#8F4D12" strokeWidth="1.3" />
          </g>
        );

      case 'oak_staff':
      case 'star_wand':
        return (
          <g>
            {/* Staff shaft */}
            <path d="M16 50 L41 25" stroke="#7E522B" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M17 49 L40 26" stroke="#B6804A" strokeWidth="1.8" strokeLinecap="round" />
            {/* Gold collar */}
            <path d="M35 24 L42 31" stroke="#F4C542" strokeWidth="3.2" strokeLinecap="round" />
            {/* Glowing star gem */}
            <circle cx="44" cy="20" r="10.5" fill={p} opacity="0.22" />
            <polygon
              points="44,9 46.8,16.2 54.5,16.8 48.6,21.6 50.4,29.2 44,25 37.6,29.2 39.4,21.6 33.5,16.8 41.2,16.2"
              fill={a}
              stroke="#A37214"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <circle cx="44" cy="20" r="3.2" fill="#FFFDF5" opacity="0.9" />
          </g>
        );

      case 'celestial_staff':
        return (
          <g>
            {/* Ethereal halo */}
            <circle cx="43" cy="19" r="12" fill={a} opacity="0.28" />
            <circle cx="43" cy="19" r="8.5" fill="none" stroke={a} strokeWidth="1.2" strokeDasharray="2.5 2.5" />
            {/* Astral shaft */}
            <path d="M15 51 L38 28" stroke={p} strokeWidth="4.8" strokeLinecap="round" />
            <path d="M16 50 L37 29" stroke="#B2C0FF" strokeWidth="1.6" strokeLinecap="round" />
            {/* Crescent cradle */}
            <path
              d="M35 15 A9.5 9.5 0 1 0 49 27 A7.5 7.5 0 1 1 35 15 Z"
              fill={a}
              stroke="#9C7114"
              strokeWidth="1.2"
            />
            {/* Inner moon pearl */}
            <circle cx="44" cy="18" r="4.8" fill={`url(#eq-g-${uid})`} stroke="#FFF8DC" strokeWidth="1.4" />
            <circle cx="42.5" cy="16.5" r="1.5" fill="#FFFFFF" />
          </g>
        );

      case 'short_bow':
      case 'wind_bow':
        return (
          <g>
            {/* Bowstring */}
            <line x1="20" y1="13" x2="48" y2="41" stroke="#EAE4D3" strokeWidth="1.4" />
            {/* Curved wooden/emerald bow limbs */}
            <path
              d="M20 13 C12 24, 14 38, 22 45 C28 50, 39 50, 48 41"
              fill="none"
              stroke={a}
              strokeWidth="5.4"
              strokeLinecap="round"
            />
            <path
              d="M20 13 C12 24, 14 38, 22 45 C28 50, 39 50, 48 41"
              fill="none"
              stroke={p}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            {/* Arrow nocked */}
            <line x1="20" y1="44" x2="46" y2="18" stroke="#6E441E" strokeWidth="2.2" strokeLinecap="round" />
            <polygon points="48,16 40,18 46,24" fill={p} stroke="#1B5C3B" strokeWidth="1" />
            <path d="M18 46 L23 45 L20 42 Z" fill="#F4C542" />
          </g>
        );

      case 'phoenix_bow':
        return (
          <g>
            {/* Fiery glow */}
            <circle cx="32" cy="32" r="16" fill={p} opacity="0.16" />
            <line x1="18" y1="13" x2="49" y2="44" stroke="#FFF2C6" strokeWidth="1.5" />
            {/* Flame-winged bow */}
            <path
              d="M18 13 C10 24, 12 39, 21 47 C29 52, 41 51, 49 44"
              fill="none"
              stroke="#8F3412"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M18 13 C10 24, 12 39, 21 47 C29 52, 41 51, 49 44"
              fill="none"
              stroke={`url(#eq-g-${uid})`}
              strokeWidth="3.4"
              strokeLinecap="round"
            />
            {/* Sunburst arrow */}
            <line x1="18" y1="45" x2="47" y2="16" stroke="#FCE08B" strokeWidth="2.4" strokeLinecap="round" />
            <polygon points="50,13 41,16 47,22" fill="#FFF3B0" stroke="#C94A1E" strokeWidth="1.2" />
            <path d="M15 47 L22 46 L18 42 Z" fill="#F57A32" />
          </g>
        );

      case 'iron_dagger':
      case 'maple_claws':
        return (
          <g>
            {/* Gauntlet wrist cuff */}
            <rect
              x="14"
              y="32"
              width="19"
              height="16"
              rx="5"
              transform="rotate(-15 23 40)"
              fill={p}
              stroke="#462259"
              strokeWidth="1.6"
            />
            <circle cx="24" cy="40" r="3" fill={a} stroke="#FFF" strokeWidth="0.9" />
            {/* Triple razor claws */}
            <path d="M24 30 L39 14 L34 27 Z" fill="#F4F6FA" stroke="#53426B" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M30 33 L48 18 L40 31 Z" fill="#FFFFFF" stroke="#53426B" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M34 38 L50 28 L42 38 Z" fill="#E6EBF5" stroke="#53426B" strokeWidth="1.3" strokeLinejoin="round" />
          </g>
        );

      case 'shadow_fang':
        return (
          <g>
            {/* Frost aura */}
            <circle cx="32" cy="30" r="16" fill={p} opacity="0.2" />
            {/* Twin crossed ice-fang daggers */}
            <path
              d="M18 14 C25 18, 36 30, 44 43 L40 46 C31 35, 22 25, 16 17 Z"
              fill={a}
              stroke={p}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M46 14 C39 18, 28 30, 20 43 L24 46 C33 35, 42 25, 48 17 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#1C5D78"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Hilts */}
            <path d="M16 42 L25 49" stroke="#234861" strokeWidth="3.5" strokeLinecap="round" />
            <path d="M48 42 L39 49" stroke="#234861" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="32" cy="31" r="2.6" fill="#FFFFFF" opacity="0.95" />
          </g>
        );

      /* ── HATS ─────────────────────────────────────────────────────────── */
      case 'leaf_cap':
        return (
          <g>
            <ellipse cx="32" cy="40" rx="19" ry="6.5" fill={a} />
            <path
              d="M15 38 C15 21, 49 21, 49 38 Z"
              fill={`url(#eq-g-${uid})`}
              stroke={a}
              strokeWidth="1.6"
            />
            {/* Sprout leaf on top */}
            <path d="M32 23 C33 14, 42 12, 43 18 C39 22, 34 22, 32 23 Z" fill="#82D478" stroke="#2C693B" strokeWidth="1.2" />
            <path d="M32 23 C30 15, 23 14, 24 19 C27 22, 30 22, 32 23 Z" fill="#63BA60" stroke="#2C693B" strokeWidth="1.2" />
            {/* Highlight */}
            <path d="M22 30 Q28 26 36 28" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.5" />
          </g>
        );

      case 'mushroom_hat':
        return (
          <g>
            {/* Cream underside */}
            <ellipse cx="32" cy="42" rx="19" ry="7" fill={a} stroke="#B8763C" strokeWidth="1.4" />
            {/* Iconic Orange Mushroom Dome */}
            <path
              d="M11 40 C11 18, 53 18, 53 40 C44 44, 20 44, 11 40 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#9C4918"
              strokeWidth="1.6"
            />
            {/* Cute cream spots */}
            <circle cx="22" cy="31" r="4.2" fill={a} opacity="0.95" />
            <circle cx="35" cy="25" r="4.8" fill={a} opacity="0.95" />
            <circle cx="44" cy="34" r="3.4" fill={a} opacity="0.95" />
            <path d="M20 24 Q26 20 31 21" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity="0.55" />
          </g>
        );

      case 'wizard_hat':
        return (
          <g>
            {/* Wide brim */}
            <ellipse cx="32" cy="44" rx="22" ry="6.5" fill={p} stroke="#283166" strokeWidth="1.5" />
            {/* Pointed curved cone */}
            <path
              d="M17 42 L29 12 C31 10, 36 12, 38 17 L46 42 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#283166"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Golden ribbon band & buckle */}
            <path d="M18 39 Q32 43 45 39" fill="none" stroke={a} strokeWidth="3.6" strokeLinecap="round" />
            <polygon points="32,23 33.4,26.6 37,27 34.2,29.3 35,33 32,31 29,33 29.8,29.3 27,27 30.6,26.6" fill={a} />
          </g>
        );

      case 'ranger_feather':
        return (
          <g>
            {/* Brim & cap */}
            <path d="M12 42 Q32 48 52 40 Q32 34 12 42 Z" fill="#8C3650" />
            <path
              d="M16 40 C18 24, 42 22, 47 38 Q32 43 16 40 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#8C3650"
              strokeWidth="1.5"
            />
            <path d="M17 37 Q32 41 46 36" fill="none" stroke={a} strokeWidth="2.8" />
            {/* Plume feather */}
            <path
              d="M39 30 C44 19, 51 12, 53 14 C53 21, 47 29, 41 34 Z"
              fill={a}
              stroke="#C96080"
              strokeWidth="1.2"
            />
            <path d="M40 31 L50 17" stroke="#E086A2" strokeWidth="1.1" strokeLinecap="round" />
          </g>
        );

      case 'bamboo_hat':
        return (
          <g>
            {/* Wide conical bamboo kasa */}
            <path
              d="M8 41 L32 18 L56 41 Q32 47 8 41 Z"
              fill={`url(#eq-g-${uid})`}
              stroke={a}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Woven ribs */}
            <line x1="32" y1="18" x2="20" y2="42" stroke={a} strokeWidth="1" opacity="0.5" />
            <line x1="32" y1="18" x2="32" y2="44" stroke={a} strokeWidth="1" opacity="0.5" />
            <line x1="32" y1="18" x2="44" y2="42" stroke={a} strokeWidth="1" opacity="0.5" />
            <path d="M15 35 Q32 40 49 35" fill="none" stroke="#E5F2D8" strokeWidth="1.3" opacity="0.7" />
            <circle cx="32" cy="18" r="2.8" fill={a} />
          </g>
        );

      case 'crown_circlet':
        return (
          <g>
            <circle cx="32" cy="30" r="15" fill={p} opacity="0.2" />
            {/* Royal crown body */}
            <path
              d="M14 42 L11 23 L22 31 L32 16 L42 31 L53 23 L50 42 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#8F5C10"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Gems */}
            <circle cx="32" cy="34" r="3.4" fill="#52C4E8" stroke="#FFF9D6" strokeWidth="1.2" />
            <circle cx="21" cy="36" r="2.2" fill="#E8628A" stroke="#FFF9D6" strokeWidth="0.9" />
            <circle cx="43" cy="36" r="2.2" fill="#E8628A" stroke="#FFF9D6" strokeWidth="0.9" />
            <circle cx="32" cy="15" r="2.4" fill={a} stroke="#B57A16" strokeWidth="1" />
          </g>
        );

      /* ── OUTFITS ──────────────────────────────────────────────────────── */
      case 'novice_tunic':
        return (
          <g>
            <path
              d="M22 16 L12 24 L17 31 L21 28 L20 48 L44 48 L43 28 L47 31 L52 24 L42 16 Q32 21 22 16 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#145A3A"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Collar & belt */}
            <path d="M24 17 L32 24 L40 17" fill="none" stroke={a} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <rect x="20.5" y="36" width="23" height="3.8" rx="1.4" fill="#8C5B2B" />
            <rect x="29.5" y="35.3" width="5" height="5.2" rx="1" fill="#F4C542" />
          </g>
        );

      case 'knight_armor':
        return (
          <g>
            {/* Pauldrons */}
            <ellipse cx="16" cy="24" rx="7" ry="5.5" fill={a} stroke="#7A3222" strokeWidth="1.4" />
            <ellipse cx="48" cy="24" rx="7" ry="5.5" fill={a} stroke="#7A3222" strokeWidth="1.4" />
            {/* Breastplate */}
            <path
              d="M21 17 L43 17 L45 36 L39 48 L25 48 L19 36 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#7A2E1E"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Emblem & trim */}
            <polygon points="32,23 36.5,29 32,35 27.5,29" fill={a} stroke="#FFF8DC" strokeWidth="1" />
            <line x1="21" y1="38" x2="43" y2="38" stroke={a} strokeWidth="2.5" />
          </g>
        );

      case 'sage_robe':
        return (
          <g>
            <path
              d="M23 15 L12 25 L16 32 L21 29 L17 49 L47 49 L43 29 L48 32 L52 25 L41 15 Q32 20 23 15 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#26326E"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Gold center stole */}
            <path d="M29 19 L35 19 L36 49 L28 49 Z" fill={a} opacity="0.9" />
            <circle cx="32" cy="28" r="2.6" fill={p} />
            <path d="M18 46 L46 46" stroke={a} strokeWidth="2" />
          </g>
        );

      case 'ranger_vest':
        return (
          <g>
            {/* Under-shirt sleeves */}
            <path d="M22 17 L12 24 L16 31 L22 27 Z" fill={a} stroke="#8C5318" strokeWidth="1.3" />
            <path d="M42 17 L52 24 L48 31 L42 27 Z" fill={a} stroke="#8C5318" strokeWidth="1.3" />
            {/* Leather vest */}
            <path
              d="M21 16 L43 16 L44 47 L33 44 L31 44 L20 47 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#7D4812"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Cross strap */}
            <line x1="22" y1="18" x2="43" y2="39" stroke="#F4D28A" strokeWidth="2.6" />
            <rect x="20.5" y="36" width="23" height="3.5" rx="1.2" fill="#6E3C12" />
          </g>
        );

      case 'shadow_garb':
        return (
          <g>
            <path
              d="M22 16 L12 23 L16 30 L21 27 L19 48 L45 48 L43 27 L48 30 L52 23 L42 16 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#3A204E"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Flowing scarf collar */}
            <path d="M21 17 Q32 25 43 17 Q32 29 21 17 Z" fill={a} stroke="#4C2B66" strokeWidth="1.1" />
            <path d="M36 22 L44 35 L39 36 L33 23 Z" fill={a} opacity="0.92" />
            <line x1="20" y1="37" x2="44" y2="37" stroke={a} strokeWidth="2.4" />
          </g>
        );

      /* ── CAPES ────────────────────────────────────────────────────────── */
      case 'cloth_cape':
      case 'maple_cape':
        return (
          <g>
            <path
              d="M23 16 L41 16 L50 47 Q39 43 32 48 Q25 43 14 47 Z"
              fill={`url(#eq-g-${uid})`}
              stroke={a}
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Clasp */}
            <path d="M21 17 Q32 23 43 17" fill="none" stroke={a} strokeWidth="3" strokeLinecap="round" />
            <circle cx="32" cy="19.5" r="3.4" fill="#F5C453" stroke="#7A4B12" strokeWidth="1.2" />
            {template.visual === 'maple_cape' && (
              <polygon points="32,27 34,32 39,32 35,35 36.5,40 32,37 27.5,40 29,35 25,32 30,32" fill="#FFE082" opacity="0.9" />
            )}
          </g>
        );

      case 'star_mantle':
        return (
          <g>
            <path
              d="M22 15 L42 15 L52 48 Q40 43 32 49 Q24 43 12 48 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#26346E"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            {/* Starry embroidery */}
            <path d="M21 17 Q32 23 43 17" fill="none" stroke={a} strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="32" cy="20" r="3" fill={a} />
            <polygon points="32,27 33.4,30.6 37,31 34.2,33.3 35,37 32,35 29,37 29.8,33.3 27,31 30.6,30.6" fill={a} />
            <circle cx="23" cy="39" r="1.6" fill="#FFFFFF" />
            <circle cx="41" cy="38" r="1.8" fill="#FFFFFF" />
            <circle cx="36" cy="43" r="1.3" fill={a} />
          </g>
        );

      case 'dragon_wings':
        return (
          <g>
            <circle cx="32" cy="31" r="18" fill={p} opacity="0.2" />
            {/* Left golden dragon wing */}
            <path
              d="M31 32 C24 18, 12 13, 9 20 C8 26, 13 30, 11 36 C16 37, 20 35, 19 42 C24 41, 28 38, 31 35 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#8F5A10"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Right golden dragon wing */}
            <path
              d="M33 32 C40 18, 52 13, 55 20 C56 26, 51 30, 53 36 C48 37, 44 35, 45 42 C40 41, 36 38, 33 35 Z"
              fill={`url(#eq-g-${uid})`}
              stroke="#8F5A10"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Center crest */}
            <polygon points="32,25 36,32 32,39 28,32" fill={a} stroke="#8F5A10" strokeWidth="1.3" />
          </g>
        );
    }
  };

  return (
    <div
      className={`relative inline-flex shrink-0 select-none items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={frame.bgTop} />
            <stop offset="100%" stopColor={frame.bgBottom} />
          </linearGradient>
          <radialGradient id={`glow-${uid}`} cx="50%" cy="46%" r="48%">
            <stop offset="0%" stopColor={frame.glow} stopOpacity="0.28" />
            <stop offset="100%" stopColor={frame.glow} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`eq-g-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={p} />
            <stop offset="65%" stopColor={p} />
            <stop offset="100%" stopColor={a} />
          </linearGradient>
        </defs>

        {showFrame && (
          <>
            <rect
              x="2"
              y="2"
              width="60"
              height="60"
              rx="15"
              fill={`url(#bg-${uid})`}
              stroke={frame.borderOuter}
              strokeWidth="2.2"
            />
            <rect
              x="4.5"
              y="4.5"
              width="55"
              height="55"
              rx="12.5"
              fill="none"
              stroke={frame.borderInner}
              strokeWidth="1.2"
              opacity="0.9"
            />
            <circle cx="32" cy="31" r="24" fill={`url(#glow-${uid})`} />
            {/* Subtle top glass reflection */}
            <path
              d="M12 8 H52 Q56 8 56 12 V17 Q32 23 8 17 V12 Q8 8 12 8 Z"
              fill="#FFFFFF"
              opacity="0.35"
            />
            {/* Corner sparkles for Epic / Legendary */}
            {(template.rarity === 'epic' || template.rarity === 'legendary') && (
              <>
                <circle cx="13" cy="13" r="1.7" fill={frame.sparkle} />
                <circle cx="51" cy="50" r="1.4" fill={frame.sparkle} />
              </>
            )}
          </>
        )}

        {renderArtwork()}
      </svg>

      {stars > 0 && (
        <span className="pointer-events-none absolute -right-1 -top-1 rounded-md border border-[#F5CF76] bg-[#FFF5D6] px-1 py-0.5 text-[9px] font-extrabold leading-none text-[#A3620C] shadow-2xs tabular-nums">
          ★{stars}
        </span>
      )}
    </div>
  );
}

/* ── 2. Bespoke Illustrated Consumable Icon ───────────────────────────────── */

export function ConsumableIcon({
  consumableKey,
  size = 48,
  className = '',
}: {
  consumableKey: ConsumableKey;
  size?: number;
  className?: string;
}) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');

  const frameMap: Record<ConsumableKey, { top: string; bot: string; border: string }> = {
    hpPotion: { top: '#FFF5F4', bot: '#FDE2DE', border: '#E49B91' },
    mpPotion: { top: '#F3F7FF', bot: '#DBE7FE', border: '#87A7E0' },
    expCharm: { top: '#F2FBF5', bot: '#D7F1DF', border: '#7DC49A' },
    starScroll: { top: '#FFFBF0', bot: '#FCECC2', border: '#DFB054' },
    shieldScroll: { top: '#FFF9F0', bot: '#FCE6C7', border: '#E0A65E' },
    resetScroll: { top: '#FAF4FF', bot: '#EAE0FA', border: '#B28AD9' },
    potentialCube: { top: '#F8F2FF', bot: '#E5D4FA', border: '#9E6CD6' },
    petBiscuit: { top: '#FFF9EE', bot: '#FDE6C4', border: '#E09A4C' },
  };
  const f = frameMap[consumableKey];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={`cbg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={f.top} />
          <stop offset="100%" stopColor={f.bot} />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#cbg-${uid})`} stroke={f.border} strokeWidth="2" />
      <rect x="4.5" y="4.5" width="55" height="55" rx="12.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.85" />

      {(consumableKey === 'hpPotion' || consumableKey === 'mpPotion') && (
        <g>
          {/* Cork */}
          <rect x="27" y="10" width="10" height="7" rx="2" fill="#C98A54" stroke="#7A4B22" strokeWidth="1.4" />
          {/* Flask neck */}
          <rect x="25" y="16" width="14" height="6" rx="2.5" fill="#F2F8FC" stroke="#7D96A8" strokeWidth="1.4" />
          {/* Round glass body */}
          <circle cx="32" cy="38" r="15.5" fill="#FFFFFF" stroke="#7D96A8" strokeWidth="1.6" />
          {/* Liquid fill */}
          <path
            d="M18.5 36 Q25 32 32 36 Q39 40 45.5 36 A14 14 0 1 1 18.5 36 Z"
            fill={consumableKey === 'hpPotion' ? '#E54E42' : '#3C7CE0'}
          />
          <path
            d="M19.5 37 Q26 33.5 32 37 Q38 40.5 44.5 37"
            fill="none"
            stroke={consumableKey === 'hpPotion' ? '#FF9C94' : '#96C5FF'}
            strokeWidth="2"
          />
          {/* Specular glass reflection & bubbles */}
          <path d="M23 28 Q20 33 21 40" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" opacity="0.8" />
          <circle cx="37" cy="43" r="2.2" fill="#FFFFFF" opacity="0.65" />
          <circle cx="29" cy="45" r="1.4" fill="#FFFFFF" opacity="0.55" />
        </g>
      )}

      {consumableKey === 'expCharm' && (
        <g>
          {/* Radiant golden maple leaf candy */}
          <circle cx="32" cy="33" r="18" fill="#52C482" opacity="0.2" />
          <path
            d="M32 13 L36 24 L46 21 L41 31 L50 37 L38 39 L39 47 L32 42 L25 47 L26 39 L14 37 L23 31 L18 21 L28 24 Z"
            fill="#F4B738"
            stroke="#9C6210"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <line x1="32" y1="42" x2="32" y2="52" stroke="#9C6210" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M32 18 L34 25 L32 34" fill="none" stroke="#FFF8D2" strokeWidth="1.6" strokeLinecap="round" opacity="0.8" />
          <circle cx="46" cy="16" r="2.2" fill="#2FA66A" />
          <circle cx="17" cy="17" r="1.6" fill="#F4B738" />
        </g>
      )}

      {consumableKey === 'starScroll' && (
        <g>
          {/* Parchment scroll */}
          <rect x="16" y="15" width="32" height="34" rx="4" fill="#FFF7DF" stroke="#A67428" strokeWidth="1.6" />
          <rect x="13" y="13" width="38" height="6" rx="3" fill="#E3AF4F" stroke="#8C5914" strokeWidth="1.4" />
          <rect x="13" y="45" width="38" height="6" rx="3" fill="#E3AF4F" stroke="#8C5914" strokeWidth="1.4" />
          {/* Golden Star emblem */}
          <polygon
            points="32,22 34.8,28.2 41.5,28.8 36.4,33.2 38,39.8 32,36.2 26,39.8 27.6,33.2 22.5,28.8 29.2,28.2"
            fill="#F2B42C"
            stroke="#9E620C"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <circle cx="32" cy="31.5" r="2" fill="#FFFDF5" />
        </g>
      )}

      {consumableKey === 'shieldScroll' && (
        <g>
          <rect x="16" y="15" width="32" height="34" rx="4" fill="#FFF4E4" stroke="#A86526" strokeWidth="1.6" />
          <rect x="13" y="13" width="38" height="6" rx="3" fill="#D98A3C" stroke="#854B14" strokeWidth="1.4" />
          <rect x="13" y="45" width="38" height="6" rx="3" fill="#D98A3C" stroke="#854B14" strokeWidth="1.4" />
          {/* Aegis shield crest */}
          <path
            d="M32 22 L41 25.5 V33 C41 37.8 36.8 41.2 32 43 C27.2 41.2 23 37.8 23 33 V25.5 Z"
            fill="#F2A438"
            stroke="#8C4810"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M32 25 V40" stroke="#FFF4D6" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M26 31 H38" stroke="#FFF4D6" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {consumableKey === 'resetScroll' && (
        <g>
          <rect x="16" y="15" width="32" height="34" rx="4" fill="#F9F2FF" stroke="#784CA3" strokeWidth="1.6" />
          <rect x="13" y="13" width="38" height="6" rx="3" fill="#A172D4" stroke="#5A3382" strokeWidth="1.4" />
          <rect x="13" y="45" width="38" height="6" rx="3" fill="#A172D4" stroke="#5A3382" strokeWidth="1.4" />
          {/* Circular arcane reset swirl */}
          <path
            d="M39 29 A8 8 0 1 0 38 36"
            fill="none"
            stroke="#7B47A8"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <polygon points="41,25 41,32 35,30" fill="#7B47A8" />
          <circle cx="32" cy="32" r="2.2" fill="#E39BFA" />
        </g>
      )}

      {consumableKey === 'potentialCube' && (
        <g>
          {/* Radiant lavender aura */}
          <circle cx="32" cy="32" r="20" fill="#9E63DB" opacity="0.22" />
          {/* Isometric Miracle Cube */}
          {/* Top face */}
          <polygon points="32,14 48,23 32,32 16,23" fill="#DEC4FF" stroke="#5F3294" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Left face */}
          <polygon points="16,23 32,32 32,50 16,41" fill="#8C52CC" stroke="#5F3294" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Right face */}
          <polygon points="48,23 32,32 32,50 48,41" fill="#A974E8" stroke="#5F3294" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Inner glowing runes */}
          <circle cx="32" cy="23" r="3" fill="#FFF8FF" opacity="0.9" />
          <circle cx="24" cy="36" r="2.2" fill="#7DF0F5" opacity="0.9" />
          <circle cx="40" cy="36" r="2.2" fill="#FFE082" opacity="0.95" />
          <circle cx="49" cy="15" r="1.8" fill="#FFE082" />
          <circle cx="14" cy="17" r="1.4" fill="#7DF0F5" />
        </g>
      )}

      {consumableKey === 'petBiscuit' && (
        <g>
          <circle cx="32" cy="33" r="19" fill="#F2AE4B" opacity="0.2" />
          {/* Star-shaped honey pet biscuit */}
          <path
            d="M32 13 L37 24 L49 25.5 L40 33.5 L42.5 46 L32 40 L21.5 46 L24 33.5 L15 25.5 L27 24 Z"
            fill="#F3B866"
            stroke="#9C5D1C"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M32 17 L35.8 25.5 L44.8 26.6 L38 32.8 L39.8 42 L32 37.6 L24.2 42 L26 32.8 L19.2 26.6 L28.2 25.5 Z"
            fill="#FCE2B1"
            opacity="0.72"
          />
          {/* Cute paw/sugar sprinkles */}
          <circle cx="32" cy="31" r="3" fill="#C97028" opacity="0.7" />
          <circle cx="28" cy="27.5" r="1.4" fill="#C97028" opacity="0.65" />
          <circle cx="36" cy="27.5" r="1.4" fill="#C97028" opacity="0.65" />
          <circle cx="32" cy="25.8" r="1.4" fill="#C97028" opacity="0.65" />
          <circle cx="46" cy="16" r="2" fill="#FFE082" />
          <circle cx="17" cy="18" r="1.5" fill="#F59BAE" />
        </g>
      )}
    </svg>
  );
}

/* ── 3. Bespoke Illustrated Craft Material Icon ───────────────────────────── */

export function MaterialIcon({
  materialKey,
  size = 40,
  className = '',
}: {
  materialKey: CraftMaterialKey;
  size?: number;
  className?: string;
}) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');

  const styles: Record<CraftMaterialKey, { bg1: string; bg2: string; border: string }> = {
    starRibbon: { bg1: '#FFF5F8', bg2: '#FDE0EA', border: '#E49EB5' },
    melodyCrystal: { bg1: '#F2F7FF', bg2: '#D9E8FE', border: '#84ACE2' },
    moonDew: { bg1: '#F9F3FF', bg2: '#E7DAFB', border: '#B28EDB' },
  };
  const s = styles[materialKey];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={`mbg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={s.bg1} />
          <stop offset="100%" stopColor={s.bg2} />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#mbg-${uid})`} stroke={s.border} strokeWidth="2" />
      <rect x="4.5" y="4.5" width="55" height="55" rx="12.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.85" />

      {materialKey === 'starRibbon' && (
        <g>
          {/* Flowing silk tails */}
          <path d="M29 33 C24 41, 18 46, 15 51 L23 48 L27 52 C28 45, 30 39, 31 35 Z" fill="#E47296" stroke="#9C3859" strokeWidth="1.3" />
          <path d="M35 33 C40 41, 46 46, 49 51 L41 48 L37 52 C36 45, 34 39, 33 35 Z" fill="#D45B82" stroke="#9C3859" strokeWidth="1.3" />
          {/* Bow loops */}
          <path d="M32 30 C21 15, 10 21, 14 32 C17 39, 25 36, 32 31 Z" fill="#F084A6" stroke="#9C3859" strokeWidth="1.4" />
          <path d="M32 30 C43 15, 54 21, 50 32 C47 39, 39 36, 32 31 Z" fill="#F084A6" stroke="#9C3859" strokeWidth="1.4" />
          {/* Center jewel */}
          <circle cx="32" cy="30.5" r="5" fill="#FFE082" stroke="#A6651A" strokeWidth="1.4" />
          <circle cx="30.5" cy="29" r="1.5" fill="#FFFFFF" />
        </g>
      )}

      {materialKey === 'melodyCrystal' && (
        <g>
          <circle cx="32" cy="32" r="17" fill="#5CA0F2" opacity="0.2" />
          {/* Faceted azure crystal */}
          <polygon points="32,10 47,26 42,50 22,50 17,26" fill="#4B8BE0" stroke="#245094" strokeWidth="1.5" strokeLinejoin="round" />
          <polygon points="32,10 47,26 32,33 17,26" fill="#8CC2FF" opacity="0.9" />
          <polygon points="32,33 47,26 42,50" fill="#3B72C4" opacity="0.8" />
          {/* Floating note glint */}
          <circle cx="30" cy="36" r="3" fill="#FFFDF5" />
          <path d="M33 36 V24 L40 22" fill="none" stroke="#FFFDF5" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {materialKey === 'moonDew' && (
        <g>
          <circle cx="32" cy="35" r="16" fill="#9E6CE0" opacity="0.2" />
          {/* Dewdrop crystal vial */}
          <path
            d="M32 12 C32 12, 47 28, 47 39 A15 15 0 0 1 17 39 C17 28, 32 12, 32 12 Z"
            fill="#9B6DD9"
            stroke="#542F8A"
            strokeWidth="1.6"
          />
          <path
            d="M23 36 A10 10 0 0 0 41 36"
            fill="none"
            stroke="#DFC4FF"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.7"
          />
          {/* Inner glowing crescent moon */}
          <path
            d="M34 29 A6.5 6.5 0 1 0 38 40 A5.2 5.2 0 1 1 34 29 Z"
            fill="#FFE694"
          />
          <circle cx="25" cy="30" r="2" fill="#FFFFFF" opacity="0.85" />
        </g>
      )}
    </svg>
  );
}

/* ── 4. Bespoke Illustrated Treehouse Furniture Icon ──────────────────────── */

export function FurnitureIcon({
  furniture,
  size = 52,
  className = '',
}: {
  furniture: TreehouseFurnitureDef;
  size?: number;
  className?: string;
}) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const frame = RARITY_FRAME[furniture.rarity];
  const p = furniture.primaryColor;
  const a = furniture.accentColor;

  const renderFurniture = () => {
    switch (furniture.id) {
      case 'furn_tea_honey':
        return (
          <g>
            {/* Round wooden tea table + teapot */}
            <rect x="29" y="34" width="6" height="16" rx="2" fill="#8C592B" />
            <ellipse cx="32" cy="50" rx="11" ry="3.2" fill="#70441E" />
            <ellipse cx="32" cy="33" rx="20" ry="7.5" fill={p} stroke="#7A4C22" strokeWidth="1.5" />
            <ellipse cx="32" cy="32" rx="14" ry="4.5" fill="#FFF8EB" stroke={a} strokeWidth="1.2" strokeDasharray="3 2" />
            {/* Teapot */}
            <circle cx="29" cy="26" r="5.5" fill={a} stroke="#8F2E24" strokeWidth="1.2" />
            <path d="M34 25 C37 24, 37 28, 34 28" fill="none" stroke="#8F2E24" strokeWidth="1.5" />
            <circle cx="40" cy="29" r="3" fill="#F2C464" stroke="#8F5C1E" strokeWidth="1" />
          </g>
        );

      case 'furn_tea_sakura':
        return (
          <g>
            {/* 3-tier macaron stand & lace table */}
            <ellipse cx="32" cy="45" rx="20" ry="7" fill="#FFF4F7" stroke={p} strokeWidth="1.6" />
            <line x1="32" y1="18" x2="32" y2="44" stroke="#D9A34A" strokeWidth="2.4" />
            <ellipse cx="32" cy="40" rx="14" ry="3.5" fill="#FFFFFF" stroke="#E0A3B8" strokeWidth="1.3" />
            <ellipse cx="32" cy="31" rx="10.5" ry="3" fill="#FFFFFF" stroke="#E0A3B8" strokeWidth="1.3" />
            <ellipse cx="32" cy="23" rx="7" ry="2.4" fill="#FFFFFF" stroke="#E0A3B8" strokeWidth="1.3" />
            {/* Mini macarons */}
            <circle cx="25" cy="38" r="3" fill={p} />
            <circle cx="38" cy="38" r="3" fill="#82CFA0" />
            <circle cx="28" cy="29" r="2.6" fill="#F7D070" />
            <circle cx="36" cy="29" r="2.6" fill={p} />
            <circle cx="32" cy="20" r="2.6" fill="#E85A7C" />
          </g>
        );

      case 'furn_win_ivy':
        return (
          <g>
            {/* Terracotta planter + ivy vines + daisies */}
            <polygon points="20,33 44,33 40,49 24,49" fill="#C97648" stroke="#7E4222" strokeWidth="1.5" strokeLinejoin="round" />
            <rect x="18" y="30" width="28" height="5" rx="2" fill="#DE8D5E" stroke="#7E4222" strokeWidth="1.3" />
            <path d="M23 30 C16 22, 22 14, 30 22 C33 13, 44 15, 42 26 C47 24, 48 31, 41 31" fill={p} stroke="#28663B" strokeWidth="1.4" />
            <circle cx="26" cy="22" r="3" fill="#FFFFFF" />
            <circle cx="26" cy="22" r="1.4" fill={a} />
            <circle cx="38" cy="21" r="2.8" fill="#FFFFFF" />
            <circle cx="38" cy="21" r="1.3" fill={a} />
          </g>
        );

      case 'furn_win_chime':
        return (
          <g>
            <line x1="14" y1="17" x2="50" y2="17" stroke="#8C592B" strokeWidth="3.5" strokeLinecap="round" />
            {/* 3 glass chimes */}
            <line x1="21" y1="18" x2="21" y2="27" stroke="#A6B8C8" strokeWidth="1.3" />
            <circle cx="21" cy="31" r="5" fill={p} stroke="#2E6494" strokeWidth="1.3" />
            <line x1="21" y1="36" x2="21" y2="46" stroke={a} strokeWidth="2.4" strokeLinecap="round" />

            <line x1="32" y1="18" x2="32" y2="24" stroke="#A6B8C8" strokeWidth="1.3" />
            <circle cx="32" cy="29" r="5.5" fill={a} stroke="#A84A66" strokeWidth="1.3" />
            <line x1="32" y1="35" x2="32" y2="48" stroke={p} strokeWidth="2.4" strokeLinecap="round" />

            <line x1="43" y1="18" x2="43" y2="27" stroke="#A6B8C8" strokeWidth="1.3" />
            <circle cx="43" cy="31" r="5" fill={p} stroke="#2E6494" strokeWidth="1.3" />
            <line x1="43" y1="36" x2="43" y2="45" stroke="#F4C542" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        );

      case 'furn_gift_luna_vase':
        return (
          <g>
            {/* Porcelain vase + lily-of-the-valley & pink blossoms */}
            <path d="M27 32 C22 36, 22 46, 26 50 H38 C42 46, 42 36, 37 32 L35 28 H29 Z" fill="#FFFDF8" stroke="#C9889B" strokeWidth="1.5" />
            <path d="M32 28 C27 20, 20 18, 18 22" fill="none" stroke={a} strokeWidth="2" strokeLinecap="round" />
            <path d="M32 28 C34 18, 42 15, 46 20" fill="none" stroke={a} strokeWidth="2" strokeLinecap="round" />
            <circle cx="22" cy="20" r="3.4" fill={p} />
            <circle cx="32" cy="17" r="4" fill="#FFFFFF" stroke={p} strokeWidth="1.4" />
            <circle cx="42" cy="19" r="3.4" fill={p} />
          </g>
        );

      case 'furn_shelf_oak':
      case 'furn_shelf_star':
        return (
          <g>
            <rect x="15" y="13" width="34" height="39" rx="4" fill={p} stroke="#362848" strokeWidth="1.6" />
            <rect x="19" y="17" width="26" height="10" rx="1.5" fill="#FFF6E5" opacity="0.25" />
            <rect x="19" y="30" width="26" height="10" rx="1.5" fill="#FFF6E5" opacity="0.25" />
            {/* Books */}
            <rect x="20" y="18" width="5" height="9" rx="1" fill="#E86A5A" />
            <rect x="26" y="19" width="4.5" height="8" rx="1" fill={a} />
            <rect x="32" y="18" width="5" height="9" rx="1" fill="#52B582" />
            <rect x="38" y="20" width="5" height="7" rx="1" fill="#F2C45A" />
            <rect x="20" y="31" width="5.5" height="9" rx="1" fill="#6D8FE0" />
            <rect x="27" y="32" width="4.5" height="8" rx="1" fill="#E884A4" />
            <rect x="33" y="31" width="5" height="9" rx="1" fill="#F2B84B" />
            {furniture.id === 'furn_shelf_star' && (
              <circle cx="41" cy="36" r="3.2" fill="#FFF099" stroke="#C98A1A" strokeWidth="1" />
            )}
          </g>
        );

      case 'furn_rug_clover':
      case 'furn_rug_cloud':
      case 'furn_gift_moko_cushion':
        return (
          <g>
            {furniture.id === 'furn_rug_cloud' ? (
              <>
                <path
                  d="M17 39 A8 8 0 0 1 22 25 A10 10 0 0 1 42 25 A8 8 0 0 1 47 39 Z"
                  fill={p}
                  stroke="#B8C6D9"
                  strokeWidth="1.6"
                />
                <polygon points="32,26 33.4,29.6 37,30 34.2,32.3 35,36 32,34 29,36 29.8,32.3 27,30 30.6,29.6" fill={a} />
              </>
            ) : furniture.id === 'furn_gift_moko_cushion' ? (
              <>
                <ellipse cx="32" cy="36" rx="20" ry="13" fill={p} stroke="#6E3E85" strokeWidth="1.6" />
                {/* Cute cat paw print */}
                <ellipse cx="32" cy="39" rx="6.5" ry="4.8" fill={a} />
                <circle cx="24" cy="32" r="2.8" fill={a} />
                <circle cx="32" cy="29.5" r="2.8" fill={a} />
                <circle cx="40" cy="32" r="2.8" fill={a} />
              </>
            ) : (
              <>
                <ellipse cx="32" cy="35" rx="21" ry="13" fill={p} stroke="#2E754A" strokeWidth="1.6" />
                <ellipse cx="32" cy="35" rx="15" ry="9" fill="none" stroke={a} strokeWidth="2" strokeDasharray="4 3" />
                <circle cx="30" cy="33" r="3" fill={a} />
                <circle cx="34" cy="33" r="3" fill={a} />
                <circle cx="30" cy="37" r="3" fill={a} />
                <circle cx="34" cy="37" r="3" fill={a} />
              </>
            )}
          </g>
        );

      case 'furn_music_gramophone':
        return (
          <g>
            {/* Wooden base */}
            <rect x="17" y="38" width="26" height="12" rx="3" fill={a} stroke="#4A2A12" strokeWidth="1.5" />
            <ellipse cx="30" cy="38" rx="10" ry="3" fill="#2A262A" />
            {/* Brass horn */}
            <path d="M35 37 C38 30, 38 22, 46 15 C51 20, 50 28, 42 30 C39 32, 37 35, 35 37 Z" fill={p} stroke="#8F5C14" strokeWidth="1.4" />
            <ellipse cx="46" cy="22" rx="3.5" ry="6.5" transform="rotate(-18 46 22)" fill="#FFE699" stroke="#8F5C14" strokeWidth="1.2" />
          </g>
        );

      case 'furn_music_crystal':
        return (
          <g>
            <rect x="19" y="42" width="26" height="9" rx="3" fill={p} stroke="#4E347A" strokeWidth="1.5" />
            {/* Glass dome */}
            <path d="M18 42 A14 14 0 0 1 46 42 Z" fill="#EFE6FF" stroke="#8C6DC9" strokeWidth="1.6" />
            {/* Moon inside dome */}
            <path d="M33 27 A5.5 5.5 0 1 0 36 37 A4.5 4.5 0 1 1 33 27 Z" fill={a} stroke="#B87E16" strokeWidth="1" />
            <path d="M23 31 Q25 24 31 23" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
          </g>
        );

      case 'furn_gift_kuri_harp':
        return (
          <g>
            {/* Mini wooden harp */}
            <path d="M22 48 L22 18 C32 14, 44 20, 46 31 C42 38, 36 45, 28 48 Z" fill="none" stroke={p} strokeWidth="4.2" strokeLinejoin="round" />
            <line x1="27" y1="19" x2="27" y2="46" stroke="#F4D88A" strokeWidth="1.3" />
            <line x1="32" y1="19" x2="32" y2="44" stroke="#F4D88A" strokeWidth="1.3" />
            <line x1="37" y1="22" x2="37" y2="40" stroke="#F4D88A" strokeWidth="1.3" />
            <circle cx="22" cy="18" r="3" fill={a} />
          </g>
        );

      case 'furn_trophy_wood':
      case 'furn_trophy_royal':
      default:
        return (
          <g>
            <rect x="13" y="18" width="38" height="30" rx="4" fill={p} stroke={furniture.id === 'furn_trophy_royal' ? a : '#7A4F26'} strokeWidth="1.8" />
            <line x1="25.5" y1="19" x2="25.5" y2="47" stroke={a} strokeWidth="1.4" />
            <line x1="38.5" y1="19" x2="38.5" y2="47" stroke={a} strokeWidth="1.4" />
            {/* 3 mini monster figurines inside */}
            <circle cx="19.5" cy="36" r="4" fill="#6BC47D" />
            <circle cx="32" cy="35" r="4.4" fill="#E88446" />
            <circle cx="44.5" cy="36" r="4" fill="#7D8EE8" />
          </g>
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={`fbg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={frame.bgTop} />
          <stop offset="100%" stopColor={frame.bgBottom} />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="15" fill={`url(#fbg-${uid})`} stroke={frame.borderOuter} strokeWidth="2" />
      <rect x="4.5" y="4.5" width="55" height="55" rx="12.5" fill="none" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.88" />
      {renderFurniture()}
    </svg>
  );
}
