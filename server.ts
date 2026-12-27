import express from 'express';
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
    if (req.path === '/api/pronunciation-eval') return next();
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

      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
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

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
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
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
