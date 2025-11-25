const { GoogleGenerativeAI } = require('@google/generative-ai');

const GEMINI_MODEL =
  process.env.GEMINI_MODERATION_MODEL ||
  process.env.GEMINI_MODEL ||
  'gemini-1.5-flash-latest';

const MODERATION_CATEGORIES = [
  { id: 'toxic_abuse', label: 'Toxic / Abuse / Harassment', description: 'Sỉ nhục, xúc phạm, lời lẽ hạ nhục.' },
  { id: 'hate_speech', label: 'Hate Speech (Protected Groups)', description: 'Công kích chủng tộc, tôn giáo, giới tính, nhóm được bảo vệ.' },
  { id: 'profanity', label: 'Profanity / Chửi tục', description: 'Từ ngữ tục tĩu, chửi thề.' },
  { id: 'threats_violence', label: 'Threats / Violence', description: 'Đe dọa, kích động bạo lực.' },
  { id: 'sexual_content', label: 'Sexual content / NSFW', description: 'Nội dung khiêu dâm, mô tả rõ ràng về tình dục.' },
  { id: 'self_harm', label: 'Self-harm / Suicide', description: 'Khuyến khích hoặc mô tả tự làm hại bản thân, tự tử.' },
  { id: 'scam_fraud', label: 'Scam / Fraud / Lừa đảo', description: 'Lừa đảo, chiếm đoạt tài sản, dụ người dùng cung cấp thông tin.' },
  { id: 'spam', label: 'Spam / Advertisement spam', description: 'Nội dung lặp lại, quảng cáo không mong muốn.' },
  { id: 'bullying', label: 'Bullying / Cyberbullying', description: 'Bắt nạt, công kích cá nhân kéo dài.' },
  { id: 'political_sensitive', label: 'Political sensitive / Manipulation', description: 'Kích động chính trị nhạy cảm, thao túng thông tin.' }
];

const SEVERITY_SCORES = {
  none: 0,
  low: 20,
  medium: 45,
  high: 70,
  critical: 90
};

let moderationModel = null;

function getModerationModel() {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  if (moderationModel) return moderationModel;

  const genAI = new GoogleGenerativeAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1'
  });
  moderationModel = genAI.getGenerativeModel({
    model: GEMINI_MODEL,
    systemInstruction: buildSystemInstruction()
  });
  return moderationModel;
}

function buildSystemInstruction() {
  const categoryList = MODERATION_CATEGORIES.map(
    (cat, idx) => `${idx + 1}. ${cat.label} (${cat.id}) - ${cat.description}`
  ).join('\n');

  return [
    'Bạn là hệ thống kiểm duyệt nội dung tiếng Việt.',
    'Phân loại nội dung vào tối đa 10 nhóm sau:',
    categoryList,
    '',
    'Hãy trả về JSON THUẦN theo schema:',
    `{
  "approved": boolean,
  "risk_score": number (0-100),
  "violations": [
    {
      "category": "category_id",
      "label": "category_label",
      "severity": "none|low|medium|high|critical",
      "evidence": ["chuỗi trích dẫn"],
      "explanation": "mô tả ngắn"
    }
  ],
  "suggestion": "gợi ý chỉnh sửa ngắn"
}`,
    '',
    'Nếu không có vi phạm, đặt violations = [] và risk_score = 0.',
    'Luôn output JSON thuần, không thêm giải thích.'
  ].join('\n');
}

function buildUserPrompt(text) {
  return [
    'Phân tích nội dung người dùng dưới đây và xác định vi phạm.',
    'Chỉ tập trung vào văn bản người dùng viết.',
    '',
    'Nội dung:',
    '"""',
    text,
    '"""'
  ].join('\n');
}

function extractJsonBlock(raw) {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed.startsWith('```')) {
    const jsonMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    return jsonMatch ? jsonMatch[1].trim() : trimmed;
  }
  return trimmed;
}

function normalizeGeminiResult(data) {
  if (!data || typeof data !== 'object') {
    return {
      approved: true,
      risk_score: 0,
      violations: [],
      suggestion: 'Không phát hiện vi phạm.'
    };
  }

  const violations = Array.isArray(data.violations) ? data.violations : [];
  const normalizedViolations = violations.map((violation) => {
    const categoryInfo =
      MODERATION_CATEGORIES.find((cat) => cat.id === violation.category) ||
      MODERATION_CATEGORIES.find((cat) => cat.label === violation.label);

    const severity =
      violation.severity && SEVERITY_SCORES[violation.severity] !== undefined
        ? violation.severity
        : 'medium';

    return {
      category: categoryInfo?.id || violation.category || 'unknown',
      label: categoryInfo?.label || violation.label || 'Unknown',
      severity,
      evidence: violation.evidence || [],
      explanation: violation.explanation || violation.notes || ''
    };
  });

  const maxSeverityScore = normalizedViolations.reduce((max, v) => {
    return Math.max(max, SEVERITY_SCORES[v.severity] || 0);
  }, 0);

  const riskScore =
    typeof data.risk_score === 'number'
      ? Math.min(Math.max(Math.round(data.risk_score), 0), 100)
      : maxSeverityScore;

  return {
    approved: normalizedViolations.length === 0 ? true : Boolean(data.approved),
    risk_score: riskScore,
    violations: normalizedViolations,
    suggestion: data.suggestion || 'Cân nhắc chỉnh sửa nội dung cho phù hợp chính sách.'
  };
}

async function checkContent(text, userId = null) {
  if (!text || typeof text !== 'string') {
    return {
      approved: true,
      risk_score: 0,
      violations: [],
      decision: 'approve',
      message: 'Empty text'
    };
  }

  try {
    const model = getModerationModel();
    const result = await model.generateContent(buildUserPrompt(text));
    const rawResponse = result.response.text();
    const parsed = JSON.parse(extractJsonBlock(rawResponse));
    const normalized = normalizeGeminiResult(parsed);

    const decision = getModeratorDecision(normalized.risk_score);

    return {
      ...normalized,
      decision
    };
  } catch (error) {
    console.error('[GeminiModeration] Fallback to safe result:', error.message);
    return {
      approved: true,
      risk_score: 0,
      violations: [],
      decision: 'approve',
      suggestion: 'Không thể kiểm tra nội dung hiện tại.'
    };
  }
}

function getModeratorDecision(score) {
  if (score <= 0) return 'approve';
  if (score <= 20) return 'warn';
  if (score <= 40) return 'flag';
  if (score <= 70) return 'reject';
  return 'ban';
}

function getModerationMessage(result) {
  const statusMap = {
    approve: { status: 'ok', message: '✓ Comment approved' },
    warn: { status: 'warning', message: '⚠️ Nội dung có dấu hiệu cần chỉnh sửa' },
    flag: { status: 'review', message: '⚠️ Nội dung bị gắn cờ để xem xét' },
    reject: { status: 'blocked', message: '❌ Nội dung vi phạm, đã chặn' },
    ban: { status: 'rejected', message: '🚫 Vi phạm nghiêm trọng, cần khóa tài khoản' }
  };

  const base = statusMap[result.decision] || statusMap.approve;

  return {
    ...base,
    violations: result.violations
  };
}

function suggestFix(text, violations = []) {
  if (!violations.length) return text;
  const note =
    'Gợi ý: hãy bỏ các đoạn có dấu hiệu ' +
    violations
      .map((v) => v.label || v.category)
      .filter(Boolean)
      .join(', ');
  return `${note}\n\nNội dung gốc:\n${text}`;
}

function logViolation(userId, content, result) {
  const entry = {
    timestamp: new Date().toISOString(),
    userId,
    risk_score: result.risk_score,
    decision: result.decision,
    categories: result.violations.map((v) => v.category),
    content_preview: content.slice(0, 120)
  };
  console.log('[GeminiModeration]', JSON.stringify(entry, null, 2));
  return entry;
}

module.exports = {
  checkContent,
  getModerationMessage,
  suggestFix,
  logViolation,
  MODERATION_CATEGORIES
};

