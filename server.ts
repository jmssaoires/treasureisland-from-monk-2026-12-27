import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/ogg',
  'audio/wav',
  'audio/mpeg',
  'audio/aac',
  'audio/x-m4a',
]);

let cachedAiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAiClient;
}

function normalizeAudioMime(raw: string): string | null {
  const base = raw.split(';')[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIMES.has(base)) return null;
  return base === 'audio/x-m4a' ? 'audio/mp4' : base;
}

function clampScore(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

const DATA_DIR = path.resolve(__dirname, 'data');
const BUG_LOG_FILE = path.join(DATA_DIR, 'bug-reports.jsonl');
const ALLOWED_WEBHOOK_HOSTS = new Set([
  'open.feishu.cn',
  'open.larksuite.com',
  'qyapi.weixin.qq.com',
  'oapi.dingtalk.com',
]);
const ALLOWED_CATEGORIES = new Set(['crash', 'runtime', 'audio', 'content', 'ui', 'other']);
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string, maxPerMin = 20): boolean {
  const now = Date.now();
  const hits = (ipHits.get(ip) || []).filter((t) => now - t < 60_000);
  if (hits.length >= maxPerMin) {
    ipHits.set(ip, hits);
    return true;
  }
  hits.push(now);
  ipHits.set(ip, hits);
  if (ipHits.size > 500) {
    for (const [k, v] of ipHits) {
      if (v.every((t) => now - t >= 60_000)) ipHits.delete(k);
    }
  }
  return false;
}

function isAllowedWebhook(rawUrl: string | undefined): URL | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'https:' || !ALLOWED_WEBHOOK_HOSTS.has(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

function formatWebhookText(entry: Record<string, unknown>): string {
  const env = (entry.env ?? {}) as Record<string, unknown>;
  const device = env.isDouyin ? '抖音内置浏览器' : env.isMobile ? '手机浏览器' : '桌面浏览器';
  const crumbs = Array.isArray(entry.breadcrumbs) ? entry.breadcrumbs.slice(-5).join(' → ') : '';
  return [
    `【试玩报错】${entry.source === 'auto' ? '自动捕获' : '玩家反馈'} · ${entry.category}`,
    `页面：${entry.screen}${entry.unitInfo ? `（${entry.unitInfo}）` : ''}`,
    `描述：${entry.message}`,
    `设备：${device} · ${env.viewport || ''} · Speech=${env.hasSpeech ? `有(${env.englishVoiceCount})` : '无'}`,
    crumbs ? `轨迹：${crumbs}` : '',
    entry.stack ? `堆栈：${String(entry.stack).slice(0, 260)}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

async function relayToDomesticWebhooks(entry: Record<string, unknown>) {
  const text = formatWebhookText(entry);
  const candidates: Array<{ url: URL | null; body: Record<string, unknown> }> = [
    { url: isAllowedWebhook(process.env.FEISHU_WEBHOOK_URL), body: { msg_type: 'text', content: { text } } },
    { url: isAllowedWebhook(process.env.WECOM_WEBHOOK_URL), body: { msgtype: 'text', text: { content: text } } },
    { url: isAllowedWebhook(process.env.DINGTALK_WEBHOOK_URL), body: { msgtype: 'text', text: { content: text } } },
  ];
  const targets = candidates.filter((t): t is { url: URL; body: Record<string, unknown> } => t.url !== null);

  await Promise.allSettled(
    targets.map((t) =>
      fetchWithTimeout(
        t.url.toString(),
        { 'Content-Type': 'application/json' },
        5000,
        'POST',
        JSON.stringify(t.body)
      )
    )
  );
}

const OWNER_RE = /^[A-Za-z0-9_.-]{1,100}$/;
const REPO_RE = /^[A-Za-z0-9_.-]{1,100}$/;
const BRANCH_RE = /^[A-Za-z0-9_.\-/]{1,120}$/;

function isSafeSegment(seg: string): boolean {
  return seg !== '.' && seg !== '..' && !seg.includes('..');
}

function parseRepoInput(raw: string): { owner: string; repo: string; branch?: string } | null {
  const trimmed = raw.trim().replace(/\/+$/, '');
  const fullMatch = trimmed.match(
    /^https?:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)(?:\/tree\/([A-Za-z0-9_.\-/]+))?/i
  );
  if (fullMatch) {
    const owner = fullMatch[1];
    const repo = fullMatch[2].replace(/\.git$/i, '');
    const branch = fullMatch[3];
    if (
      OWNER_RE.test(owner) &&
      REPO_RE.test(repo) &&
      isSafeSegment(owner) &&
      isSafeSegment(repo) &&
      (!branch || !branch.includes('..'))
    ) {
      return { owner, repo, branch };
    }
    return null;
  }
  const shortMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (
    shortMatch &&
    OWNER_RE.test(shortMatch[1]) &&
    REPO_RE.test(shortMatch[2]) &&
    isSafeSegment(shortMatch[1]) &&
    isSafeSegment(shortMatch[2].replace(/\.git$/i, ''))
  ) {
    return { owner: shortMatch[1], repo: shortMatch[2].replace(/\.git$/i, '') };
  }
  return null;
}

function isSafeRepoPath(filePath: string): boolean {
  if (!filePath || filePath.length > 500) return false;
  if (filePath.includes('..') || filePath.startsWith('/') || filePath.includes('\\')) return false;
  return true;
}

function classifyFile(filePath: string): 'data' | 'pdf' | 'markdown' | null {
  const lower = filePath.toLowerCase();
  const base = lower.split('/').pop() || lower;
  if (lower.endsWith('.json') || lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    if (
      /^(catalog|index|manifest|schema|package|package-lock|tsconfig|metadata)\.json$/.test(base) ||
      base.includes('sha256') ||
      base.includes('license')
    ) {
      return null;
    }
    return 'data';
  }
  if (lower.endsWith('.md')) return 'markdown';
  if (lower.endsWith('.pdf')) return 'pdf';
  return null;
}

async function fetchWithTimeout(
  url: string,
  headers: Record<string, string>,
  timeoutMs = 10000,
  method = 'GET',
  body?: string
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { method, headers, body, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function startServer() {
  const app = express();
  const defaultJsonParser = express.json({ limit: '1mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/pronunciation-eval' || req.path === '/api/ai/partner-voice-chat') {
      return next();
    }
    return defaultJsonParser(req, res, next);
  });

  const githubHeaders: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'ContextIslandsAdventure/1.0',
  };

  app.get('/api/github/tree', async (req, res) => {
    try {
      const repoParam = String(req.query.repo || '');
      const requestedBranch = String(req.query.branch || '').trim();
      const parsed = parseRepoInput(repoParam);
      if (!parsed) {
        return res.status(400).json({ error: '请输入有效的公开 GitHub 仓库链接，例如 https://github.com/owner/repo' });
      }

      const { owner, repo } = parsed;
      let branch = requestedBranch || parsed.branch || '';

      if (branch && (!BRANCH_RE.test(branch) || branch.includes('..'))) {
        return res.status(400).json({ error: '分支名称格式不正确' });
      }

      if (!branch) {
        const repoRes = await fetchWithTimeout(
          `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
          githubHeaders
        );
        if (repoRes.status === 404) {
          return res.status(404).json({ error: '未找到该公开仓库，请确认链接是否正确且仓库已设为公开' });
        }
        if (repoRes.status === 403) {
          return res.status(429).json({ error: 'GitHub 接口请求暂时达到频率上限，请稍后再试' });
        }
        if (!repoRes.ok) {
          return res.status(502).json({ error: `读取仓库信息失败 (${repoRes.status})` });
        }
        const repoMeta = (await repoRes.json()) as { default_branch?: string };
        branch = repoMeta.default_branch || 'main';
      }

      const treeRes = await fetchWithTimeout(
        `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
        githubHeaders
      );
      if (!treeRes.ok) {
        return res.status(502).json({ error: `读取仓库目录失败 (${treeRes.status})` });
      }

      const treeJson = (await treeRes.json()) as {
        truncated?: boolean;
        tree?: Array<{ path: string; type: string; size?: number }>;
      };

      const files = (treeJson.tree || [])
        .filter((item) => item.type === 'blob')
        .map((item) => {
          const kind = classifyFile(item.path);
          if (!kind) return null;
          const encodedPath = item.path
            .split('/')
            .map((seg) => encodeURIComponent(seg))
            .join('/');
          return {
            path: item.path,
            name: item.path.split('/').pop() || item.path,
            size: item.size || 0,
            kind,
            rawUrl: `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${encodedPath}`,
            htmlUrl: `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/blob/${encodeURIComponent(branch)}/${encodedPath}`,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      return res.json({
        owner,
        repo,
        branch,
        truncated: Boolean(treeJson.truncated),
        files,
      });
    } catch {
      return res.status(500).json({ error: '连接 GitHub 超时或网络异常，请稍后重试' });
    }
  });

  app.get('/api/github/file', async (req, res) => {
    try {
      const repoParam = String(req.query.repo || '');
      const parsed = parseRepoInput(repoParam);
      const branch = String(req.query.branch || '').trim() || parsed?.branch || 'main';
      const filePath = String(req.query.path || '').trim();

      if (!parsed || !BRANCH_RE.test(branch) || branch.includes('..') || !isSafeRepoPath(filePath)) {
        return res.status(400).json({ error: '参数不合法，仅允许读取公开 GitHub 仓库内的文本词表' });
      }
      const lowerPath = filePath.toLowerCase();
      if (lowerPath.endsWith('.pdf')) {
        return res.status(400).json({ error: 'PDF 文件请直接打开链接浏览，词库导入支持 JSON / CSV / TSV / MD / TXT' });
      }
      if (!/\.(json|csv|tsv|md|txt)$/.test(lowerPath)) {
        return res.status(400).json({ error: '仅支持读取 JSON / CSV / TSV / MD / TXT 文本词表文件' });
      }

      const encodedPath = filePath
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      const rawUrl = `https://raw.githubusercontent.com/${encodeURIComponent(parsed.owner)}/${encodeURIComponent(parsed.repo)}/${encodeURIComponent(branch)}/${encodedPath}`;

      const rawRes = await fetchWithTimeout(rawUrl, { 'User-Agent': 'ContextIslandsAdventure/1.0' });
      if (!rawRes.ok) {
        return res.status(rawRes.status === 404 ? 404 : 502).json({ error: `读取文件内容失败 (${rawRes.status})` });
      }

      const text = await rawRes.text();
      if (text.length > 1_500_000) {
        return res.status(413).json({ error: '单个词表文件过大（超过 1.5 MB），请拆分后再导入' });
      }

      return res.json({ path: filePath, content: text });
    } catch {
      return res.status(500).json({ error: '读取文件超时，请稍后重试' });
    }
  });

  app.post('/api/bug-report', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (isRateLimited(clientIp, 20)) {
        return res.status(429).json({ error: '提交过于频繁，请稍后再试' });
      }
      const raw = (req.body ?? {}) as Record<string, unknown>;
      const source = raw.source === 'auto' ? 'auto' : 'manual';
      const category = ALLOWED_CATEGORIES.has(String(raw.category)) ? String(raw.category) : 'other';
      const message = String(raw.message ?? '').trim().slice(0, 800);
      if (!message) {
        return res.status(400).json({ error: '缺少问题描述' });
      }

      const rawEnv = (raw.env ?? {}) as Record<string, unknown>;
      const entry = {
        id: String(raw.id || `${Date.now()}`).slice(0, 64),
        createdAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
        source,
        category,
        message,
        stack: raw.stack ? String(raw.stack).slice(0, 1200) : undefined,
        screen: String(raw.screen ?? 'UNKNOWN').slice(0, 40),
        unitInfo: raw.unitInfo ? String(raw.unitInfo).slice(0, 100) : undefined,
        breadcrumbs: Array.isArray(raw.breadcrumbs)
          ? raw.breadcrumbs.slice(-15).map((b) => String(b).slice(0, 120))
          : [],
        env: {
          userAgent: String(rawEnv.userAgent ?? '').slice(0, 260),
          isDouyin: Boolean(rawEnv.isDouyin),
          isMobile: Boolean(rawEnv.isMobile),
          viewport: String(rawEnv.viewport ?? '').slice(0, 32),
          dpr: Number(rawEnv.dpr) || 1,
          online: rawEnv.online !== false,
          hasSpeech: Boolean(rawEnv.hasSpeech),
          englishVoiceCount: Number(rawEnv.englishVoiceCount) || 0,
          hasAudioCtx: Boolean(rawEnv.hasAudioCtx),
        },
      };

      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.appendFileSync(BUG_LOG_FILE, `${JSON.stringify(entry)}\n`, 'utf8');
      // Fire-and-forget domestic webhook notifications (Feishu / WeCom / DingTalk)
      relayToDomesticWebhooks(entry).catch(() => {});

      return res.status(201).json({ ok: true, id: entry.id });
    } catch {
      return res.status(500).json({ error: '保存反馈失败' });
    }
  });

  app.get('/api/bug-reports', (req, res) => {
    const adminToken = (process.env.REPORT_ADMIN_TOKEN || '').trim();
    if (!adminToken) {
      return res.status(403).json({ error: '未配置 REPORT_ADMIN_TOKEN，请在服务端查看 data/bug-reports.jsonl' });
    }
    const authHeader = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
    const queryToken = String(req.query.token || '').trim();
    if (authHeader !== adminToken && queryToken !== adminToken) {
      return res.status(401).json({ error: '令牌无效' });
    }
    try {
      if (!fs.existsSync(BUG_LOG_FILE)) {
        return res.json({ count: 0, reports: [] });
      }
      const lines = fs
        .readFileSync(BUG_LOG_FILE, 'utf8')
        .split('\n')
        .filter(Boolean)
        .slice(-200)
        .reverse();
      const reports = lines
        .map((l) => {
          try {
            return JSON.parse(l);
          } catch {
            return null;
          }
        })
        .filter((item): item is Record<string, unknown> => item !== null);
      return res.json({ count: reports.length, reports });
    } catch {
      return res.status(500).json({ error: '读取日志失败' });
    }
  });

  app.post('/api/pronunciation-eval', express.json({ limit: '4mb' }), async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (isRateLimited(`pron_${clientIp}`, 30)) {
        return res.status(429).json({ error: '语音评测请求过于频繁，请稍等片刻再试' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: '尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 中配置后再使用 AI 口语评测。',
        });
      }

      const raw = (req.body ?? {}) as Record<string, unknown>;
      const targetText = String(raw.targetText ?? '').trim().slice(0, 220);
      const meaningZh = String(raw.meaningZh ?? '').trim().slice(0, 120);
      const mode = raw.mode === 'sentence' ? 'sentence' : 'word';
      const normalizedMime = normalizeAudioMime(String(raw.mimeType ?? ''));
      let audioBase64 = String(raw.audioBase64 ?? '').trim();

      if (audioBase64.startsWith('data:')) {
        const commaIdx = audioBase64.indexOf(',');
        if (commaIdx !== -1) {
          audioBase64 = audioBase64.slice(commaIdx + 1).trim();
        }
      }

      if (!targetText) {
        return res.status(400).json({ error: '缺少目标英文单词或句子' });
      }
      if (!normalizedMime) {
        return res.status(400).json({ error: '不支持的音频格式，请使用浏览器麦克风重新录制' });
      }
      if (!audioBase64 || audioBase64.length < 200) {
        return res.status(400).json({ error: '录音时长太短或未录到声音，请靠近麦克风清晰朗读' });
      }
      if (audioBase64.length > 3_500_000 || !/^[A-Za-z0-9+/=]+$/.test(audioBase64)) {
        return res.status(400).json({ error: '录音文件过大或编码格式无效（请控制在 10 秒以内）' });
      }

      const systemInstruction = [
        'You are an encouraging, accurate junior-high English pronunciation coach for Chinese middle school students playing an adventure game.',
        'Listen carefully to the student audio clip and evaluate how accurately, fluently, and completely they pronounced the TARGET English text.',
        'Scoring rules (0-100 integers):',
        '- If the audio is silence, background noise only, unrelated speech, or wrong English word(s), score MUST be <= 35 and completeness <= 25.',
        '- 90-100 (S): Very clear, accurate phonemes, stress, and natural rhythm for a middle school learner.',
        '- 75-89 (A): Clearly recognizable and mostly accurate with only minor accent or ending-sound softening.',
        '- 55-74 (B): Understandable attempt with noticeable mispronunciation, missing syllables, or hesitation.',
        '- 0-54 (C): Unclear, wrong word, mostly incomplete, or no speech detected.',
        'Keep feedbackZh to ONE short, warm, specific Chinese sentence (max 42 Chinese characters) naming the exact sound/syllable to improve or praising what sounded great.',
      ].join('\n');

      const promptText = [
        `Mode: ${mode === 'sentence' ? 'English sentence' : 'English word/phrase'}`,
        `Target English text: "${targetText}"`,
        meaningZh ? `Chinese meaning context: "${meaningZh}"` : '',
        'Evaluate the attached audio recording strictly against the target English text and return JSON.',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: [
          {
            type: 'audio',
            mime_type: normalizedMime as 'audio/webm' | 'audio/mp4' | 'audio/ogg' | 'audio/wav' | 'audio/mpeg' | 'audio/aac',
            data: audioBase64,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              score: { type: 'integer', description: 'Overall pronunciation score 0-100' },
              accuracy: { type: 'integer', description: 'Phoneme and stress accuracy 0-100' },
              fluency: { type: 'integer', description: 'Rhythm and clarity 0-100' },
              completeness: { type: 'integer', description: 'Completeness against target text 0-100' },
              heardText: { type: 'string', description: 'What English speech was actually heard (or empty if silent)' },
              feedbackZh: { type: 'string', description: 'One concise encouraging Chinese coaching sentence' },
              mispronouncedWords: {
                type: 'array',
                items: { type: 'string' },
                description: 'List of mispronounced words or syllables, empty if all clear',
              },
            },
            required: [
              'score',
              'accuracy',
              'fluency',
              'completeness',
              'heardText',
              'feedbackZh',
              'mispronouncedWords',
            ],
          },
        },
        store: false,
      });

      const rawJson = (interaction.output_text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'AI 发音评测返回为空，请重新朗读再试' });
      }

      const cleanedJson = rawJson
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJson) as Record<string, unknown>;
      const score = clampScore(parsed.score);
      const accuracy = clampScore(parsed.accuracy);
      const fluency = clampScore(parsed.fluency);
      const completeness = clampScore(parsed.completeness);
      const heardText = String(parsed.heardText ?? '').trim().slice(0, 220);
      const feedbackZh =
        String(parsed.feedbackZh ?? '').trim().slice(0, 120) ||
        (score >= 90
          ? '发音非常清晰自然，重音和尾音都很到位！'
          : score >= 75
          ? '发音很清楚，继续保持元音饱满就更棒了！'
          : '可以放慢语速再听一遍示范，注意把每个音节发清楚哦。');
      const mispronouncedWords = Array.isArray(parsed.mispronouncedWords)
        ? parsed.mispronouncedWords.map((w) => String(w).trim().slice(0, 40)).filter(Boolean).slice(0, 6)
        : [];

      const grade: 'S' | 'A' | 'B' | 'C' =
        score >= 90 ? 'S' : score >= 75 ? 'A' : score >= 55 ? 'B' : 'C';

      return res.json({
        score,
        accuracy,
        fluency,
        completeness,
        grade,
        heardText,
        feedbackZh,
        mispronouncedWords,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
        return res.status(403).json({
          error: 'Gemini API 密钥无效或无权限，请在 Settings > Secrets 中检查配置。',
        });
      }
      if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
        return res.status(429).json({
          error: 'AI 语音评测当前配额紧张，请稍后再试。',
        });
      }
      return res.status(502).json({
        error: 'AI 发音评测服务暂时不可用，请稍后重试。',
      });
    }
  });

  // ── AI Treehouse Partner Free English Chat (Gemini Interactions API) ──
  const PARTNER_PERSONAS: Record<string, { name: string; role: string; style: string }> = {
    luna: {
      name: 'Luna',
      role: 'gentle starlight scholar & tea lover on the floating islands',
      style: 'warm, poetic, encouraging, uses clear junior-high English (CEFR A2-B1)',
    },
    moko: {
      name: 'Moko',
      role: 'energetic adventurer & pastry enthusiast who loves exploring islands',
      style: 'cheerful, playful, enthusiastic, uses everyday conversational junior-high English',
    },
    kuri: {
      name: 'Kuri',
      role: 'calm forest craftsman & music-box tinkerer who loves nature and weather',
      style: 'thoughtful, friendly, cozy, uses natural junior-high English sentences',
    },
  };

  app.post('/api/ai/partner-chat', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (isRateLimited(`aichat_${clientIp}`, 30)) {
        return res.status(429).json({ error: '聊天太快啦，请稍等几秒钟再和伙伴对话哦。' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: '尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 中配置后再开启 AI 伙伴对话。',
        });
      }

      const raw = (req.body ?? {}) as Record<string, unknown>;
      const partnerId = String(raw.partnerId ?? '').trim();
      const persona = PARTNER_PERSONAS[partnerId];
      if (!persona) {
        return res.status(400).json({ error: '无效的树屋伙伴编号' });
      }

      const userMessage = String(raw.userMessage ?? '').trim().slice(0, 280);
      if (!userMessage) {
        return res.status(400).json({ error: '请输入一句英文（或中英混合）来和伙伴聊天' });
      }

      const topic = String(raw.topic ?? 'Daily island life').trim().slice(0, 160);
      const weatherNameZh = String(raw.weatherNameZh ?? '').trim().slice(0, 40);
      const rawHistory = Array.isArray(raw.history) ? raw.history.slice(-8) : [];
      const historyLines = rawHistory
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const rec = item as Record<string, unknown>;
          const role = rec.role === 'partner' ? persona.name : 'Student';
          const text = String(rec.text ?? '').trim().slice(0, 260);
          return text ? `${role}: ${text}` : null;
        })
        .filter((x): x is string => x !== null);

      const systemInstruction = [
        `You are ${persona.name}, a ${persona.role} in a wholesome junior-high English adventure game called Context Islands.`,
        `Personality: ${persona.style}.`,
        'Your job is to reply naturally in 1 to 2 short, friendly English sentences (CEFR A2-B1) that keep the conversation going with a light follow-up question.',
        'Also gently coach the student in Chinese (coachTipZh, max 48 Chinese characters): praise what they expressed well, and if there is any grammar/word-choice improvement, explain it kindly. If the student wrote Chinese, warmly guide them on how to say it in English.',
        'Provide upgradedEn: a natural, idiomatic junior-high English version of what the student tried to say (max 140 chars).',
        'Score (0-100 integer): reward genuine English attempts (70-100 for good/natural English, 50-69 for short/mixed attempts, 20-49 for pure Chinese or 1-word tries).',
        'Return strictly valid JSON matching the schema.',
      ].join('\n');

      const promptText = [
        `Conversation Topic: ${topic}`,
        weatherNameZh ? `Current Island Weather: ${weatherNameZh}` : '',
        historyLines.length > 0 ? `Recent Conversation:\n${historyLines.join('\n')}` : '',
        `Student's latest message: "${userMessage}"`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: promptText,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              replyEn: { type: 'string', description: 'Partner reply in 1-2 friendly junior-high English sentences' },
              replyZh: { type: 'string', description: 'Natural Chinese translation of replyEn' },
              coachTipZh: { type: 'string', description: 'Concise, encouraging Chinese feedback & grammar tip' },
              upgradedEn: { type: 'string', description: 'More natural English phrasing of the student message' },
              praiseTag: { type: 'string', description: 'Short 2-6 character Chinese badge like 地道表达 or 勇敢开口' },
              score: { type: 'integer', description: 'Expression quality score 0-100' },
            },
            required: ['replyEn', 'replyZh', 'coachTipZh', 'upgradedEn', 'praiseTag', 'score'],
          },
        },
        store: false,
      });

      const rawJson = (interaction.output_text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({ error: '伙伴思考走神了，请再发一次试试。' });
      }
      const cleanedJson = rawJson
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJson) as Record<string, unknown>;

      return res.json({
        replyEn: String(parsed.replyEn ?? '').trim().slice(0, 320),
        replyZh: String(parsed.replyZh ?? '').trim().slice(0, 260),
        coachTipZh: String(parsed.coachTipZh ?? '').trim().slice(0, 140),
        upgradedEn: String(parsed.upgradedEn ?? '').trim().slice(0, 200),
        praiseTag: String(parsed.praiseTag ?? '勇敢开口').trim().slice(0, 20),
        score: clampScore(parsed.score),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
        return res.status(403).json({
          error: 'Gemini API 密钥无效或无权限，请在 Settings > Secrets 中检查配置。',
        });
      }
      if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
        return res.status(429).json({ error: 'AI 对话当前配额紧张，请稍后再试。' });
      }
      return res.status(502).json({ error: 'AI 伙伴对话服务暂时不可用，请稍后重试。' });
    }
  });

  // ── AI Treehouse Partner Voice Chat (Multimodal Audio -> Gemini Interactions API) ──
  const ALLOWED_VOICE_MIMES = new Set([
    'audio/webm',
    'audio/mp4',
    'audio/ogg',
    'audio/wav',
    'audio/mpeg',
    'audio/mp3',
    'audio/aac',
    'audio/flac',
  ]);

  app.post('/api/ai/partner-voice-chat', express.json({ limit: '4mb' }), async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (isRateLimited(`aivoice_${clientIp}`, 24)) {
        return res.status(429).json({ error: '语音聊天太快啦，请稍等几秒钟再和伙伴说话哦。' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: '尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 中配置后再开启语音直聊。',
        });
      }

      const raw = (req.body ?? {}) as Record<string, unknown>;
      const partnerId = String(raw.partnerId ?? '').trim();
      const persona = PARTNER_PERSONAS[partnerId];
      if (!persona) {
        return res.status(400).json({ error: '无效的树屋伙伴编号' });
      }

      const rawMime = String(raw.mimeType ?? 'audio/webm').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_VOICE_MIMES.has(rawMime)) {
        return res.status(400).json({ error: '不支持的音频格式，请使用麦克风重新录制。' });
      }

      const audioBase64 = String(raw.audioBase64 ?? '').replace(/\s+/g, '');
      if (audioBase64.length < 400) {
        return res.status(400).json({ error: '录音时间太短，请按住或点击麦克风清晰说出英文后再发送。' });
      }
      if (audioBase64.length > 3_600_000) {
        return res.status(413).json({ error: '语音过长（建议 12 秒以内），请分段和伙伴聊天哦。' });
      }
      if (!/^[A-Za-z0-9+/=]+$/.test(audioBase64)) {
        return res.status(400).json({ error: '音频数据格式无效，请重新录音。' });
      }

      const topic = String(raw.topic ?? 'Daily island life').trim().slice(0, 160);
      const weatherNameZh = String(raw.weatherNameZh ?? '').trim().slice(0, 40);
      const rawHistory = Array.isArray(raw.history) ? raw.history.slice(-8) : [];
      const historyLines = rawHistory
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const rec = item as Record<string, unknown>;
          const role = rec.role === 'partner' ? persona.name : 'Student';
          const text = String(rec.text ?? '').trim().slice(0, 260);
          return text ? `${role}: ${text}` : null;
        })
        .filter((x): x is string => x !== null);

      const systemInstruction = [
        `You are ${persona.name}, a ${persona.role} in a wholesome junior-high English adventure game called Context Islands.`,
        `Personality: ${persona.style}.`,
        'Listen carefully to the student audio recording.',
        '1. Transcribe accurately what the student said into transcriptEn (if they spoke mixed Chinese/English, capture it faithfully; if nearly silent/unclear, write "(unclear audio)").',
        '2. Reply naturally in 1 to 2 short, friendly junior-high English sentences (CEFR A2-B1) with a warm follow-up question.',
        '3. Provide replyZh: natural Chinese translation of replyEn.',
        '4. Provide coachTipZh (max 56 Chinese chars): praise their spoken bravery/pronunciation AND give 1 gentle tip on pronunciation or grammar.',
        '5. Provide upgradedEn: a natural, idiomatic junior-high English phrasing of what the student meant.',
        '6. Give score (0-100 expression quality) and pronunciationScore (0-100 clarity/intonation/fluency; if unclear audio, give <= 35).',
        'Return strictly valid JSON matching the schema.',
      ].join('\n');

      const promptText = [
        `Conversation Topic: ${topic}`,
        weatherNameZh ? `Current Island Weather: ${weatherNameZh}` : '',
        historyLines.length > 0 ? `Recent Conversation:\n${historyLines.join('\n')}` : '',
        'Listen to the student audio above and respond in strictly valid JSON.',
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: [
          {
            type: 'audio',
            mime_type: rawMime,
            data: audioBase64,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              transcriptEn: { type: 'string', description: 'Accurate transcription of what the student spoke' },
              replyEn: { type: 'string', description: 'Partner reply in 1-2 friendly junior-high English sentences' },
              replyZh: { type: 'string', description: 'Natural Chinese translation of replyEn' },
              coachTipZh: { type: 'string', description: 'Concise encouraging Chinese pronunciation & expression feedback' },
              upgradedEn: { type: 'string', description: 'Natural idiomatic English version of what the student meant' },
              praiseTag: { type: 'string', description: 'Short 2-6 character Chinese badge like 语音流畅 or 勇敢开口' },
              score: { type: 'integer', description: 'Overall expression score 0-100' },
              pronunciationScore: { type: 'integer', description: 'Spoken pronunciation & fluency score 0-100' },
            },
            required: [
              'transcriptEn',
              'replyEn',
              'replyZh',
              'coachTipZh',
              'upgradedEn',
              'praiseTag',
              'score',
              'pronunciationScore',
            ],
          },
        },
        store: false,
      });

      const rawJson = (interaction.output_text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({ error: '伙伴没听清刚才的话，请再说一次试试。' });
      }
      const cleanedJson = rawJson
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJson) as Record<string, unknown>;

      return res.json({
        transcriptEn: String(parsed.transcriptEn ?? '').trim().slice(0, 320),
        replyEn: String(parsed.replyEn ?? '').trim().slice(0, 320),
        replyZh: String(parsed.replyZh ?? '').trim().slice(0, 260),
        coachTipZh: String(parsed.coachTipZh ?? '').trim().slice(0, 160),
        upgradedEn: String(parsed.upgradedEn ?? '').trim().slice(0, 220),
        praiseTag: String(parsed.praiseTag ?? '语音达人').trim().slice(0, 20),
        score: clampScore(parsed.score),
        pronunciationScore: clampScore(parsed.pronunciationScore),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
        return res.status(403).json({
          error: 'Gemini API 密钥无效或无权限，请在 Settings > Secrets 中检查配置。',
        });
      }
      if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
        return res.status(429).json({ error: 'AI 语音对话当前配额紧张，请稍后再试。' });
      }
      return res.status(502).json({ error: 'AI 伙伴语音直聊服务暂时不可用，请稍后重试。' });
    }
  });

  // ── Zhongkao English Essay AI Grader (Gemini Interactions API) ──
  app.post('/api/ai/essay-grade', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (isRateLimited(`aiessay_${clientIp}`, 15)) {
        return res.status(429).json({ error: '作文批改请求过于频繁，请稍等片刻再提交。' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: '尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 中配置后再使用 AI 作文批改。',
        });
      }

      const raw = (req.body ?? {}) as Record<string, unknown>;
      const topicTitle = String(raw.topicTitle ?? '').trim().slice(0, 140);
      const requirements = String(raw.requirements ?? '').trim().slice(0, 500);
      const essayText = String(raw.essayText ?? '').trim();

      if (!topicTitle) {
        return res.status(400).json({ error: '请先选择或填写作文题目。' });
      }
      if (essayText.length < 25) {
        return res.status(400).json({ error: '作文内容太短啦，请至少写出 2–3 句完整英文后再请 AI 老师批改。' });
      }
      if (essayText.length > 2400) {
        return res.status(400).json({ error: '作文超出字数限制（最多 2400 字符），请精简至中考篇幅后重试。' });
      }

      const systemInstruction = [
        'You are an experienced, warm Chinese Zhongkao (junior-high high-school entrance exam) English grading teacher.',
        'Grade the student English essay fairly using the official 15-point Zhongkao rubric:',
        '- contentScore (integer 0-5): relevance to topic & coverage of prompt points',
        '- languageScore (integer 0-5): grammar accuracy, vocabulary variety, idiomatic phrasing',
        '- structureScore (integer 0-5): clear opening/body/ending, cohesive linking words',
        '- totalScore = contentScore + languageScore + structureScore (0-15)',
        '- percentScore = Math.round((totalScore / 15) * 100)',
        '- bandLabel: "一档·高分佳作" (13-15), "二档·良好达标" (10-12), "三档·基础合格" (7-9), or "四档·继续加油" (0-6)',
        'Provide:',
        '- overallCommentZh: warm, concrete Chinese teacher summary (60-120 Chinese chars) highlighting strengths and next improvement focus.',
        '- highlights: 1 to 3 genuinely good sentences or phrases from the student essay with praiseZh explaining why they score well.',
        '- corrections: 1 to 5 concrete sentence/phrase fixes (exact original substring, improved version, concise Chinese reasonZh). If the essay is near-perfect, suggest 1-2 high-score upgrade expressions.',
        '- modelEssayEn: a clean, authentic ~90-105 word Band-1 Zhongkao reference essay on the exact same topic.',
        'Return strictly valid JSON matching the schema.',
      ].join('\n');

      const promptText = [
        `Essay Topic: ${topicTitle}`,
        requirements ? `Prompt Requirements:\n${requirements}` : '',
        `Student Essay:\n"""\n${essayText}\n"""`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: promptText,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              totalScore: { type: 'integer', description: 'Total Zhongkao score 0-15' },
              percentScore: { type: 'integer', description: 'Percentage score 0-100' },
              bandLabel: { type: 'string', description: 'Zhongkao grading band label in Chinese' },
              contentScore: { type: 'integer', description: 'Content & relevance score 0-5' },
              languageScore: { type: 'integer', description: 'Grammar & vocabulary score 0-5' },
              structureScore: { type: 'integer', description: 'Structure & coherence score 0-5' },
              overallCommentZh: { type: 'string', description: 'Warm constructive Chinese teacher summary' },
              highlights: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    sentence: { type: 'string' },
                    praiseZh: { type: 'string' },
                  },
                  required: ['sentence', 'praiseZh'],
                },
              },
              corrections: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    original: { type: 'string' },
                    improved: { type: 'string' },
                    reasonZh: { type: 'string' },
                  },
                  required: ['original', 'improved', 'reasonZh'],
                },
              },
              modelEssayEn: { type: 'string', description: 'Band-1 90-105 word Zhongkao model essay' },
            },
            required: [
              'totalScore',
              'percentScore',
              'bandLabel',
              'contentScore',
              'languageScore',
              'structureScore',
              'overallCommentZh',
              'highlights',
              'corrections',
              'modelEssayEn',
            ],
          },
        },
        store: false,
      });

      const rawJson = (interaction.output_text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'AI 阅卷老师暂时繁忙，请稍后再试。' });
      }
      const cleanedJson = rawJson
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJson) as Record<string, unknown>;

      const clamp5 = (val: unknown): number => {
        const n = Number(val);
        if (!Number.isFinite(n)) return 3;
        return Math.max(0, Math.min(5, Math.round(n)));
      };

      const contentScore = clamp5(parsed.contentScore);
      const languageScore = clamp5(parsed.languageScore);
      const structureScore = clamp5(parsed.structureScore);
      const totalScore = Math.max(0, Math.min(15, contentScore + languageScore + structureScore));
      const percentScore = Math.round((totalScore / 15) * 100);
      const bandLabel =
        totalScore >= 13
          ? '一档 · 高分佳作'
          : totalScore >= 10
          ? '二档 · 良好达标'
          : totalScore >= 7
          ? '三档 · 基础合格'
          : '四档 · 继续加油';

      const highlights = Array.isArray(parsed.highlights)
        ? parsed.highlights
            .slice(0, 4)
            .map((h) => {
              if (!h || typeof h !== 'object') return null;
              const rec = h as Record<string, unknown>;
              const sentence = String(rec.sentence ?? '').trim().slice(0, 220);
              const praiseZh = String(rec.praiseZh ?? '').trim().slice(0, 140);
              return sentence && praiseZh ? { sentence, praiseZh } : null;
            })
            .filter((x): x is { sentence: string; praiseZh: string } => x !== null)
        : [];

      const corrections = Array.isArray(parsed.corrections)
        ? parsed.corrections
            .slice(0, 6)
            .map((c) => {
              if (!c || typeof c !== 'object') return null;
              const rec = c as Record<string, unknown>;
              const original = String(rec.original ?? '').trim().slice(0, 220);
              const improved = String(rec.improved ?? '').trim().slice(0, 240);
              const reasonZh = String(rec.reasonZh ?? '').trim().slice(0, 160);
              return original && improved && reasonZh ? { original, improved, reasonZh } : null;
            })
            .filter((x): x is { original: string; improved: string; reasonZh: string } => x !== null)
        : [];

      return res.json({
        totalScore,
        percentScore,
        bandLabel,
        contentScore,
        languageScore,
        structureScore,
        overallCommentZh: String(parsed.overallCommentZh ?? '').trim().slice(0, 320),
        highlights,
        corrections,
        modelEssayEn: String(parsed.modelEssayEn ?? '').trim().slice(0, 1400),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
        return res.status(403).json({
          error: 'Gemini API 密钥无效或无权限，请在 Settings > Secrets 中检查配置。',
        });
      }
      if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
        return res.status(429).json({ error: 'AI 作文批改当前配额紧张，请稍后再试。' });
      }
      return res.status(502).json({ error: 'AI 作文批改服务暂时不可用，请稍后重试。' });
    }
  });

  // ── AI Personalized Mistake Micro-Story Generator (Gemini Interactions API) ──
  app.post('/api/ai/mistake-story', async (req, res) => {
    try {
      const clientIp = req.ip || 'unknown';
      if (isRateLimited(`aistory_${clientIp}`, 15)) {
        return res.status(429).json({ error: '微故事生成过于频繁，请稍等片刻再试。' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: '尚未配置 GEMINI_API_KEY，请在 Settings > Secrets 中配置后再生成 AI 错题故事。',
        });
      }

      const raw = (req.body ?? {}) as Record<string, unknown>;
      const rawWords = Array.isArray(raw.words) ? raw.words : [];
      const cleanWords = rawWords
        .slice(0, 6)
        .map((item) => {
          if (!item || typeof item !== 'object') return null;
          const rec = item as Record<string, unknown>;
          const word = String(rec.word ?? '').trim().slice(0, 40);
          const meaning = String(rec.meaning ?? '').trim().slice(0, 60);
          const pos = String(rec.pos ?? '').trim().slice(0, 16);
          if (!word || !meaning) return null;
          return { word, meaning, pos };
        })
        .filter((x): x is { word: string; meaning: string; pos: string } => x !== null);

      if (cleanWords.length < 2) {
        return res.status(400).json({ error: '请至少选择 2 个错题单词来编织冒险微故事。' });
      }

      const wordListPrompt = cleanWords
        .map((w, i) => `${i + 1}. "${w.word}" (${w.pos || 'word'}): ${w.meaning}`)
        .join('\n');

      const systemInstruction = [
        'You are a creative English storyteller for Chinese junior-high students (Grades 7-9) playing a cozy floating-island adventure game.',
        'Weave ALL of the given target vocabulary words naturally into a fun, memorable 3-paragraph short adventure story (CEFR A2-B1, total ~110-160 English words).',
        'Use the exact target word spelling (or clear simple form) in the story.',
        'Then create 1 context cloze quiz question for EACH target word (up to 5 blanks): provide a natural sentence from/inspired by the story with "_____" where the target word belongs, the exact answerWord, 3 plausible junior-high English distractors (same part of speech when possible, never duplicating answerWord), and a concise Chinese hintZh.',
        'Return strictly valid JSON matching the schema.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: `Target words to include:\n${wordListPrompt}\n\nGenerate the floating-island micro-story and context cloze blanks in JSON.`,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              titleEn: { type: 'string', description: 'Catchy English story title' },
              titleZh: { type: 'string', description: 'Chinese translation of title' },
              paragraphs: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    en: { type: 'string', description: 'English paragraph (2-3 sentences)' },
                    zh: { type: 'string', description: 'Chinese translation of paragraph' },
                  },
                  required: ['en', 'zh'],
                },
              },
              blanks: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    sentenceWithBlank: { type: 'string', description: 'English sentence containing _____ for the target word' },
                    answerWord: { type: 'string', description: 'Correct target English word' },
                    distractors: {
                      type: 'array',
                      items: { type: 'string' },
                      description: '3 plausible English distractor words',
                    },
                    hintZh: { type: 'string', description: 'Short Chinese meaning or context hint' },
                  },
                  required: ['sentenceWithBlank', 'answerWord', 'distractors', 'hintZh'],
                },
              },
            },
            required: ['titleEn', 'titleZh', 'paragraphs', 'blanks'],
          },
        },
        store: false,
      });

      const rawJson = (interaction.output_text ?? '').trim();
      if (!rawJson) {
        return res.status(502).json({ error: 'AI 微故事返回为空，请再试一次。' });
      }
      const cleanedJson = rawJson
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJson) as Record<string, unknown>;

      const paragraphs = Array.isArray(parsed.paragraphs)
        ? parsed.paragraphs
            .slice(0, 4)
            .map((p) => {
              const rec = (p ?? {}) as Record<string, unknown>;
              return {
                en: String(rec.en ?? '').trim().slice(0, 600),
                zh: String(rec.zh ?? '').trim().slice(0, 500),
              };
            })
            .filter((p) => p.en.length > 0)
        : [];

      const blanks = Array.isArray(parsed.blanks)
        ? parsed.blanks
            .slice(0, 6)
            .map((b, idx) => {
              const rec = (b ?? {}) as Record<string, unknown>;
              const answerWord = String(rec.answerWord ?? '').trim().slice(0, 40);
              const sentenceWithBlank = String(rec.sentenceWithBlank ?? '').trim().slice(0, 260);
              const hintZh = String(rec.hintZh ?? '').trim().slice(0, 80);
              const rawDistractors = Array.isArray(rec.distractors)
                ? rec.distractors.map((d) => String(d).trim().slice(0, 40)).filter(Boolean)
                : [];
              const options: string[] = [answerWord];
              const seenLower = new Set<string>([answerWord.toLowerCase()]);
              for (const d of rawDistractors) {
                const low = d.toLowerCase();
                if (!seenLower.has(low) && options.length < 4) {
                  seenLower.add(low);
                  options.push(d);
                }
              }
              for (const cw of cleanWords) {
                if (options.length >= 4) break;
                const low = cw.word.toLowerCase();
                if (!seenLower.has(low)) {
                  seenLower.add(low);
                  options.push(cw.word);
                }
              }
              for (let i = options.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [options[i], options[j]] = [options[j], options[i]];
              }
              return {
                id: `blank-${idx + 1}`,
                sentenceWithBlank,
                answerWord,
                options,
                hintZh,
              };
            })
            .filter((b) => b.answerWord && b.sentenceWithBlank && b.options.length >= 2)
        : [];

      if (paragraphs.length === 0) {
        return res.status(502).json({ error: '未能生成完整微故事，请重试。' });
      }

      return res.json({
        titleEn: String(parsed.titleEn ?? 'Floating Island Tale').trim().slice(0, 100),
        titleZh: String(parsed.titleZh ?? '浮岛奇遇微故事').trim().slice(0, 80),
        targetWords: cleanWords.map((w) => w.word),
        paragraphs,
        blanks,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/403|PERMISSION_DENIED|API_KEY_INVALID/i.test(msg)) {
        return res.status(403).json({
          error: 'Gemini API 密钥无效或无权限，请在 Settings > Secrets 中检查配置。',
        });
      }
      if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
        return res.status(429).json({ error: 'AI 故事生成配额紧张，请稍后再试。' });
      }
      return res.status(502).json({ error: 'AI 错题微故事服务暂时不可用，请稍后重试。' });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
