import type { CompanionPet, PetEvolutionStage } from '../types';

interface PetAvatarProps {
  pet: CompanionPet;
  size?: number;
  className?: string;
  stage?: PetEvolutionStage;
  shiny?: boolean;
}

export function PetAvatar({ pet, size = 72, className = '', stage = 1, shiny = false }: PetAvatarProps) {
  const { primaryColor: p, secondaryColor: s, accentColor: a, species } = pet;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      className={className}
      role="img"
      aria-label={`${shiny ? '闪光异色 ' : ''}${pet.name} ${pet.title}`}
    >
      {/* Shiny Prism Rainbow Aura */}
      {shiny && (
        <g>
          <circle cx="48" cy="50" r="42" fill="#FFF2A8" opacity="0.28" />
          <circle
            cx="48"
            cy="50"
            r="41"
            fill="none"
            stroke="#F2B830"
            strokeWidth="2.2"
            strokeDasharray="6 4"
          />
          <polygon points="14,22 16,27 21,29 16,31 14,36 12,31 7,29 12,27" fill="#F4C430" />
          <polygon points="82,20 83.5,24 87.5,25.5 83.5,27 82,31 80.5,27 76.5,25.5 80.5,24" fill="#F285B8" />
          <polygon points="80,68 81.5,71.5 85,73 81.5,74.5 80,78 78.5,74.5 75,73 78.5,71.5" fill="#68C5F2" />
        </g>
      )}
      {/* Stage 2 & Stage 3 Evolution Aura & Wings (behind body) */}
      {stage >= 2 && (
        <g>
          <circle
            cx="48"
            cy="50"
            r={stage === 3 ? 38 : 31}
            fill={stage === 3 ? '#FCE08B' : p}
            opacity={stage === 3 ? 0.24 : 0.13}
          />
          {stage === 3 && (
            <>
              <path
                d="M25 52 C8 43, 6 28, 17 28 C22 28, 27 35, 30 43 C19 40, 14 47, 20 55 C16 58, 18 65, 28 60 Z"
                fill="#FFF8DF"
                stroke="#E0A52B"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M71 52 C88 43, 90 28, 79 28 C74 28, 69 35, 66 43 C77 40, 82 47, 76 55 C80 58, 78 65, 68 60 Z"
                fill="#FFF8DF"
                stroke="#E0A52B"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </>
          )}
        </g>
      )}
      {/* Soft ground shadow */}
      <ellipse cx="48" cy="84" rx="24" ry="6" fill="rgba(29,46,37,0.12)" />

      {species === 'squirrel' && (
        <>
          <path
            d="M62 66 C82 62, 86 38, 70 30 C64 42, 60 52, 56 58 Z"
            fill={p}
            stroke={a}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="36" cy="30" r="10" fill={p} stroke={a} strokeWidth="2.5" />
          <circle cx="60" cy="30" r="10" fill={p} stroke={a} strokeWidth="2.5" />
          <circle cx="36" cy="30" r="5" fill={s} />
          <circle cx="60" cy="30" r="5" fill={s} />
          <ellipse cx="48" cy="60" rx="21" ry="20" fill={p} stroke={a} strokeWidth="2.5" />
          <ellipse cx="48" cy="65" rx="13" ry="12" fill={s} />
          <circle cx="48" cy="44" r="20" fill={p} stroke={a} strokeWidth="2.5" />
          <ellipse cx="48" cy="50" rx="14" ry="10" fill={s} />
          <circle cx="41" cy="44" r="3" fill="#1D2E25" />
          <circle cx="55" cy="44" r="3" fill="#1D2E25" />
          <circle cx="42" cy="43" r="1" fill="#FFFFFF" />
          <circle cx="56" cy="43" r="1" fill="#FFFFFF" />
          <ellipse cx="48" cy="48.5" rx="2.5" ry="1.8" fill={a} />
          <path d="M44 53 Q48 56 52 53" stroke={a} strokeWidth="2" strokeLinecap="round" />
          <circle cx="34" cy="50" r="3.5" fill="#F4A592" opacity="0.65" />
          <circle cx="62" cy="50" r="3.5" fill="#F4A592" opacity="0.65" />
        </>
      )}

      {species === 'sprout' && (
        <>
          <path d="M48 25 C48 16, 36 10, 29 17 C33 24, 42 25, 48 25 Z" fill="#4BA35E" stroke={a} strokeWidth="2.2" />
          <path d="M48 25 C48 14, 62 9, 68 18 C62 25, 54 25, 48 25 Z" fill="#6CC478" stroke={a} strokeWidth="2.2" />
          <rect x="46.5" y="23" width="3" height="8" rx="1.5" fill={a} />
          <ellipse cx="48" cy="55" rx="25" ry="23" fill={s} stroke={a} strokeWidth="2.5" />
          <ellipse cx="48" cy="60" rx="20" ry="16" fill={p} opacity="0.22" />
          <circle cx="39" cy="51" r="3.4" fill="#1D2E25" />
          <circle cx="57" cy="51" r="3.4" fill="#1D2E25" />
          <circle cx="40" cy="50" r="1.2" fill="#FFFFFF" />
          <circle cx="58" cy="50" r="1.2" fill="#FFFFFF" />
          <path d="M43 58 Q48 63 53 58" stroke={a} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="32" cy="57" r="4" fill="#F5A69B" opacity="0.6" />
          <circle cx="64" cy="57" r="4" fill="#F5A69B" opacity="0.6" />
          <ellipse cx="38" cy="76" rx="6" ry="4" fill={p} stroke={a} strokeWidth="2" />
          <ellipse cx="58" cy="76" rx="6" ry="4" fill={p} stroke={a} strokeWidth="2" />
        </>
      )}

      {species === 'cypress' && (
        <>
          <path d="M35 30 L28 15 M32 22 L22 20" stroke={a} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M61 30 L68 15 M64 22 L74 20" stroke={a} strokeWidth="3.5" strokeLinecap="round" />
          <ellipse cx="31" cy="36" rx="8" ry="5" transform="rotate(-24 31 36)" fill={p} stroke={a} strokeWidth="2.2" />
          <ellipse cx="65" cy="36" rx="8" ry="5" transform="rotate(24 65 36)" fill={p} stroke={a} strokeWidth="2.2" />
          <ellipse cx="48" cy="63" rx="19" ry="16" fill={p} stroke={a} strokeWidth="2.5" />
          <circle cx="48" cy="46" r="19" fill={p} stroke={a} strokeWidth="2.5" />
          <ellipse cx="48" cy="53" rx="12" ry="9" fill={s} />
          <circle cx="40" cy="45" r="3" fill="#1D2E25" />
          <circle cx="56" cy="45" r="3" fill="#1D2E25" />
          <circle cx="41" cy="44" r="1" fill="#FFFFFF" />
          <circle cx="57" cy="44" r="1" fill="#FFFFFF" />
          <polygon points="48,49 45,53 51,53" fill={a} />
          <path d="M44 56 Q48 59 52 56" stroke={a} strokeWidth="2" strokeLinecap="round" />
          <circle cx="48" cy="66" r="4" fill="#F2D06B" stroke={a} strokeWidth="1.5" />
        </>
      )}

      {species === 'bell' && (
        <>
          <ellipse cx="31" cy="40" rx="8" ry="18" transform="rotate(22 31 40)" fill={p} stroke={a} strokeWidth="2.5" />
          <ellipse cx="65" cy="40" rx="8" ry="18" transform="rotate(-22 65 40)" fill={p} stroke={a} strokeWidth="2.5" />
          <ellipse cx="48" cy="63" rx="19" ry="16" fill={s} stroke={a} strokeWidth="2.5" />
          <circle cx="48" cy="45" r="20" fill={s} stroke={a} strokeWidth="2.5" />
          <path d="M48 22 L53 16 L58 22 L53 28 Z" fill="#F2C85B" stroke={a} strokeWidth="1.8" />
          <circle cx="40" cy="44" r="3" fill="#1D2E25" />
          <circle cx="56" cy="44" r="3" fill="#1D2E25" />
          <circle cx="41" cy="43" r="1" fill="#FFFFFF" />
          <circle cx="57" cy="43" r="1" fill="#FFFFFF" />
          <ellipse cx="48" cy="49" rx="2.5" ry="2" fill="#E397A8" />
          <path d="M44 53 Q48 56 52 53" stroke={a} strokeWidth="2" strokeLinecap="round" />
          <circle cx="48" cy="65" r="5" fill="#F2C85B" stroke={a} strokeWidth="2" />
        </>
      )}

      {species === 'fox' && (
        <>
          <polygon points="28,42 22,16 44,30" fill={p} stroke={a} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="68,42 74,16 52,30" fill={p} stroke={a} strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="30,36 27,23 39,31" fill={s} />
          <polygon points="66,36 69,23 57,31" fill={s} />
          <path d="M64 66 C83 62, 85 44, 72 40 C66 49, 62 56, 58 62 Z" fill={p} stroke={a} strokeWidth="2.5" />
          <ellipse cx="48" cy="63" rx="19" ry="16" fill={p} stroke={a} strokeWidth="2.5" />
          <ellipse cx="48" cy="46" rx="22" ry="18" fill={p} stroke={a} strokeWidth="2.5" />
          <path d="M26 48 Q48 66 70 48 Q62 63 48 64 Q34 63 26 48 Z" fill={s} />
          <circle cx="40" cy="45" r="3" fill="#1D2E25" />
          <circle cx="56" cy="45" r="3" fill="#1D2E25" />
          <circle cx="41" cy="44" r="1" fill="#FFFFFF" />
          <circle cx="57" cy="44" r="1" fill="#FFFFFF" />
          <polygon points="48,50 45,54 51,54" fill={a} />
          <path d="M44 56 Q48 59 52 56" stroke={a} strokeWidth="2" strokeLinecap="round" />
        </>
      )}

      {species === 'dragon' && (
        <>
          <polygon points="32,34 14,24 22,50" fill={s} stroke={a} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="64,34 82,24 74,50" fill={s} stroke={a} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="38,26 32,12 45,22" fill="#F7E4A6" stroke={a} strokeWidth="2" strokeLinejoin="round" />
          <polygon points="58,26 64,12 51,22" fill="#F7E4A6" stroke={a} strokeWidth="2" strokeLinejoin="round" />
          <ellipse cx="48" cy="63" rx="20" ry="17" fill={p} stroke={a} strokeWidth="2.5" />
          <ellipse cx="48" cy="66" rx="12" ry="12" fill={s} />
          <circle cx="48" cy="44" r="20" fill={p} stroke={a} strokeWidth="2.5" />
          <ellipse cx="48" cy="51" rx="14" ry="9" fill={s} />
          <circle cx="40" cy="43" r="3.2" fill="#1D2E25" />
          <circle cx="56" cy="43" r="3.2" fill="#1D2E25" />
          <circle cx="41" cy="42" r="1.2" fill="#FFFFFF" />
          <circle cx="57" cy="42" r="1.2" fill="#FFFFFF" />
          <path d="M44 54 Q48 58 52 54" stroke={a} strokeWidth="2" strokeLinecap="round" />
          <polygon points="48,18 51,25 48,30 45,25" fill="#FFF3C4" stroke={a} strokeWidth="1.5" />
        </>
      )}

      {/* Stage 2 Foreground: Golden Star Neck Ribbon */}
      {stage >= 2 && (
        <g>
          <path
            d="M36 62 Q48 68 60 62"
            stroke="#E5A22E"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <polygon
            points="48,60 50,64.2 54.6,64.8 51.2,67.8 52,72.2 48,70 44,72.2 44.8,67.8 41.4,64.8 46,64.2"
            fill="#FFE17D"
            stroke="#A86812"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
        </g>
      )}

      {/* Stage 3 Foreground: Radiant Halo, Mini Starlight Crown & Floating Sparkles */}
      {stage === 3 && (
        <g>
          <ellipse
            cx="48"
            cy="11"
            rx="16"
            ry="3.6"
            fill="none"
            stroke="#F5C443"
            strokeWidth="2.4"
            opacity="0.92"
          />
          <path
            d="M39 22 L42 13 L48 18 L54 13 L57 22 Z"
            fill="#F9D56E"
            stroke="#A36610"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="48" cy="18.5" r="1.8" fill="#E86588" />
          <circle cx="17" cy="22" r="2.2" fill="#FFE078" />
          <circle cx="79" cy="22" r="2" fill="#FFE078" />
          <circle cx="15" cy="70" r="1.8" fill="#F9B5CE" />
          <circle cx="81" cy="68" r="1.8" fill="#9EE6F5" />
        </g>
      )}
    </svg>
  );
}

export function TreasureChestSvg({ open = false, size = 128 }: { open?: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" fill="none" role="img" aria-label="宝箱">
      <ellipse cx="60" cy="100" rx="40" ry="9" fill="rgba(29,46,37,0.16)" />
      {open && (
        <>
          <polygon points="60,26 42,66 78,66" fill="#FBE289" opacity="0.55" />
          <circle cx="46" cy="48" r="5" fill="#F4C542" />
          <circle cx="72" cy="44" r="4" fill="#F8D96B" />
          <circle cx="60" cy="34" r="5.5" fill="#FFE794" />
        </>
      )}
      <rect x="24" y="56" width="72" height="40" rx="8" fill="#B56E31" stroke="#6E3D16" strokeWidth="3.5" />
      <rect x="34" y="56" width="8" height="40" fill="#E3B34C" stroke="#6E3D16" strokeWidth="2" />
      <rect x="78" y="56" width="8" height="40" fill="#E3B34C" stroke="#6E3D16" strokeWidth="2" />
      {open ? (
        <path
          d="M20 56 L28 30 Q60 18 92 30 L100 56 Z"
          fill="#C9803B"
          stroke="#6E3D16"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      ) : (
        <path
          d="M22 58 Q22 36 44 36 L76 36 Q98 36 98 58 Z"
          fill="#C9803B"
          stroke="#6E3D16"
          strokeWidth="3.5"
        />
      )}
      <rect x="50" y="54" width="20" height="16" rx="4" fill="#F1C34E" stroke="#6E3D16" strokeWidth="2.8" />
      <circle cx="60" cy="61" r="3" fill="#6E3D16" />
    </svg>
  );
}

export function ShieldFortressSvg({
  layersRemaining,
  accentColor,
}: {
  layersRemaining: number;
  accentColor: string;
}) {
  const rings = [5, 4, 3, 2, 1];
  return (
    <svg width="172" height="172" viewBox="0 0 180 180" fill="none" role="img" aria-label={`剩余 ${layersRemaining} 层护盾`}>
      {rings.map((ring) => {
        const radius = 40 + ring * 9;
        const active = ring <= layersRemaining;
        return (
          <circle
            key={ring}
            cx="90"
            cy="90"
            r={radius}
            stroke={active ? (ring === layersRemaining ? '#D98218' : accentColor) : '#D7E2D6'}
            strokeWidth={active ? 4.5 : 2}
            strokeDasharray={active ? '14 7' : '5 7'}
            opacity={active ? 0.92 : 0.45}
          />
        );
      })}
      {/* Fortress Tower Core */}
      <ellipse cx="90" cy="116" rx="30" ry="8" fill="rgba(29,46,37,0.14)" />
      <rect x="64" y="68" width="52" height="48" rx="8" fill="#F6F2E8" stroke="#4D5F53" strokeWidth="3" />
      <polygon points="56,70 90,42 124,70" fill={layersRemaining > 0 ? accentColor : '#1F8A5B'} stroke="#2F4036" strokeWidth="3" strokeLinejoin="round" />
      <rect x="81" y="90" width="18" height="26" rx="9" fill="#5A6E62" stroke="#2F4036" strokeWidth="2.5" />
      <circle cx="90" cy="76" r="6" fill={layersRemaining > 0 ? '#F2C14E' : '#8CE2B0'} stroke="#2F4036" strokeWidth="2" />
    </svg>
  );
}
