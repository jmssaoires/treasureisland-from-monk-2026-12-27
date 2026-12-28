import type { PronunciationEvalResult, PronunciationGrade } from '../types';

export interface VoiceRecordingResult {
  audioBase64: string;
  mimeType: string;
  durationMs: number;
}

export interface PronunciationPowerEffect {
  grade: PronunciationGrade;
  spellName: string;
  damageMult: number;
  bossBreakBonus: number;
  bonusCoins: number;
  bonusExp: number;
  grantShield: boolean;
  healHpPct: number;
  healMpPct: number;
  guaranteedCrit: boolean;
  color: string;
  softBg: string;
  borderColor: string;
  summary: string;
}

export const PRONUNCIATION_POWER_TABLE: Record<PronunciationGrade, PronunciationPowerEffect> = {
  S: {
    grade: 'S',
    spellName: '天籁破空斩',
    damageMult: 3.0,
    bossBreakBonus: 45,
    bonusCoins: 24,
    bonusExp: 32,
    grantShield: true,
    healHpPct: 0.22,
    healMpPct: 0.35,
    guaranteedCrit: true,
    color: '#B87614',
    softBg: '#FFF8E4',
    borderColor: '#E6B85C',
    summary: '3.0× 必暴击秒杀 · Boss破防 +45% · 护盾+1 · 额外双倍枫币与魔方掉率',
  },
  A: {
    grade: 'A',
    spellName: '疾风共鸣击',
    damageMult: 2.0,
    bossBreakBonus: 28,
    bonusCoins: 14,
    bonusExp: 20,
    grantShield: false,
    healHpPct: 0.1,
    healMpPct: 0.2,
    guaranteedCrit: true,
    color: '#1F8A5B',
    softBg: '#EDF7E8',
    borderColor: '#9CD4B5',
    summary: '2.0× 必暴击重创 · Boss破防 +28% · 回复魔力并掉落额外枫币',
  },
  B: {
    grade: 'B',
    spellName: '蓄力音波弹',
    damageMult: 1.25,
    bossBreakBonus: 14,
    bonusCoins: 6,
    bonusExp: 10,
    grantShield: false,
    healHpPct: 0,
    healMpPct: 0.08,
    guaranteedCrit: false,
    color: '#256B7D',
    softBg: '#EAF6FA',
    borderColor: '#9ACBD8',
    summary: '1.25× 音波打击 · Boss破防 +14% · 高亮锁定目标词怪',
  },
  C: {
    grade: 'C',
    spellName: '咏唱失谐',
    damageMult: 0,
    bossBreakBonus: 0,
    bonusCoins: 0,
    bonusExp: 0,
    grantShield: false,
    healHpPct: 0,
    healMpPct: 0,
    guaranteedCrit: false,
    color: '#C94A38',
    softBg: '#FCEAE7',
    borderColor: '#E8A59C',
    summary: '未触发法术（不扣血）· 听听原声示范再大声读一遍！',
  },
};

export function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
    'audio/ogg',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return 'audio/webm';
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const comma = res.indexOf(',');
      resolve(comma !== -1 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(new Error('读取录音数据失败'));
    reader.readAsDataURL(blob);
  });
}

export async function evaluatePronunciationWithAI(params: {
  audioBase64: string;
  mimeType: string;
  targetText: string;
  mode: 'word' | 'sentence';
  meaningZh?: string;
}): Promise<PronunciationEvalResult> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 25000);
  let res: Response;
  try {
    res = await fetch('/api/pronunciation-eval', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('AI 语音评测超时，请检查网络或重试');
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string' && data.error
        ? data.error
        : `语音评测请求失败 (${res.status})`
    );
  }

  const clampPct = (v: unknown) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(100, Math.round(n)));
  };

  return {
    score: clampPct(data.score),
    accuracy: clampPct(data.accuracy),
    fluency: clampPct(data.fluency),
    completeness: clampPct(data.completeness),
    grade: (['S', 'A', 'B', 'C'].includes(String(data.grade))
      ? String(data.grade)
      : 'C') as PronunciationGrade,
    heardText: String(data.heardText ?? ''),
    feedbackZh: String(data.feedbackZh ?? ''),
    mispronouncedWords: Array.isArray(data.mispronouncedWords)
      ? data.mispronouncedWords.map(String)
      : [],
  };
}
