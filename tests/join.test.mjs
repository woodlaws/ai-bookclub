import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import core from '../api/join-core.cjs';

const {
  appendToGoogleSheet,
  formatKoreanTimestamp,
  getJoinConfig,
  normalizePhone,
  safeSheetText,
  validateJoinPayload,
} = core;

const validPayload = (overrides = {}) => ({
  applicationId: 'JOIN-550e8400-e29b-41d4-a716-446655440000',
  name: '홍길동',
  phone: '010-1234-5678',
  email: 'reader@example.com',
  ageGroup: '50대',
  region: '서울',
  jobType: '사업자(대표)',
  jobDetail: '강남에서 카페 운영',
  aiLevel: 'ChatGPT를 가끔 써요',
  readingLevel: '3~5권',
  motivation: '혼자서는 책을 끝까지 못 읽어서 지원합니다. 시즌 1 동안 6권을 다 읽고 싶어요.',
  snsUrl: '',
  workshop: '참여할게요',
  referral: '지인 추천',
  referrer: '',
  rulesConsent: true,
  refundConsent: true,
  privacyConsent: true,
  newsConsent: false,
  website: '',
  startedAt: Date.now() - 2000,
  source: '/join#application',
  ...overrides,
});

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const serviceAccount = JSON.stringify({
  client_email: 'sheet-writer@example.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
});
const config = {
  credentialsJson: serviceAccount,
  sheetId: 'test-sheet-id',
  sheetName: '시트1',
  operatorName: '',
  retentionPeriod: '',
};

test('Sheets 환경 변수 세 가지가 있을 때만 접수가 활성화된다', () => {
  assert.equal(getJoinConfig({}).configured, false);
  assert.equal(getJoinConfig({ GOOGLE_SERVICE_ACCOUNT_JSON: serviceAccount }).configured, false);
  const result = getJoinConfig({
    GOOGLE_SERVICE_ACCOUNT_JSON: serviceAccount,
    GOOGLE_SHEET_ID: config.sheetId,
    GOOGLE_SHEET_NAME: config.sheetName,
  });
  assert.equal(result.configured, true);
  assert.equal(result.sheetName, '시트1');
});

test('휴대전화 앞자리 0을 보존하고 필수·선택 항목을 검증한다', () => {
  assert.equal(normalizePhone('010-1234-5678'), '01012345678');
  assert.equal(normalizePhone('+82 10-1234-5678'), '01012345678');
  assert.equal(validateJoinPayload(validPayload({ phone: '+82 10 1234 5678' })).value.phone, '01012345678');
  const result = validateJoinPayload(validPayload());
  assert.equal(result.ok, true);
  assert.equal(result.value.phone, '01012345678');
  assert.equal(validateJoinPayload(validPayload({ privacyConsent: false })).ok, false);
  assert.equal(validateJoinPayload(validPayload({ email: 'wrong' })).ok, false);
  assert.equal(validateJoinPayload(validPayload({ region: '허용되지 않은 값' })).ok, false);
  assert.equal(validateJoinPayload(validPayload({ ageGroup: '' })).ok, false);
  assert.equal(validateJoinPayload(validPayload({ motivation: '짧은 동기' })).ok, false);
  assert.equal(validateJoinPayload(validPayload({ rulesConsent: false })).ok, false);
  assert.equal(validateJoinPayload(validPayload({ refundConsent: false })).ok, false);
  assert.equal(result.value.season, '2027 시즌 1');
});

test('한국 시간 형식과 수식 시작 입력을 안전한 문자열로 만든다', () => {
  assert.equal(formatKoreanTimestamp(new Date('2026-10-07T00:00:00.000Z')), '2026-10-07 09:00:00');
  assert.equal(safeSheetText('=IMPORTXML("https://example.com")'), '\'=IMPORTXML("https://example.com")');
  assert.equal(safeSheetText('일반 입력'), '일반 입력');
});

test('Google Sheets A:V에 RAW 방식으로 한 행을 추가하고 비어 있는 제목 칸을 채운다', async () => {
  const payload = validateJoinPayload(validPayload()).value;
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), options });
    if (String(url).includes('oauth2.googleapis.com/token')) {
      assert.match(String(options.body), /grant_type=/);
      return new Response(JSON.stringify({ access_token: 'test-access-token' }), { status: 200 });
    }
    if (options?.method === 'POST') return new Response(JSON.stringify({ updates: { updatedRows: 1 } }), { status: 200 });
    if (options?.method === 'PUT') return new Response(JSON.stringify({ updatedRows: 1 }), { status: 200 });
    return new Response(JSON.stringify({ values: [['접수 시각', '이름', '휴대전화', '이메일', '관심 분야', '개인정보 동의', '소식 수신 동의']] }), { status: 200 });
  };

  const result = await appendToGoogleSheet(payload, config, fetchImpl, new Date('2026-10-07T00:00:00.000Z'));
  assert.equal(result.applicationId, payload.applicationId);
  assert.equal(calls.length, 4);
  assert.match(calls[1].url, /values\/%EC%8B%9C%ED%8A%B81!A%3AV:append/);
  assert.match(calls[3].url, /A1%3AV1\?valueInputOption=RAW/);
  assert.equal(JSON.parse(calls[3].options.body).values[0][7], '연령대');
  assert.match(calls[1].url, /valueInputOption=RAW/);
  assert.match(calls[1].url, /insertDataOption=INSERT_ROWS/);
  assert.equal(calls[1].options.headers.authorization, 'Bearer test-access-token');
  const sent = JSON.parse(calls[1].options.body);
  assert.deepEqual(sent.values[0], [
    '2026-10-07 09:00:00', '홍길동', '01012345678', 'reader@example.com', '', '동의', '미동의',
    '50대', '서울', '사업자(대표)', '강남에서 카페 운영', 'ChatGPT를 가끔 써요', '3~5권',
    '혼자서는 책을 끝까지 못 읽어서 지원합니다. 시즌 1 동안 6권을 다 읽고 싶어요.', '', '참여할게요', '지인 추천', '',
    '동의', '확인', '2027 시즌 1', payload.applicationId,
  ]);
});

test('Sheets가 한 행 저장을 확인하지 못하면 실패한다', async () => {
  const payload = validateJoinPayload(validPayload()).value;
  let call = 0;
  await assert.rejects(
    () => appendToGoogleSheet(payload, config, async () => {
      call += 1;
      if (call === 1) return new Response(JSON.stringify({ access_token: 'test-access-token' }), { status: 200 });
      return new Response(JSON.stringify({ error: { status: 'PERMISSION_DENIED' } }), { status: 403 });
    }),
    /google_sheets_append_failed/
  );
});

test('clean URL에서도 가입 폼 스크립트를 절대경로로 불러온다', async () => {
  const html = await readFile(new URL('../join/index.html', import.meta.url), 'utf8');
  assert.match(html, /<script src="\/join\/join-form\.js" defer><\/script>/);
  assert.doesNotMatch(html, /src="\.\/join-form\.js"/);
});
