const { createSign } = require('node:crypto');

const CHOICES = {
  ageGroup: ['20대', '30대', '40대', '50대', '60대 이상'],
  region: ['서울', '경기', '인천', '강원', '대전', '세종', '충북', '충남', '광주', '전북', '전남', '대구', '경북', '부산', '울산', '경남', '제주', '해외'],
  jobType: ['사업자(대표)', '직장인', '프리랜서', '강사·코치·컨설턴트', '창업 준비 중', '주부', '기타'],
  aiLevel: ['처음이에요', 'ChatGPT를 가끔 써요', '업무에 자주 활용해요', '여러 AI 도구를 능숙하게 써요'],
  readingLevel: ['0~2권', '3~5권', '6~11권', '12권 이상'],
  workshop: ['참여할게요', '아직 모르겠어요', '어려워요'],
  referral: ['지인 추천', '인스타그램', '블로그', '네이버 카페', '유튜브', '거상스쿨·강의 수강생', '기타'],
};
const SEASON = '2027 시즌 1';
const SHEET_HEADERS = [
  '접수 시각', '이름', '휴대전화', '이메일', '관심 분야(이전 양식)', '개인정보 동의', '소식 수신 동의',
  '연령대', '지역', '하시는 일(구분)', '하시는 일(구체적으로)', 'AI 활용 정도', '최근 1년 독서량',
  '지원 동기·시즌 목표', '블로그·SNS 주소', '구례 워크숍 참여 의향', '알게 된 경로', '추천인',
  '클럽 약속 3가지 동의', '환불 규정 확인', '신청 시즌', '신청 ID',
];
const APPLICATION_ID_PATTERN = /^JOIN-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getJoinConfig(env = process.env) {
  const operatorName = (env.JOIN_PRIVACY_OPERATOR_NAME || '').trim();
  const retentionPeriod = (env.JOIN_PRIVACY_RETENTION_PERIOD || '').trim();
  const credentialsJson = (env.GOOGLE_SERVICE_ACCOUNT_JSON || '').trim();
  const sheetId = (env.GOOGLE_SHEET_ID || '').trim();
  const sheetName = (env.GOOGLE_SHEET_NAME || '').trim();
  return {
    configured: Boolean(credentialsJson && sheetId && sheetName),
    operatorName,
    retentionPeriod,
    credentialsJson,
    sheetId,
    sheetName,
  };
}

function normalizePhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  // +82 10-1234-5678 처럼 국가번호로 들어오면 010...으로 바꾼다.
  if (/^82(1[016789])\d{7,8}$/.test(digits)) return `0${digits.slice(2)}`;
  return digits;
}

function validateJoinPayload(input) {
  const body = input && typeof input === 'object' ? input : {};
  const name = String(body.name || '').trim();
  const phone = normalizePhone(body.phone);
  const email = String(body.email || '').trim().toLowerCase();
  const text = (key, max) => String(body[key] || '').replace(/\s+$/g, '').trim().slice(0, max);
  const ageGroup = text('ageGroup', 20);
  const region = text('region', 20);
  const jobType = text('jobType', 30);
  const jobDetail = text('jobDetail', 80);
  const aiLevel = text('aiLevel', 40);
  const readingLevel = text('readingLevel', 20);
  const motivation = String(body.motivation || '').trim().slice(0, 1500);
  const snsUrl = text('snsUrl', 200);
  const workshop = text('workshop', 20);
  const referral = text('referral', 30);
  const referrer = text('referrer', 40);
  const applicationId = String(body.applicationId || '').trim();
  const source = String(body.source || '').trim().slice(0, 160);
  const startedAt = Number(body.startedAt);
  const elapsed = Date.now() - startedAt;

  if (String(body.website || '').trim()) return { ok: false, code: 'spam', message: '신청을 처리할 수 없습니다.' };
  if (name.length < 2 || name.length > 40) return { ok: false, code: 'name', message: '이름은 2~40자로 입력해 주세요.' };
  if (!/^01[016789]\d{7,8}$/.test(phone)) return { ok: false, code: 'phone', message: '휴대전화 번호를 확인해 주세요.' };
  if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return { ok: false, code: 'email', message: '이메일 형식을 확인해 주세요.' };
  if (!CHOICES.ageGroup.includes(ageGroup)) return { ok: false, code: 'ageGroup', message: '연령대를 선택해 주세요.' };
  if (!CHOICES.region.includes(region)) return { ok: false, code: 'region', message: '지역을 선택해 주세요.' };
  if (!CHOICES.jobType.includes(jobType)) return { ok: false, code: 'jobType', message: '하시는 일을 선택해 주세요.' };
  if (jobDetail.length < 2) return { ok: false, code: 'jobDetail', message: '하시는 일을 구체적으로 적어 주세요.' };
  if (!CHOICES.aiLevel.includes(aiLevel)) return { ok: false, code: 'aiLevel', message: 'AI 활용 정도를 선택해 주세요.' };
  if (!CHOICES.readingLevel.includes(readingLevel)) return { ok: false, code: 'readingLevel', message: '최근 1년 독서량을 선택해 주세요.' };
  if (motivation.replace(/\s/g, '').length < 30) return { ok: false, code: 'motivation', message: '지원 동기와 목표를 30자 이상 적어 주세요.' };
  if (!CHOICES.workshop.includes(workshop)) return { ok: false, code: 'workshop', message: '워크숍 참여 의향을 선택해 주세요.' };
  if (!CHOICES.referral.includes(referral)) return { ok: false, code: 'referral', message: '알게 된 경로를 선택해 주세요.' };
  if (body.rulesConsent !== true) return { ok: false, code: 'rules', message: '클럽 약속 3가지에 동의해 주세요.' };
  if (body.refundConsent !== true) return { ok: false, code: 'refund', message: '참여 비용과 환불 규정을 확인해 주세요.' };
  if (body.privacyConsent !== true) return { ok: false, code: 'privacy', message: '개인정보 수집·이용에 동의해 주세요.' };
  if (!APPLICATION_ID_PATTERN.test(applicationId)) return { ok: false, code: 'application_id', message: '신청 정보를 새로고침한 뒤 다시 시도해 주세요.' };
  if (!Number.isFinite(startedAt) || elapsed < 1200 || elapsed > 86_400_000) return { ok: false, code: 'timing', message: '잠시 후 다시 시도해 주세요.' };

  return {
    ok: true,
    value: {
      applicationId,
      name,
      phone,
      email,
      ageGroup,
      region,
      jobType,
      jobDetail,
      aiLevel,
      readingLevel,
      motivation,
      snsUrl,
      workshop,
      referral,
      referrer,
      rulesConsent: true,
      refundConsent: true,
      season: SEASON,
      privacyConsent: true,
      newsConsent: body.newsConsent === true,
      source,
    },
  };
}

function isAllowedOrigin(req) {
  const origin = String(req.headers?.origin || '');
  const host = String(req.headers?.host || '');
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function parseServiceAccount(credentialsJson) {
  let credentials;
  try {
    credentials = JSON.parse(credentialsJson);
    if (typeof credentials === 'string') credentials = JSON.parse(credentials);
  } catch {
    throw Object.assign(new Error('invalid_service_account_json'), { code: 'invalid_config' });
  }
  if (!credentials || typeof credentials !== 'object' || !credentials.client_email || !credentials.private_key) {
    throw Object.assign(new Error('invalid_service_account_fields'), { code: 'invalid_config' });
  }
  return {
    clientEmail: String(credentials.client_email),
    privateKey: String(credentials.private_key).replace(/\\n/g, '\n'),
  };
}

function base64Url(value) {
  return Buffer.from(value).toString('base64url');
}

function createServiceAccountAssertion(credentials, nowSeconds = Math.floor(Date.now() / 1000)) {
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64Url(JSON.stringify({
    iss: credentials.clientEmail,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    iat: nowSeconds,
    exp: nowSeconds + 3600,
  }));
  const unsigned = `${header}.${claims}`;
  const signer = createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  return `${unsigned}.${signer.sign(credentials.privateKey, 'base64url')}`;
}

async function getGoogleAccessToken(config, fetchImpl = fetch) {
  const credentials = parseServiceAccount(config.credentialsJson);
  const assertion = createServiceAccountAssertion(credentials);
  const response = await fetchImpl('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.access_token) {
    throw Object.assign(new Error('google_auth_failed'), { code: 'google_auth_failed' });
  }
  return result.access_token;
}

function formatKoreanTimestamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).formatToParts(date).reduce((result, part) => ({ ...result, [part.type]: part.value }), {});
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}:${parts.second}`;
}

function safeSheetText(value) {
  const text = String(value || '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  return /^\s*[=+\-@]/.test(text) ? `'${text}` : text;
}

async function appendToGoogleSheet(payload, config, fetchImpl = fetch, date = new Date()) {
  const accessToken = await getGoogleAccessToken(config, fetchImpl);
  const range = `${config.sheetName}!A:V`;
  const endpoint = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.sheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
  const values = [[
    formatKoreanTimestamp(date),
    safeSheetText(payload.name),
    payload.phone,
    safeSheetText(payload.email),
    '',
    payload.privacyConsent ? '동의' : '미동의',
    payload.newsConsent ? '동의' : '미동의',
    safeSheetText(payload.ageGroup),
    safeSheetText(payload.region),
    safeSheetText(payload.jobType),
    safeSheetText(payload.jobDetail),
    safeSheetText(payload.aiLevel),
    safeSheetText(payload.readingLevel),
    safeSheetText(payload.motivation),
    safeSheetText(payload.snsUrl),
    safeSheetText(payload.workshop),
    safeSheetText(payload.referral),
    safeSheetText(payload.referrer),
    payload.rulesConsent ? '동의' : '미동의',
    payload.refundConsent ? '확인' : '미확인',
    safeSheetText(payload.season),
    payload.applicationId,
  ]];
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ range, majorDimension: 'ROWS', values }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.updates?.updatedRows !== 1) {
    throw Object.assign(new Error('google_sheets_append_failed'), { code: 'sheets_append_failed' });
  }
  await ensureSheetHeaders(config, accessToken, fetchImpl).catch(() => null);
  return { applicationId: payload.applicationId };
}

// 새 질문 칸(H~V) 제목이 비어 있으면 1행에 제목을 채운다. 1행이 신청 데이터이면 건드리지 않는다.
async function ensureSheetHeaders(config, accessToken, fetchImpl = fetch) {
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.sheetId)}/values/`;
  const headerRange = `${config.sheetName}!A1:V1`;
  const response = await fetchImpl(`${base}${encodeURIComponent(headerRange)}`, {
    headers: { authorization: `Bearer ${accessToken}` },
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) return false;
  const row = result?.values?.[0] || [];
  if (/^\d{4}-\d{2}-\d{2}/.test(String(row[0] || ''))) return false;
  if (String(row[7] || '').trim()) return false;
  const put = await fetchImpl(`${base}${encodeURIComponent(headerRange)}?valueInputOption=RAW`, {
    method: 'PUT',
    headers: { authorization: `Bearer ${accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ range: headerRange, majorDimension: 'ROWS', values: [SHEET_HEADERS] }),
  });
  return put.ok;
}

module.exports = {
  CHOICES,
  SHEET_HEADERS,
  appendToGoogleSheet,
  ensureSheetHeaders,
  createServiceAccountAssertion,
  formatKoreanTimestamp,
  getJoinConfig,
  getGoogleAccessToken,
  isAllowedOrigin,
  normalizePhone,
  parseServiceAccount,
  safeSheetText,
  validateJoinPayload,
};
