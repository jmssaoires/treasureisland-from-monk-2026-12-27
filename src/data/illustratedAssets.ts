import type { PartnerId } from '../types';
import heroFloatingIslandsImg from '../assets/images/hero_floating_islands_1798458125595.jpg';
import partnerLunaPortraitImg from '../assets/images/partner_luna_portrait_1798458122731.jpg';
import partnerMokoPortraitImg from '../assets/images/partner_moko_portrait_1798458131351.jpg';
import partnerKuriPortraitImg from '../assets/images/partner_kuri_portrait_1798458138046.jpg';
import zhongkaoAcademyBannerImg from '../assets/images/zhongkao_academy_banner_1798458132825.jpg';
import treehouseCozyBackdropImg from '../assets/images/treehouse_cozy_backdrop_1798458131437.jpg';

/**
 * Curated storybook watercolor illustrations generated for 《语境浮岛》.
 * Bundled via Vite static imports so both dev and production builds resolve cleanly.
 * Client-side UI ONLY — never import this module in server.ts or shared server utilities.
 */
export const ILLUSTRATED_ASSETS = {
  heroFloatingIslands: heroFloatingIslandsImg,
  treehouseBackdrop: treehouseCozyBackdropImg,
  zhongkaoBanner: zhongkaoAcademyBannerImg,
} as const;

export const PARTNER_PORTRAIT_URLS: Record<PartnerId, string> = {
  luna: partnerLunaPortraitImg,
  moko: partnerMokoPortraitImg,
  kuri: partnerKuriPortraitImg,
};
