import type {
  AvatarBaseStyleDef,
  AvatarBaseStyleId,
  AvatarGender,
  CosmeticLoadout,
  CosmeticVisualId,
  EquipmentTemplate,
  OutfitLookMode,
  RpgState,
} from '../types';
import { getEquipmentTemplate, getMedalById, JOBS } from '../data/rpgData';
import { getAvatarBaseStyleById } from '../data/partyAtelierData';

export interface HeroPreviewOverride {
  hairColor?: string;
  hairpiece?: CosmeticVisualId | null;
  wing?: CosmeticVisualId | null;
  aura?: CosmeticVisualId | null;
  avatarGender?: AvatarGender;
  avatarBaseStyle?: AvatarBaseStyleId;
  outfitLookMode?: OutfitLookMode;
  hideBattleHat?: boolean;
  outfitUid?: string | null;
  hatUid?: string | null;
  capeUid?: string | null;
  weaponUid?: string | null;
  hideWeapon?: boolean;
  hideCape?: boolean;
}

export interface HeroAppearance {
  weapon: EquipmentTemplate | null;
  hat: EquipmentTemplate | null;
  cape: EquipmentTemplate | null;
  outfit: EquipmentTemplate | null;
  medalTitle: string | null;
  medalColor: string;
  jobName: string;
  jobColor: string;
  totalStars: number;
  hairColor: string;
  cosmetics: CosmeticLoadout;
  avatarGender: AvatarGender;
  avatarBaseStyle: AvatarBaseStyleId;
  baseStyleDef: AvatarBaseStyleDef;
  outfitLookMode: OutfitLookMode;
  hideBattleHat: boolean;
}

export function resolveHeroAppearance(
  rpg: RpgState,
  previewOverride?: HeroPreviewOverride
): HeroAppearance {
  const findTpl = (uid: string | null): EquipmentTemplate | null => {
    if (!uid) return null;
    const owned = rpg.inventory.find((i) => i.uid === uid);
    return owned ? getEquipmentTemplate(owned.templateId) : null;
  };

  const totalStars = (['weapon', 'hat', 'cape', 'outfit'] as const).reduce((sum, s) => {
    const uid = rpg.equipped[s];
    const item = rpg.inventory.find((i) => i.uid === uid);
    return sum + (item?.stars ?? 0);
  }, 0);

  const medal = getMedalById(rpg.equippedMedalId);
  const job = JOBS[rpg.jobId] ?? JOBS.beginner;
  const baseCos: CosmeticLoadout = rpg.equippedCosmetics ?? {
    hairpiece: null,
    wing: null,
    aura: null,
  };

  const resolvedStyleId = previewOverride?.avatarBaseStyle ?? rpg.avatarBaseStyle ?? 'female_cute';
  const baseStyleDef = getAvatarBaseStyleById(resolvedStyleId);
  const avatarGender = previewOverride?.avatarGender ?? baseStyleDef.gender ?? rpg.avatarGender ?? 'female';
  const outfitLookMode: OutfitLookMode =
    previewOverride?.outfitLookMode ?? rpg.outfitLookMode ?? 'base_style';
  const hideBattleHat: boolean =
    previewOverride && 'hideBattleHat' in previewOverride
      ? Boolean(previewOverride.hideBattleHat)
      : (rpg.hideBattleHat ?? true);

  const weaponUid =
    previewOverride?.hideWeapon
      ? null
      : previewOverride && 'weaponUid' in previewOverride
      ? (previewOverride.weaponUid ?? null)
      : rpg.equipped.weapon;
  const hatUid =
    previewOverride && 'hatUid' in previewOverride
      ? (previewOverride.hatUid ?? null)
      : rpg.equipped.hat;
  const capeUid =
    previewOverride?.hideCape
      ? null
      : previewOverride && 'capeUid' in previewOverride
      ? (previewOverride.capeUid ?? null)
      : rpg.equipped.cape;
  const outfitUid =
    previewOverride && 'outfitUid' in previewOverride
      ? (previewOverride.outfitUid ?? null)
      : rpg.equipped.outfit;

  return {
    weapon: findTpl(weaponUid),
    hat: findTpl(hatUid),
    cape: findTpl(capeUid),
    outfit: findTpl(outfitUid),
    medalTitle: medal?.titleText ?? null,
    medalColor: medal?.accentColor ?? '#D98218',
    jobName: job.name,
    jobColor: job.accentColor,
    totalStars,
    hairColor: previewOverride?.hairColor ?? rpg.hairColor ?? baseStyleDef.recommendedHairColor,
    cosmetics: {
      hairpiece:
        previewOverride && 'hairpiece' in previewOverride
          ? (previewOverride.hairpiece ?? null)
          : baseCos.hairpiece,
      wing:
        previewOverride && 'wing' in previewOverride
          ? (previewOverride.wing ?? null)
          : baseCos.wing,
      aura:
        previewOverride && 'aura' in previewOverride
          ? (previewOverride.aura ?? null)
          : baseCos.aura,
    },
    avatarGender,
    avatarBaseStyle: baseStyleDef.id,
    baseStyleDef,
    outfitLookMode,
    hideBattleHat,
  };
}

interface HeroPaperDollProps {
  rpg: RpgState;
  size?: number;
  showMedal?: boolean;
  className?: string;
  previewOverride?: HeroPreviewOverride;
}

export function HeroPaperDoll({
  rpg,
  size = 160,
  showMedal = true,
  className = '',
  previewOverride,
}: HeroPaperDollProps) {
  const app = resolveHeroAppearance(rpg, previewOverride);
  const styleId = app.avatarBaseStyle;
  const styleDef = app.baseStyleDef;

  const useBaseColors = app.outfitLookMode === 'base_style' || !app.outfit;
  const outfitColor = useBaseColors
    ? styleDef.signaturePrimaryColor
    : (app.outfit?.primaryColor ?? styleDef.signaturePrimaryColor);
  const outfitAccent = useBaseColors
    ? styleDef.signatureAccentColor
    : (app.outfit?.accentColor ?? styleDef.signatureAccentColor);

  const capeColor = app.cape?.primaryColor ?? '#D99B4E';
  const capeAccent = app.cape?.accentColor ?? '#8F5C1E';
  const hatColor = app.hat?.primaryColor ?? '#56A868';
  const hatAccent = app.hat?.accentColor ?? '#2C693B';
  const wpColor = app.weapon?.primaryColor ?? '#C9935B';
  const wpAccent = app.weapon?.accentColor ?? '#7A4E22';
  const wpVisual = app.weapon?.visual ?? 'wooden_sword';
  const hatVisual = app.hat?.visual ?? 'leaf_cap';
  const capeVisual = app.cape?.visual ?? 'cloth_cape';
  const hair = app.hairColor;

  return (
    <div className={`inline-flex flex-col items-center ${className}`}>
      {showMedal && app.medalTitle && (
        <div
          className="mb-1 text-xs font-bold tracking-wide"
          style={{ color: app.medalColor }}
        >
          「{app.medalTitle}」
        </div>
      )}
      <svg
        width={size}
        height={size}
        viewBox="0 0 140 148"
        fill="none"
        role="img"
        aria-label={`${styleDef.name} · ${app.jobName} 角色形象`}
      >
        {/* Star Force Golden Aura when total stars >= 8 */}
        {app.totalStars >= 8 && (
          <>
            <ellipse cx="70" cy="128" rx="46" ry="12" fill="#F4C542" opacity="0.24" />
            <circle cx="28" cy="48" r="3" fill="#F4C542" opacity="0.85" />
            <circle cx="112" cy="40" r="3.5" fill="#F4C542" opacity="0.85" />
            <circle cx="116" cy="96" r="2.6" fill="#F4C542" opacity="0.75" />
            <circle cx="24" cy="98" r="2.6" fill="#F4C542" opacity="0.75" />
          </>
        )}

        {/* Cosmetic Aura Layer (behind ground) */}
        {app.cosmetics.aura === 'cos_sakura_petals' && (
          <g>
            <ellipse cx="70" cy="129" rx="48" ry="12" fill="#F09BB4" opacity="0.26" />
            <ellipse cx="26" cy="64" rx="5" ry="3" transform="rotate(-24 26 64)" fill="#F4A8BE" />
            <ellipse cx="114" cy="54" rx="5" ry="3" transform="rotate(28 114 54)" fill="#F7BACB" />
            <ellipse cx="118" cy="106" rx="4.5" ry="2.6" transform="rotate(-18 118 106)" fill="#F09BB4" />
            <ellipse cx="22" cy="108" rx="4.5" ry="2.6" transform="rotate(22 22 108)" fill="#F8D77E" />
          </g>
        )}
        {app.cosmetics.aura === 'cos_music_notes' && (
          <g>
            <ellipse cx="70" cy="129" rx="46" ry="11" fill="#4A79C7" opacity="0.2" />
            <text x="16" y="64" fontSize="15" fontWeight="700" fill="#4A79C7">♪</text>
            <text x="110" y="54" fontSize="16" fontWeight="700" fill="#D98218">♫</text>
            <text x="108" y="112" fontSize="14" fontWeight="700" fill="#4A79C7">♪</text>
          </g>
        )}

        {/* Ground Shadow */}
        <ellipse cx="70" cy="130" rx="34" ry="8" fill="rgba(29,46,37,0.16)" />

        {/* Cosmetic Wing / Star Cloak Layer (overrides base cape visually when worn!) */}
        {app.cosmetics.wing === 'cos_butterfly_wings' ? (
          <g>
            <path d="M56 84 C16 48, 8 80, 32 98 C16 108, 28 124, 54 104 Z" fill="#63C4A7" fillOpacity="0.82" stroke="#1F7A61" strokeWidth="2.2" />
            <path d="M84 84 C124 48, 132 80, 108 98 C124 108, 112 124, 86 104 Z" fill="#63C4A7" fillOpacity="0.82" stroke="#1F7A61" strokeWidth="2.2" />
            <circle cx="34" cy="78" r="5" fill="#F4DC82" opacity="0.9" />
            <circle cx="106" cy="78" r="5" fill="#F4DC82" opacity="0.9" />
          </g>
        ) : app.cosmetics.wing === 'cos_angel_wings' ? (
          <g>
            <path d="M54 80 C16 54, 10 86, 26 106 C36 102, 46 102, 54 98 Z" fill="#FFFDF8" stroke="#D9A84E" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M86 80 C124 54, 130 86, 114 106 C104 102, 94 102, 86 98 Z" fill="#FFFDF8" stroke="#D9A84E" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M44 86 C26 78, 22 92, 32 98" stroke="#E8C678" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M96 86 C114 78, 118 92, 108 98" stroke="#E8C678" strokeWidth="2" fill="none" strokeLinecap="round" />
          </g>
        ) : app.cosmetics.wing === 'cos_star_cloak' ? (
          <g>
            <path d="M44 76 L24 122 Q70 132 116 122 L96 76 Z" fill="#586CB8" fillOpacity="0.9" stroke="#F4C542" strokeWidth="2.4" strokeLinejoin="round" />
            <circle cx="38" cy="108" r="2.6" fill="#FCE588" />
            <circle cx="102" cy="106" r="2.6" fill="#FCE588" />
            <circle cx="48" cy="116" r="2" fill="#FFFFFF" />
            <circle cx="94" cy="115" r="2" fill="#FFFFFF" />
          </g>
        ) : app.cape ? (
          capeVisual === 'dragon_wings' ? (
            <>
              <path
                d="M52 78 C22 60, 14 82, 24 106 C36 96, 46 94, 54 96 Z"
                fill={capeColor}
                stroke={capeAccent}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <path
                d="M88 78 C118 60, 126 82, 116 106 C104 96, 94 94, 86 96 Z"
                fill={capeColor}
                stroke={capeAccent}
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            </>
          ) : (
            <path
              d="M46 76 L32 120 Q70 128 108 120 L94 76 Z"
              fill={capeColor}
              stroke={capeAccent}
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          )
        ) : null}

        {/* ── Back Hair Layer (per Base Style, rendered behind body & head) ── */}
        {styleId === 'female_cute' && (
          <g>
            {/* Fluffy twin-tails */}
            <path
              d="M46 46 C26 48, 22 76, 32 96 C38 92, 44 82, 46 66 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <path
              d="M94 46 C114 48, 118 76, 108 96 C102 92, 96 82, 94 66 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            {/* Cute twin-tail ribbon ties */}
            <circle cx="43" cy="50" r="4.2" fill={outfitColor} stroke="#1D2E25" strokeWidth="1.8" />
            <circle cx="97" cy="50" r="4.2" fill={outfitColor} stroke="#1D2E25" strokeWidth="1.8" />
          </g>
        )}

        {styleId === 'female_glam' && (
          <g>
            {/* Long cascading wavy hair */}
            <path
              d="M44 46 C34 62, 39 82, 34 102 C44 114, 56 116, 70 115 C84 116, 96 114, 106 102 C101 82, 106 62, 96 46 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M42 74 Q37 86 43 96"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M98 74 Q103 86 97 96"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        )}

        {styleId === 'female_androgynous' && (
          <g>
            {/* Feathered wolf-cut nape hair */}
            <path
              d="M44 48 L36 74 L47 72 L42 84 L55 78 L85 78 L98 84 L93 72 L104 74 L96 48 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
          </g>
        )}

        {styleId === 'male_cool' && (
          <g>
            {/* Sleek tapered wolf-tail back */}
            <path
              d="M46 48 L39 76 L50 75 L46 86 L58 80 L82 80 L94 86 L90 75 L101 76 L94 48 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
          </g>
        )}

        {styleId === 'male_neutral' && (
          <g>
            {/* Soft ear-length wavy bob back */}
            <path
              d="M45 48 C40 62, 41 74, 49 80 L91 80 C99 74, 100 62, 95 48 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* ── Legs / Boots (tailored per Base Style) ── */}
        {styleId === 'female_cute' ? (
          <g>
            {/* Knee-high white socks + sweet strap shoes */}
            <rect x="54" y="106" width="11" height="21" rx="4.5" fill="#FFF8F9" stroke="#1D2E25" strokeWidth="2.2" />
            <rect x="75" y="106" width="11" height="21" rx="4.5" fill="#FFF8F9" stroke="#1D2E25" strokeWidth="2.2" />
            <rect x="53" y="119" width="13" height="8" rx="4" fill={outfitColor} stroke="#1D2E25" strokeWidth="2.2" />
            <rect x="74" y="119" width="13" height="8" rx="4" fill={outfitColor} stroke="#1D2E25" strokeWidth="2.2" />
          </g>
        ) : styleId === 'female_glam' ? (
          <g>
            {/* Sleek legs + tall dark boots with gold trim */}
            <rect x="55" y="102" width="10" height="25" rx="4.5" fill="#FCE1C8" stroke="#1D2E25" strokeWidth="2.2" />
            <rect x="75" y="102" width="10" height="25" rx="4.5" fill="#FCE1C8" stroke="#1D2E25" strokeWidth="2.2" />
            <rect x="54" y="110" width="12" height="17" rx="4" fill="#2A1F28" stroke="#1D2E25" strokeWidth="2.2" />
            <rect x="74" y="110" width="12" height="17" rx="4" fill="#2A1F28" stroke="#1D2E25" strokeWidth="2.2" />
            <line x1="55" y1="112" x2="65" y2="112" stroke={outfitAccent} strokeWidth="2" />
            <line x1="75" y1="112" x2="85" y2="112" stroke={outfitAccent} strokeWidth="2" />
          </g>
        ) : styleId === 'male_cool' ? (
          <g>
            {/* Slim dark boots with buckle */}
            <rect x="53" y="107" width="12" height="20" rx="4.5" fill="#232834" stroke="#1D2E25" strokeWidth="2.4" />
            <rect x="75" y="107" width="12" height="20" rx="4.5" fill="#232834" stroke="#1D2E25" strokeWidth="2.4" />
            <line x1="54" y1="116" x2="64" y2="116" stroke={outfitAccent} strokeWidth="2" />
            <line x1="76" y1="116" x2="86" y2="116" stroke={outfitAccent} strokeWidth="2" />
          </g>
        ) : (
          <g>
            <rect x="52" y="108" width="13" height="19" rx="5" fill="#473A32" stroke="#1D2E25" strokeWidth="2.4" />
            <rect x="75" y="108" width="13" height="19" rx="5" fill="#473A32" stroke="#1D2E25" strokeWidth="2.4" />
          </g>
        )}

        {/* ── Outfit Body Silhouette (distinct cut per Base Style!) ── */}
        {styleId === 'female_cute' ? (
          <g>
            {/* Sweet flared pleated dress */}
            <path
              d="M52 75 Q70 72 88 75 L96 111 Q70 117 44 111 Z"
              fill={outfitColor}
              stroke="#1D2E25"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            {/* White sailor/peter-pan collar */}
            <path
              d="M54 75 Q70 86 86 75 L82 84 Q70 90 58 84 Z"
              fill={outfitAccent}
              stroke="#1D2E25"
              strokeWidth="1.8"
            />
            {/* Cute center ribbon bow */}
            <polygon points="70,84 63,80 63,89" fill="#E0627F" stroke="#1D2E25" strokeWidth="1.4" />
            <polygon points="70,84 77,80 77,89" fill="#E0627F" stroke="#1D2E25" strokeWidth="1.4" />
            <circle cx="70" cy="84.5" r="2.5" fill="#FFF5F7" stroke="#1D2E25" strokeWidth="1.4" />
            {/* Skirt hem trim & pleats */}
            <path d="M46 106 Q70 112 94 106" stroke={outfitAccent} strokeWidth="2.4" fill="none" />
            <line x1="60" y1="98" x2="57" y2="111" stroke="rgba(29,46,37,0.22)" strokeWidth="1.6" />
            <line x1="70" y1="99" x2="70" y2="113" stroke="rgba(29,46,37,0.22)" strokeWidth="1.6" />
            <line x1="80" y1="98" x2="83" y2="111" stroke="rgba(29,46,37,0.22)" strokeWidth="1.6" />
          </g>
        ) : styleId === 'female_glam' ? (
          <g>
            {/* Neck & exposed off-shoulder collarbones */}
            <path
              d="M52 76 Q70 73 88 76 L88 85 L52 85 Z"
              fill="#FCE1C8"
              stroke="#1D2E25"
              strokeWidth="2.2"
            />
            {/* Chic choker with golden charm */}
            <line x1="61" y1="74.5" x2="79" y2="74.5" stroke="#241922" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="70" cy="76" r="2.2" fill={outfitAccent} />
            {/* Sweetheart off-shoulder fitted dress with elegant side slit */}
            <path
              d="M49 82 Q60 77 70 83 Q80 77 91 82 L88 94 L94 111 L78 112 L75 103 L71 113 Q57 114 46 110 L52 94 Z"
              fill={outfitColor}
              stroke="#1D2E25"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            {/* Cinched gold waist belt */}
            <path d="M52 94 Q70 97 88 94" stroke={outfitAccent} strokeWidth="3.2" strokeLinecap="round" />
            <polygon points="70,92 73,95.5 70,99 67,95.5" fill={outfitAccent} stroke="#1D2E25" strokeWidth="1.3" />
          </g>
        ) : styleId === 'female_androgynous' ? (
          <g>
            {/* Crisp cropped stand-collar jacket + inner shirt + cargo hem */}
            <rect
              x="47"
              y="74"
              width="46"
              height="38"
              rx="10"
              fill={outfitColor}
              stroke="#1D2E25"
              strokeWidth="2.6"
            />
            {/* Inner V-shirt panel */}
            <polygon points="62,74 78,74 74,97 66,97" fill={outfitAccent} />
            {/* Stand collar lapels */}
            <path d="M58 74 L65 86" stroke="#1D2E25" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M82 74 L75 86" stroke="#1D2E25" strokeWidth="2.2" strokeLinecap="round" />
            {/* Belt with metallic buckle */}
            <line x1="48" y1="99" x2="92" y2="99" stroke="#252E35" strokeWidth="4" />
            <rect x="66" y="96.5" width="8" height="5" rx="1.2" fill={outfitAccent} stroke="#1D2E25" strokeWidth="1.3" />
          </g>
        ) : styleId === 'male_cool' ? (
          <g>
            {/* High-collar tailored long trench coat */}
            <path
              d="M46 75 Q70 72 94 75 L98 115 L74 115 L70 104 L66 115 L42 115 Z"
              fill={outfitColor}
              stroke="#1D2E25"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
            {/* Sharp double-breasted lapels & accent tie */}
            <polygon points="61,74 79,74 70,95" fill="#F3F5F8" />
            <polygon points="68,77 72,77 73,93 70,96 67,93" fill={outfitAccent} />
            <path d="M55 75 L66 92" stroke={outfitAccent} strokeWidth="2.2" strokeLinecap="round" />
            <path d="M85 75 L74 92" stroke={outfitAccent} strokeWidth="2.2" strokeLinecap="round" />
            {/* Coat belt */}
            <line x1="46" y1="98" x2="94" y2="98" stroke="#1D2E25" strokeWidth="3.2" />
            <circle cx="62" cy="105" r="2" fill={outfitAccent} />
            <circle cx="78" cy="105" r="2" fill={outfitAccent} />
          </g>
        ) : styleId === 'male_neutral' ? (
          <g>
            {/* Relaxed layered V-neck cardigan over shirt */}
            <rect
              x="46"
              y="74"
              width="48"
              height="39"
              rx="12"
              fill={outfitColor}
              stroke="#1D2E25"
              strokeWidth="2.6"
            />
            <polygon points="60,74 80,74 70,92" fill={outfitAccent} stroke="#1D2E25" strokeWidth="1.6" />
            <line x1="70" y1="92" x2="70" y2="112" stroke="#1D2E25" strokeWidth="1.8" />
            <circle cx="70" cy="98" r="2" fill={outfitAccent} />
            <circle cx="70" cy="105" r="2" fill={outfitAccent} />
          </g>
        ) : (
          <g>
            {/* male_sunny: Sporty layered academy vest */}
            <rect
              x="46"
              y="74"
              width="48"
              height="39"
              rx="13"
              fill={outfitColor}
              stroke="#1D2E25"
              strokeWidth="2.7"
            />
            <path
              d="M52 78 Q70 89 88 78"
              stroke={outfitAccent}
              strokeWidth="4.2"
              strokeLinecap="round"
            />
            <path
              d="M54 96 L70 103 L86 96"
              stroke={outfitAccent}
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect x="65" y="86" width="10" height="8" rx="2.5" fill={outfitAccent} opacity="0.92" />
          </g>
        )}

        {/* Arms */}
        <circle cx="43" cy="92" r="7.2" fill="#FCE1C8" stroke="#1D2E25" strokeWidth="2.3" />
        <circle cx="97" cy="92" r="7.2" fill="#FCE1C8" stroke="#1D2E25" strokeWidth="2.3" />

        {/* Weapon Layer (right hand) */}
        {app.weapon && (
          <g transform="translate(98, 90)">
            {wpVisual.includes('staff') || wpVisual.includes('wand') ? (
              <>
                <line x1="2" y1="22" x2="18" y2="-32" stroke={wpColor} strokeWidth="5.5" strokeLinecap="round" />
                <circle cx="19" cy="-35" r="9.5" fill={wpAccent} stroke={wpColor} strokeWidth="2.6" />
                <circle cx="19" cy="-35" r="4" fill="#FFFFFF" />
              </>
            ) : wpVisual.includes('bow') ? (
              <>
                <path
                  d="M4 -28 Q26 0 4 28"
                  stroke={wpColor}
                  strokeWidth="5"
                  fill="none"
                  strokeLinecap="round"
                />
                <line x1="4" y1="-26" x2="4" y2="26" stroke={wpAccent} strokeWidth="2" />
              </>
            ) : wpVisual.includes('claw') || wpVisual.includes('dagger') || wpVisual.includes('fang') ? (
              <>
                <polygon
                  points="4,-8 22,-22 14,4"
                  fill={wpColor}
                  stroke={wpAccent}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <polygon
                  points="8,4 26,-6 16,16"
                  fill={wpAccent}
                  stroke="#1D2E25"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </>
            ) : (
              <>
                <line x1="0" y1="14" x2="22" y2="-32" stroke={wpColor} strokeWidth="8.5" strokeLinecap="round" />
                <line x1="0" y1="14" x2="22" y2="-32" stroke={wpAccent} strokeWidth="2.5" strokeLinecap="round" />
                <line x1="-5" y1="3" x2="11" y2="11" stroke="#F4C542" strokeWidth="4.5" strokeLinecap="round" />
              </>
            )}
          </g>
        )}

        {/* Chibi Maple-Style Head */}
        <circle cx="70" cy="52" r="24" fill="#FCE1C8" stroke="#1D2E25" strokeWidth="2.8" />

        {/* ── Front Hair Bangs (tailored per Base Style) ── */}
        {styleId === 'female_cute' && (
          <g>
            {/* Full curved sweet bangs */}
            <path
              d="M46 51 C46 30, 94 30, 94 51 C88 45, 81 47, 75 45 C72 47, 68 47, 65 45 C59 47, 52 45, 46 51 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.2"
            />
            <path d="M46 50 Q44 62 49 69" stroke={hair} strokeWidth="4.6" strokeLinecap="round" />
            <path d="M94 50 Q96 62 91 69" stroke={hair} strokeWidth="4.6" strokeLinecap="round" />
          </g>
        )}

        {styleId === 'female_glam' && (
          <g>
            {/* Swept side-parted wavy glamorous bangs */}
            <path
              d="M46 53 C46 28, 94 28, 94 52 C88 43, 78 39, 64 41 C56 44, 50 49, 46 53 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.2"
            />
            <path d="M47 47 C43 58, 45 70, 50 75" stroke={hair} strokeWidth="5.2" strokeLinecap="round" />
            <path d="M93 48 C97 60, 95 72, 90 77" stroke={hair} strokeWidth="5.2" strokeLinecap="round" />
          </g>
        )}

        {styleId === 'female_androgynous' && (
          <g>
            {/* Sharp asymmetric swept bangs */}
            <path
              d="M46 50 C47 29, 93 29, 94 50 L87 43 L80 48 L72 39 L61 48 L54 43 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M46 49 L44 65" stroke={hair} strokeWidth="4.2" strokeLinecap="round" />
            <path d="M94 49 L95 62" stroke={hair} strokeWidth="3.8" strokeLinecap="round" />
          </g>
        )}

        {styleId === 'male_sunny' && (
          <g>
            {/* Energetic spiky bangs + signature bouncy ahoge */}
            <path
              d="M68 29 Q72 17 82 22 Q75 24 72 30"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <path
              d="M46 50 C47 29, 93 29, 94 50 L86 43 L79 47 L71 39 L63 47 L55 42 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          </g>
        )}

        {styleId === 'male_cool' && (
          <g>
            {/* Sleek dramatic side-swept bangs + silver ear stud */}
            <path
              d="M46 52 C46 28, 94 28, 94 51 L86 42 L76 47 L66 39 L55 50 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M46 50 L45 64" stroke={hair} strokeWidth="4" strokeLinecap="round" />
            {/* Silver stud earring */}
            <circle cx="46" cy="59" r="2.2" fill="#E9EEF5" stroke="#1D2E25" strokeWidth="1.2" />
          </g>
        )}

        {styleId === 'male_neutral' && (
          <g>
            {/* Soft wispy parted bangs */}
            <path
              d="M46 51 C47 30, 93 30, 94 51 C87 43, 78 44, 70 40 C62 44, 53 43, 46 51 Z"
              fill={hair}
              stroke="#1D2E25"
              strokeWidth="2.2"
            />
            <path d="M46 50 Q44 60 47 67" stroke={hair} strokeWidth="4.2" strokeLinecap="round" />
            <path d="M94 50 Q96 60 93 67" stroke={hair} strokeWidth="4.2" strokeLinecap="round" />
          </g>
        )}

        {/* ── Expressive Style-Specific Eyes, Brows & Mouth ── */}
        {styleId === 'female_cute' && (
          <g>
            <ellipse cx="60" cy="55" rx="4.1" ry="5.1" fill={styleDef.eyeColor} />
            <ellipse cx="80" cy="55" rx="4.1" ry="5.1" fill={styleDef.eyeColor} />
            <circle cx="61.5" cy="53.1" r="1.7" fill="#FFFFFF" />
            <circle cx="81.5" cy="53.1" r="1.7" fill="#FFFFFF" />
            <circle cx="58.7" cy="57.4" r="0.9" fill="#FFFFFF" />
            <circle cx="78.7" cy="57.4" r="0.9" fill="#FFFFFF" />
            {/* Cute subtle lashes */}
            <path d="M55.5 52 L54 50.5" stroke="#1D2E25" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M84.5 52 L86 50.5" stroke="#1D2E25" strokeWidth="1.6" strokeLinecap="round" />
            <ellipse cx="52" cy="60.5" rx="4.5" ry="2.6" fill="#F28FA4" opacity={styleDef.blushOpacity} />
            <ellipse cx="88" cy="60.5" rx="4.5" ry="2.6" fill="#F28FA4" opacity={styleDef.blushOpacity} />
            <path d="M66 62.5 Q70 66.5 74 62.5" stroke={styleDef.lipColor} strokeWidth="2.2" strokeLinecap="round" />
          </g>
        )}

        {styleId === 'female_glam' && (
          <g>
            {/* Arched brows */}
            <path d="M55 48 Q60 46 64 48.5" stroke="#1D2E25" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M76 48.5 Q80 46 85 48" stroke="#1D2E25" strokeWidth="1.6" strokeLinecap="round" />
            {/* Lifted sultry fox-almond eyes + winged eyeliner */}
            <ellipse cx="60" cy="55" rx="3.9" ry="4.0" fill={styleDef.eyeColor} />
            <ellipse cx="80" cy="55" rx="3.9" ry="4.0" fill={styleDef.eyeColor} />
            <path d="M55 53 Q60 50.5 64.5 53.5" stroke="#1D2E25" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M75.5 53.5 Q80 50.5 85 53" stroke="#1D2E25" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M55 53 L52.5 50.8" stroke="#1D2E25" strokeWidth="2" strokeLinecap="round" />
            <path d="M85 53 L87.5 50.8" stroke="#1D2E25" strokeWidth="2" strokeLinecap="round" />
            <circle cx="61.2" cy="53.6" r="1.35" fill="#FFFFFF" />
            <circle cx="81.2" cy="53.6" r="1.35" fill="#FFFFFF" />
            {/* Signature beauty mark (泪痣) */}
            <circle cx="84.5" cy="60.5" r="1.15" fill="#2B1C24" />
            <ellipse cx="52.5" cy="60" rx="4" ry="2.2" fill="#E8849A" opacity={styleDef.blushOpacity} />
            <ellipse cx="87.5" cy="60" rx="4" ry="2.2" fill="#E8849A" opacity={styleDef.blushOpacity} />
            {/* Glossy glam smile */}
            <path d="M65.5 63 Q70 66.2 74.5 62.6" stroke={styleDef.lipColor} strokeWidth="2.5" strokeLinecap="round" />
          </g>
        )}

        {styleId === 'female_androgynous' && (
          <g>
            {/* Clean straight brows */}
            <line x1="55" y1="49" x2="64" y2="49.8" stroke="#1D2E25" strokeWidth="1.9" strokeLinecap="round" />
            <line x1="76" y1="49.8" x2="85" y2="49" stroke="#1D2E25" strokeWidth="1.9" strokeLinecap="round" />
            <ellipse cx="60" cy="55" rx="3.4" ry="3.8" fill={styleDef.eyeColor} />
            <ellipse cx="80" cy="55" rx="3.4" ry="3.8" fill={styleDef.eyeColor} />
            <circle cx="61" cy="53.7" r="1.2" fill="#FFFFFF" />
            <circle cx="81" cy="53.7" r="1.2" fill="#FFFFFF" />
            <ellipse cx="52" cy="60" rx="3.5" ry="2" fill="#F29E8E" opacity={styleDef.blushOpacity} />
            <ellipse cx="88" cy="60" rx="3.5" ry="2" fill="#F29E8E" opacity={styleDef.blushOpacity} />
            {/* Confident slight smirk */}
            <path d="M66 63 Q71 65 75.5 61.8" stroke={styleDef.lipColor} strokeWidth="2.1" strokeLinecap="round" />
          </g>
        )}

        {styleId === 'male_sunny' && (
          <g>
            <ellipse cx="60" cy="54.5" rx="3.6" ry="4.4" fill={styleDef.eyeColor} />
            <ellipse cx="80" cy="54.5" rx="3.6" ry="4.4" fill={styleDef.eyeColor} />
            <circle cx="61.2" cy="53" r="1.4" fill="#FFFFFF" />
            <circle cx="81.2" cy="53" r="1.4" fill="#FFFFFF" />
            <ellipse cx="52" cy="59.5" rx="3.8" ry="2.2" fill="#F29E8E" opacity={styleDef.blushOpacity} />
            <ellipse cx="88" cy="59.5" rx="3.8" ry="2.2" fill="#F29E8E" opacity={styleDef.blushOpacity} />
            <path d="M64.5 62 Q70 67.2 75.5 62" stroke={styleDef.lipColor} strokeWidth="2.3" strokeLinecap="round" />
          </g>
        )}

        {styleId === 'male_cool' && (
          <g>
            {/* Sharp cool eyebrows */}
            <line x1="54.5" y1="48.5" x2="64.5" y2="50.5" stroke="#1D2E25" strokeWidth="2.1" strokeLinecap="round" />
            <line x1="75.5" y1="50.5" x2="85.5" y2="48.5" stroke="#1D2E25" strokeWidth="2.1" strokeLinecap="round" />
            {/* Narrow phoenix eyes */}
            <ellipse cx="60" cy="55.2" rx="3.6" ry="3.1" fill={styleDef.eyeColor} />
            <ellipse cx="80" cy="55.2" rx="3.6" ry="3.1" fill={styleDef.eyeColor} />
            <circle cx="61" cy="54.2" r="1.05" fill="#FFFFFF" />
            <circle cx="81" cy="54.2" r="1.05" fill="#FFFFFF" />
            {/* Cool smirk */}
            <path d="M66.5 63.5 Q71.5 64.5 75.5 62" stroke={styleDef.lipColor} strokeWidth="2.1" strokeLinecap="round" />
          </g>
        )}

        {styleId === 'male_neutral' && (
          <g>
            {/* Soft gentle brows & warm eyes */}
            <path d="M55 49.5 Q60 48 64 49.5" stroke="#1D2E25" strokeWidth="1.5" strokeLinecap="round" />
            <path d="M76 49.5 Q80 48 85 49.5" stroke="#1D2E25" strokeWidth="1.5" strokeLinecap="round" />
            <ellipse cx="60" cy="55" rx="3.4" ry="4.0" fill={styleDef.eyeColor} />
            <ellipse cx="80" cy="55" rx="3.4" ry="4.0" fill={styleDef.eyeColor} />
            <circle cx="61" cy="53.6" r="1.3" fill="#FFFFFF" />
            <circle cx="81" cy="53.6" r="1.3" fill="#FFFFFF" />
            <ellipse cx="52.5" cy="60" rx="3.6" ry="2.1" fill="#F29E8E" opacity={styleDef.blushOpacity} />
            <ellipse cx="87.5" cy="60" rx="3.6" ry="2.1" fill="#F29E8E" opacity={styleDef.blushOpacity} />
            <path d="M66 63 Q70 65.8 74 63" stroke={styleDef.lipColor} strokeWidth="2.1" strokeLinecap="round" />
          </g>
        )}

        {/* Cosmetic Hairpiece (always visible when worn!) OR Battle Hat (when !hideBattleHat) */}
        {app.cosmetics.hairpiece === 'cos_ribbon_bow' ? (
          <g>
            <path d="M70 31 C55 18, 42 26, 48 38 C56 42, 66 36, 70 33 Z" fill="#E0627F" stroke="#1D2E25" strokeWidth="2.2" />
            <path d="M70 31 C85 18, 98 26, 92 38 C84 42, 74 36, 70 33 Z" fill="#E0627F" stroke="#1D2E25" strokeWidth="2.2" />
            <circle cx="70" cy="32" r="5" fill="#FFF0F3" stroke="#1D2E25" strokeWidth="2" />
          </g>
        ) : app.cosmetics.hairpiece === 'cos_cat_ears' ? (
          <g>
            <path d="M47 39 L44 17 L61 30 Z" fill="#483D6B" stroke="#1D2E25" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M49 36 L47 22 L57 30 Z" fill="#F29BB0" />
            <path d="M93 39 L96 17 L79 30 Z" fill="#483D6B" stroke="#1D2E25" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M91 36 L93 22 L83 30 Z" fill="#F29BB0" />
            <circle cx="84" cy="32" r="4" fill="#F4C542" stroke="#1D2E25" strokeWidth="1.6" />
          </g>
        ) : app.cosmetics.hairpiece === 'cos_flower_crown' ? (
          <g>
            <path d="M45 36 Q70 26 95 36" stroke="#4D9E63" strokeWidth="5.5" strokeLinecap="round" fill="none" />
            <circle cx="51" cy="34" r="5.5" fill="#F4A2B8" stroke="#1D2E25" strokeWidth="1.6" />
            <circle cx="51" cy="34" r="2" fill="#FCE588" />
            <circle cx="70" cy="29" r="6" fill="#FFF5F7" stroke="#1D2E25" strokeWidth="1.6" />
            <circle cx="70" cy="29" r="2.2" fill="#F4C542" />
            <circle cx="89" cy="34" r="5.5" fill="#F4A2B8" stroke="#1D2E25" strokeWidth="1.6" />
            <circle cx="89" cy="34" r="2" fill="#FCE588" />
          </g>
        ) : !app.hideBattleHat && app.hat ? (
          <g>
            {hatVisual === 'mushroom_hat' && (
              <>
                <path
                  d="M36 42 C36 16, 104 16, 104 42 Z"
                  fill={hatColor}
                  stroke="#1D2E25"
                  strokeWidth="2.6"
                />
                <circle cx="55" cy="30" r="6" fill={hatAccent} />
                <circle cx="76" cy="24" r="5" fill={hatAccent} />
                <circle cx="88" cy="34" r="4.5" fill={hatAccent} />
              </>
            )}
            {hatVisual === 'wizard_hat' && (
              <>
                <ellipse cx="70" cy="36" rx="34" ry="8" fill={hatColor} stroke="#1D2E25" strokeWidth="2.5" />
                <polygon
                  points="46,35 72,6 94,35"
                  fill={hatColor}
                  stroke="#1D2E25"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <polygon points="70,18 72,24 78,24 73,27 75,33 70,29 65,33 67,27 62,24 68,24" fill={hatAccent} />
              </>
            )}
            {hatVisual === 'ranger_feather' && (
              <>
                <path
                  d="M42 38 C46 18, 94 18, 98 38 Z"
                  fill={hatColor}
                  stroke="#1D2E25"
                  strokeWidth="2.5"
                />
                <path
                  d="M84 26 C98 10, 112 14, 102 30 Z"
                  fill={hatAccent}
                  stroke="#1D2E25"
                  strokeWidth="2.2"
                />
              </>
            )}
            {hatVisual === 'bamboo_hat' && (
              <>
                <polygon
                  points="26,38 70,14 114,38"
                  fill={hatColor}
                  stroke={hatAccent}
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                />
                <line x1="34" y1="36" x2="106" y2="36" stroke={hatAccent} strokeWidth="2.5" />
              </>
            )}
            {hatVisual === 'crown_circlet' && (
              <>
                <polygon
                  points="46,36 52,16 62,28 70,12 78,28 88,16 94,36"
                  fill={hatColor}
                  stroke="#1D2E25"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <circle cx="70" cy="24" r="3.5" fill={hatAccent} />
              </>
            )}
            {hatVisual === 'leaf_cap' && (
              <>
                <path
                  d="M44 40 C46 20, 94 20, 96 40 Z"
                  fill={hatColor}
                  stroke={hatAccent}
                  strokeWidth="2.5"
                />
                <path
                  d="M70 22 C74 10, 90 12, 86 22 C80 25, 74 24, 70 22 Z"
                  fill="#7BD17E"
                  stroke={hatAccent}
                  strokeWidth="2"
                />
              </>
            )}
          </g>
        ) : null}
      </svg>
    </div>
  );
}

/* ── Live Canvas Hero Renderer (matches Paper-Doll 1:1 in 2D Platformer) ──── */

export function drawHeroOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  facing: 1 | -1,
  appearance: HeroAppearance,
  opts: {
    walkPhase: number;
    attackAnim: number; // 0..1
    climbing: boolean;
    invuln: boolean;
    shieldActive: boolean;
    isAirborne: boolean;
  }
) {
  if (opts.invuln) return;

  const styleId = appearance.avatarBaseStyle;
  const styleDef = appearance.baseStyleDef;
  const useBaseColors = appearance.outfitLookMode === 'base_style' || !appearance.outfit;
  const outfitColor = useBaseColors
    ? styleDef.signaturePrimaryColor
    : (appearance.outfit?.primaryColor ?? styleDef.signaturePrimaryColor);
  const outfitAccent = useBaseColors
    ? styleDef.signatureAccentColor
    : (appearance.outfit?.accentColor ?? styleDef.signatureAccentColor);

  const capeColor = appearance.cape?.primaryColor ?? '#D99B4E';
  const hatColor = appearance.hat?.primaryColor ?? '#56A868';
  const hatAccent = appearance.hat?.accentColor ?? '#2C693B';
  const wpColor = appearance.weapon?.primaryColor ?? '#C9935B';
  const wpAccent = appearance.weapon?.accentColor ?? '#7A4E22';
  const wpVisual = appearance.weapon?.visual ?? 'wooden_sword';
  const hatVisual = appearance.hat?.visual ?? 'leaf_cap';
  const hair = appearance.hairColor || styleDef.recommendedHairColor;

  ctx.save();
  ctx.translate(x, y);

  // Medal Title above head (unflipped!)
  if (appearance.medalTitle) {
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    const w = Math.max(66, appearance.medalTitle.length * 12 + 16);
    ctx.beginPath();
    ctx.roundRect(-w / 2, -62, w, 17, 5);
    ctx.fill();
    ctx.fillStyle = appearance.medalColor;
    ctx.fillText(`«${appearance.medalTitle}»`, 0, -50);
  }

  // Ground shadow
  if (!opts.isAirborne && !opts.climbing) {
    ctx.fillStyle = 'rgba(29,46,37,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Active Holy Aegis / Shield Scroll bubble
  if (opts.shieldActive) {
    ctx.strokeStyle = '#F4C542';
    ctx.fillStyle = 'rgba(244, 197, 66, 0.16)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -22, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Star Force Aura ring
  if (appearance.totalStars >= 8) {
    ctx.strokeStyle = 'rgba(244, 197, 66, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -1, 21, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cosmetic Aura on Canvas
  if (appearance.cosmetics.aura === 'cos_sakura_petals') {
    ctx.fillStyle = 'rgba(240, 155, 180, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, -1, 24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F4A8BE';
    ctx.beginPath();
    ctx.arc(-18, -28 + Math.sin(opts.walkPhase) * 3, 3, 0, Math.PI * 2);
    ctx.arc(19, -34 - Math.sin(opts.walkPhase) * 3, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else if (appearance.cosmetics.aura === 'cos_music_notes') {
    ctx.strokeStyle = 'rgba(74, 121, 199, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -1, 23, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '700 11px sans-serif';
    ctx.fillStyle = '#4A79C7';
    ctx.fillText('♪', -20, -30 + Math.sin(opts.walkPhase) * 3);
    ctx.fillStyle = '#D98218';
    ctx.fillText('♫', 16, -34 - Math.sin(opts.walkPhase) * 3);
  }

  ctx.scale(facing, 1);

  const bob = opts.isAirborne ? -2 : Math.sin(opts.walkPhase) * 2;
  const legSwing = opts.isAirborne ? 4 : Math.sin(opts.walkPhase) * 4;

  // Cosmetic Wing / Cape fluttering behind
  if (appearance.cosmetics.wing === 'cos_butterfly_wings') {
    ctx.fillStyle = 'rgba(99, 196, 167, 0.85)';
    ctx.strokeStyle = '#1F7A61';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-14, -22 + bob, 11, 7, -0.4, 0, Math.PI * 2);
    ctx.ellipse(-12, -12 + bob, 8, 5.5, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (appearance.cosmetics.wing === 'cos_angel_wings') {
    ctx.fillStyle = '#FFFDF8';
    ctx.strokeStyle = '#D9A84E';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-6, -24 + bob);
    ctx.quadraticCurveTo(-24, -34 + bob, -20, -10 + bob);
    ctx.quadraticCurveTo(-12, -12 + bob, -6, -15 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (appearance.cosmetics.wing === 'cos_star_cloak') {
    ctx.fillStyle = '#586CB8';
    ctx.strokeStyle = '#F4C542';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-6, -24 + bob);
    ctx.lineTo(-22 - Math.abs(legSwing) * 0.4, -3 + bob);
    ctx.lineTo(-2, -6 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (appearance.cape) {
    ctx.fillStyle = capeColor;
    ctx.strokeStyle = '#1D2E25';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-6, -24 + bob);
    ctx.lineTo(-19 - Math.abs(legSwing) * 0.4, -4 + bob);
    ctx.lineTo(-2, -6 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Back hair on Canvas (for long/twintail/wolf styles)
  if (styleId === 'female_cute') {
    ctx.fillStyle = hair;
    ctx.strokeStyle = '#1D2E25';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-12, -26 + bob, 5.5, 10, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (styleId === 'female_glam') {
    ctx.fillStyle = hair;
    ctx.strokeStyle = '#1D2E25';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, -36 + bob);
    ctx.quadraticCurveTo(-18, -22 + bob, -13, -7 + bob);
    ctx.lineTo(4, -9 + bob);
    ctx.lineTo(7, -34 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (styleId === 'female_androgynous' || styleId === 'male_cool') {
    ctx.fillStyle = hair;
    ctx.strokeStyle = '#1D2E25';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-9, -35 + bob);
    ctx.lineTo(-15, -20 + bob);
    ctx.lineTo(-6, -21 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Legs
  ctx.fillStyle = styleId === 'female_glam' || styleId === 'male_cool' ? '#261F28' : '#473A32';
  ctx.strokeStyle = '#1D2E25';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-8 - legSwing * 0.5, -10, 6, 10, 3);
  ctx.roundRect(2 + legSwing * 0.5, -10, 6, 10, 3);
  ctx.fill();
  ctx.stroke();

  // Outfit Body (skirt flare vs coat vs vest)
  ctx.fillStyle = outfitColor;
  ctx.beginPath();
  if (styleId === 'female_cute' || styleId === 'female_glam') {
    ctx.moveTo(-9, -25 + bob);
    ctx.lineTo(9, -25 + bob);
    ctx.lineTo(13, -8 + bob);
    ctx.lineTo(-13, -8 + bob);
    ctx.closePath();
  } else if (styleId === 'male_cool') {
    ctx.moveTo(-11, -26 + bob);
    ctx.lineTo(11, -26 + bob);
    ctx.lineTo(13, -6 + bob);
    ctx.lineTo(-13, -6 + bob);
    ctx.closePath();
  } else {
    ctx.roundRect(-11, -26 + bob, 22, 18, 7);
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = outfitAccent;
  ctx.fillRect(-5, -22 + bob, 10, 4);

  // Chibi Head
  ctx.fillStyle = '#FCE1C8';
  ctx.beginPath();
  ctx.arc(0, -34 + bob, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair & Eyes
  ctx.fillStyle = hair;
  ctx.beginPath();
  ctx.arc(0, -37 + bob, 12.2, Math.PI, 0);
  ctx.fill();

  // Ahoge for male_sunny
  if (styleId === 'male_sunny') {
    ctx.strokeStyle = hair;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -47 + bob);
    ctx.quadraticCurveTo(5, -53 + bob, 8, -49 + bob);
    ctx.stroke();
  }

  ctx.fillStyle = styleDef.eyeColor;
  ctx.beginPath();
  if (styleId === 'male_cool') {
    ctx.ellipse(4.5, -33 + bob, 2.4, 1.7, 0, 0, Math.PI * 2);
    ctx.ellipse(-2, -33 + bob, 2.1, 1.6, 0, 0, Math.PI * 2);
  } else {
    ctx.arc(4.5, -33 + bob, 2.2, 0, Math.PI * 2);
    ctx.arc(-2, -33 + bob, 2.0, 0, Math.PI * 2);
  }
  ctx.fill();

  if (styleId === 'female_glam') {
    ctx.fillStyle = '#2B1C24';
    ctx.beginPath();
    ctx.arc(6.2, -30 + bob, 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cosmetic Hairpiece OR Battle Hat (when !hideBattleHat)
  if (appearance.cosmetics.hairpiece === 'cos_ribbon_bow') {
    ctx.fillStyle = '#E0627F';
    ctx.strokeStyle = '#1D2E25';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-6, -45 + bob, 6, 4, -0.3, 0, Math.PI * 2);
    ctx.ellipse(6, -45 + bob, 6, 4, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFF0F3';
    ctx.beginPath();
    ctx.arc(0, -45 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (appearance.cosmetics.hairpiece === 'cos_cat_ears') {
    ctx.fillStyle = '#483D6B';
    ctx.strokeStyle = '#1D2E25';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-10, -42 + bob);
    ctx.lineTo(-11, -54 + bob);
    ctx.lineTo(-2, -45 + bob);
    ctx.closePath();
    ctx.moveTo(10, -42 + bob);
    ctx.lineTo(11, -54 + bob);
    ctx.lineTo(2, -45 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (appearance.cosmetics.hairpiece === 'cos_flower_crown') {
    ctx.strokeStyle = '#4D9E63';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -37 + bob, 12, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.fillStyle = '#F4A2B8';
    ctx.beginPath();
    ctx.arc(-8, -44 + bob, 3.2, 0, Math.PI * 2);
    ctx.arc(0, -47 + bob, 3.5, 0, Math.PI * 2);
    ctx.arc(8, -44 + bob, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (!appearance.hideBattleHat && appearance.hat) {
    ctx.fillStyle = hatColor;
    ctx.strokeStyle = '#1D2E25';
    ctx.lineWidth = 1.8;
    if (hatVisual === 'wizard_hat') {
      ctx.beginPath();
      ctx.moveTo(-14, -41 + bob);
      ctx.lineTo(1, -59 + bob);
      ctx.lineTo(14, -41 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hatVisual === 'bamboo_hat') {
      ctx.beginPath();
      ctx.moveTo(-19, -40 + bob);
      ctx.lineTo(0, -52 + bob);
      ctx.lineTo(19, -40 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (hatVisual === 'crown_circlet') {
      ctx.beginPath();
      ctx.moveTo(-10, -42 + bob);
      ctx.lineTo(-7, -53 + bob);
      ctx.lineTo(0, -47 + bob);
      ctx.lineTo(7, -53 + bob);
      ctx.lineTo(10, -42 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, -41 + bob, 14, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (hatVisual === 'mushroom_hat') {
        ctx.fillStyle = hatAccent;
        ctx.beginPath();
        ctx.arc(-4, -47 + bob, 3, 0, Math.PI * 2);
        ctx.arc(5, -46 + bob, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Weapon swing animation
  if (appearance.weapon) {
    ctx.save();
    ctx.translate(10, -18 + bob);
    const swingAngle = opts.attackAnim > 0 ? -0.9 + opts.attackAnim * 2.1 : -0.35;
    ctx.rotate(swingAngle);
    if (wpVisual.includes('bow')) {
      ctx.strokeStyle = wpColor;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(2, 0, 12, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    } else if (wpVisual.includes('staff') || wpVisual.includes('wand')) {
      ctx.strokeStyle = wpColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.lineTo(12, -16);
      ctx.stroke();
      ctx.fillStyle = wpAccent;
      ctx.beginPath();
      ctx.arc(13, -18, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = wpColor;
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.lineTo(18, -14);
      ctx.stroke();
      ctx.strokeStyle = wpAccent;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 4);
      ctx.lineTo(18, -14);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}
