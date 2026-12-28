import type { PartnerId } from '../types';

export interface AiPartnerChatTurn {
  role: 'user' | 'partner';
  text: string;
}

export interface AiPartnerChatResponse {
  replyEn: string;
  replyZh: string;
  coachTipZh: string;
  upgradedEn: string;
  praiseTag: string;
  score: number;
}

export interface AiStoryParagraph {
  en: string;
  zh: string;
}

export interface AiStoryBlank {
  id: string;
  sentenceWithBlank: string;
  answerWord: string;
  options: string[];
  hintZh: string;
}

export interface AiMistakeStoryResponse {
  titleEn: string;
  titleZh: string;
  targetWords: string[];
  paragraphs: AiStoryParagraph[];
  blanks: AiStoryBlank[];
}

export async function sendAiPartnerChat(params: {
  partnerId: PartnerId;
  topic: string;
  weatherNameZh?: string;
  history: AiPartnerChatTurn[];
  userMessage: string;
}): Promise<AiPartnerChatResponse> {
  const res = await fetch('/api/ai/partner-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<AiPartnerChatResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `伙伴对话请求失败 (${res.status})`);
  }
  return {
    replyEn: data.replyEn || "That's awesome! Tell me more about your island day!",
    replyZh: data.replyZh || '太棒啦！再多跟我聊聊你在浮岛上的一天吧！',
    coachTipZh: data.coachTipZh || '表达很自然，继续大胆用英语交流！',
    upgradedEn: data.upgradedEn || params.userMessage,
    praiseTag: data.praiseTag || '勇敢开口',
    score: typeof data.score === 'number' ? data.score : 80,
  };
}

export interface AiPartnerVoiceChatResponse extends AiPartnerChatResponse {
  transcriptEn: string;
  pronunciationScore: number;
}

export interface ZhongkaoEssayHighlight {
  sentence: string;
  praiseZh: string;
}

export interface ZhongkaoEssayCorrection {
  original: string;
  improved: string;
  reasonZh: string;
}

export interface ZhongkaoEssayGradeResponse {
  totalScore: number; // 0..15
  percentScore: number; // 0..100
  bandLabel: string;
  contentScore: number; // 0..5
  languageScore: number; // 0..5
  structureScore: number; // 0..5
  overallCommentZh: string;
  highlights: ZhongkaoEssayHighlight[];
  corrections: ZhongkaoEssayCorrection[];
  modelEssayEn: string;
}

export async function sendAiPartnerVoiceChat(params: {
  partnerId: PartnerId;
  topic: string;
  weatherNameZh?: string;
  history: AiPartnerChatTurn[];
  audioBase64: string;
  mimeType: string;
}): Promise<AiPartnerVoiceChatResponse> {
  const res = await fetch('/api/ai/partner-voice-chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<AiPartnerVoiceChatResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `语音直聊请求失败 (${res.status})`);
  }
  return {
    transcriptEn: data.transcriptEn || '(Spoken English)',
    replyEn: data.replyEn || 'That sounded lovely! Tell me a little more about it!',
    replyZh: data.replyZh || '听起来真棒！再跟我多聊聊吧！',
    coachTipZh: data.coachTipZh || '敢于开口用英语聊天已经非常优秀，继续保持！',
    upgradedEn: data.upgradedEn || data.transcriptEn || '',
    praiseTag: data.praiseTag || '语音达人',
    score: typeof data.score === 'number' ? data.score : 82,
    pronunciationScore: typeof data.pronunciationScore === 'number' ? data.pronunciationScore : 80,
  };
}

export async function gradeZhongkaoEssay(params: {
  topicTitle: string;
  requirements?: string;
  essayText: string;
}): Promise<ZhongkaoEssayGradeResponse> {
  const res = await fetch('/api/ai/essay-grade', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<ZhongkaoEssayGradeResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `AI 作文批改失败 (${res.status})`);
  }
  return {
    totalScore: typeof data.totalScore === 'number' ? data.totalScore : 11,
    percentScore: typeof data.percentScore === 'number' ? data.percentScore : 73,
    bandLabel: data.bandLabel || '二档 · 良好达标',
    contentScore: typeof data.contentScore === 'number' ? data.contentScore : 4,
    languageScore: typeof data.languageScore === 'number' ? data.languageScore : 4,
    structureScore: typeof data.structureScore === 'number' ? data.structureScore : 3,
    overallCommentZh: data.overallCommentZh || '整体扣题清晰，继续丰富句型与连接词会更高分！',
    highlights: Array.isArray(data.highlights) ? data.highlights : [],
    corrections: Array.isArray(data.corrections) ? data.corrections : [],
    modelEssayEn: data.modelEssayEn || '',
  };
}

export async function generateAiMistakeStory(
  words: Array<{ word: string; meaning: string; pos?: string }>
): Promise<AiMistakeStoryResponse> {
  const res = await fetch('/api/ai/mistake-story', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ words }),
  });
  const data = (await res.json().catch(() => ({}))) as Partial<AiMistakeStoryResponse> & {
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || `生成微故事失败 (${res.status})`);
  }
  return {
    titleEn: data.titleEn || 'Floating Island Adventure',
    titleZh: data.titleZh || '浮岛奇遇记',
    targetWords: Array.isArray(data.targetWords) ? data.targetWords : words.map((w) => w.word),
    paragraphs: Array.isArray(data.paragraphs) ? data.paragraphs : [],
    blanks: Array.isArray(data.blanks) ? data.blanks : [],
  };
}
