(() => {
  const ready = () => {
    const form = document.getElementById('join-form');
    if (!form || form.dataset.bound === 'true') return;
    form.dataset.bound = 'true';
    const startedAt = Date.now();
    let configured = false;

    const setStatus = (message, type = '') => {
      const currentStatus = document.getElementById('join-status');
      if (!currentStatus) return;
      currentStatus.textContent = message;
      currentStatus.className = `form-status ${type}`.trim();
    };
    const fieldError = (name, message) => {
      const node = document.getElementById(`${name}-error`);
      if (node) node.textContent = message || '';
    };
    const value = (name) => {
      const field = form.elements[name];
      if (!field) return '';
      if (typeof RadioNodeList !== 'undefined' && field instanceof RadioNodeList) return field.value || '';
      return String(field.value || '');
    };
    // 휴대전화: 숫자만 남기고, +82 10-... 처럼 국가번호로 들어오면 010...으로 바꾼다.
    const normalizePhone = (raw) => {
      let digits = String(raw || '').replace(/\D/g, '');
      if (/^82(1[016789])\d{7,8}$/.test(digits)) digits = `0${digits.slice(2)}`;
      return digits;
    };
    // 화면 순서대로 검사한다. [키, 아래 상태줄에 보여줄 짧은 이름, 칸 아래 안내 문구, 통과 조건]
    const checks = [
      ['name', '1번 이름', '이름은 2~40자로 입력해 주세요.', () => { const n = value('name').trim(); return n.length >= 2 && n.length <= 40; }],
      ['phone', '2번 휴대전화', '휴대전화 번호를 확인해 주세요. (예: 010-1234-5678)', () => /^01[016789]\d{7,8}$/.test(normalizePhone(value('phone')))],
      ['ageGroup', '3번 연령대', '연령대를 선택해 주세요.', () => !!value('ageGroup')],
      ['region', '4번 사는 지역', '지역을 선택해 주세요.', () => !!value('region')],
      ['email', '이메일', '이메일 형식을 확인해 주세요. 없으면 비워 두셔도 됩니다.', () => { const e = value('email').trim(); return !e || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }],
      ['jobType', '5번 하시는 일', '하시는 일을 선택해 주세요.', () => !!value('jobType')],
      ['jobDetail', '6번 하시는 일(구체적으로)', '하시는 일을 구체적으로 적어 주세요.', () => value('jobDetail').trim().length >= 2],
      ['aiLevel', '7번 AI 활용 정도', 'AI 활용 정도를 하나 눌러 주세요.', () => !!value('aiLevel')],
      ['readingLevel', '8번 최근 1년 독서량', '최근 1년 독서량을 하나 눌러 주세요.', () => !!value('readingLevel')],
      ['motivation', '9번 지원 동기(30자 이상)', '지원 동기와 목표를 30자 이상 적어 주세요. (띄어쓰기 제외)', () => value('motivation').replace(/\s/g, '').length >= 30],
      ['workshop', '11번 워크숍 참여 의향', '워크숍 참여 의향을 하나 눌러 주세요.', () => !!value('workshop')],
      ['referral', '12번 알게 된 경로', '알게 된 경로를 선택해 주세요.', () => !!value('referral')],
      ['rules', '약속 3가지 동의 체크', '[필수] 약속 3가지 동의에 체크해 주세요.', () => form.elements.rulesConsent.checked],
      ['refund', '환불 규정 확인 체크', '[필수] 참여 비용과 환불 규정 확인에 체크해 주세요.', () => form.elements.refundConsent.checked],
      ['privacy', '개인정보 동의 체크', '[필수] 개인정보 수집·이용 동의에 체크해 주세요.', () => form.elements.privacyConsent.checked],
    ];
    const invalidHost = (key) => {
      const node = document.getElementById(`${key}-error`);
      if (!node) return null;
      // 동의 체크칸은 바로 위 체크 줄을, 나머지는 칸 전체를 표시한다.
      const prev = node.previousElementSibling;
      if (prev?.classList.contains('check-row')) return prev;
      return node.closest('.form-field') || node;
    };
    let attempted = false;
    const validate = ({ scroll = false } = {}) => {
      const failed = [];
      checks.forEach(([key, label, message, ok]) => {
        const pass = ok();
        fieldError(key, pass ? '' : message);
        invalidHost(key)?.classList.toggle('is-invalid', !pass);
        if (!pass) failed.push({ key, label });
      });
      if (scroll && failed.length) {
        const target = invalidHost(failed[0].key);
        const smooth = 'scrollBehavior' in document.documentElement.style;
        target?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'center' });
        const control = target?.querySelector('input:not([type="hidden"]), select, textarea');
        if (control) setTimeout(() => { try { control.focus({ preventScroll: true }); } catch { /* 일부 브라우저 */ } }, smooth ? 450 : 0);
      }
      return failed;
    };
    const failMessage = (failed) => {
      const names = failed.map((f) => f.label);
      const shown = names.length > 4 ? `${names.slice(0, 4).join(', ')} 외 ${names.length - 4}개` : names.join(', ');
      return `아직 안 된 항목 ${failed.length}개: ${shown}. 빨간색으로 표시한 곳을 채워 주세요.`;
    };
    // 한 번 신청하기를 누른 뒤에는 고칠 때마다 바로 빨간 표시를 지운다.
    const recheck = () => {
      if (!attempted) return;
      const failed = validate();
      setStatus(failed.length ? failMessage(failed) : '모두 입력되었습니다. 신청하기를 눌러 주세요.', failed.length ? 'error' : '');
    };
    form.addEventListener('input', recheck);
    form.addEventListener('change', recheck);
    const motivation = form.elements.motivation;
    const counter = document.getElementById('motivation-count');
    const updateCount = () => {
      if (!motivation || !counter) return;
      const count = motivation.value.replace(/\s/g, '').length;
      counter.textContent = count >= 30 ? `${count}자 ✓` : `${count}자 / 30자 이상`;
      counter.className = `char-count${count >= 30 ? ' ok' : ''}`;
    };
    motivation?.addEventListener('input', updateCount);
    updateCount();
    const getApplicationId = () => {
      let id = sessionStorage.getItem('joinApplicationId');
      if (!id) {
        id = `JOIN-${crypto.randomUUID()}`;
        sessionStorage.setItem('joinApplicationId', id);
      }
      return id;
    };

    fetch('/api/join-config', { headers: { accept: 'application/json' }, cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok || body.ok !== true) throw new Error('config');
        if (body.privacy?.operatorName) document.getElementById('privacy-operator').textContent = body.privacy.operatorName;
        if (body.privacy?.retentionPeriod) document.getElementById('privacy-retention').textContent = body.privacy.retentionPeriod;
        configured = body.configured === true;
        document.getElementById('join-submit').disabled = !configured;
        setStatus(configured ? '신청 내용을 입력해 주세요.' : '온라인 신청 접수 준비 중입니다.');
      })
      .catch(() => {
        document.getElementById('join-submit').disabled = true;
        setStatus('온라인 신청 접수 준비 중입니다.');
      });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!configured) return setStatus('온라인 신청 접수 준비 중입니다.');
      attempted = true;
      const failed = validate({ scroll: true });
      if (failed.length) return setStatus(failMessage(failed), 'error');
      const submit = document.getElementById('join-submit');
      submit.disabled = true;
      submit.textContent = '접수 중…';
      setStatus('신청 내용을 안전하게 저장하고 있습니다.');
      const payload = {
        applicationId: getApplicationId(),
        name: form.elements.name.value,
        phone: normalizePhone(form.elements.phone.value),
        email: form.elements.email.value,
        ageGroup: value('ageGroup'),
        region: value('region'),
        jobType: value('jobType'),
        jobDetail: value('jobDetail'),
        aiLevel: value('aiLevel'),
        readingLevel: value('readingLevel'),
        motivation: value('motivation'),
        snsUrl: value('snsUrl'),
        workshop: value('workshop'),
        referral: value('referral'),
        referrer: value('referrer'),
        rulesConsent: form.elements.rulesConsent.checked,
        refundConsent: form.elements.refundConsent.checked,
        privacyConsent: form.elements.privacyConsent.checked,
        newsConsent: form.elements.newsConsent.checked,
        website: form.elements.website.value,
        startedAt,
        source: `${location.pathname}${location.hash}`,
      };
      try {
        const response = await fetch('/api/join', {
          method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(payload),
        });
        const body = await response.json().catch(() => null);
        if (!response.ok || body?.ok !== true || body.applicationId !== payload.applicationId) throw new Error(body?.message || '신청을 저장하지 못했습니다.');
        form.reset();
        attempted = false;
        updateCount();
        sessionStorage.removeItem('joinApplicationId');
        configured = false;
        setStatus('신청이 접수되었습니다. 1월 5일(화) 마감 후 운영진이 입력하신 연락처로 개별 안내를 드리겠습니다.', 'success');
      } catch (error) {
        submit.disabled = false;
        setStatus(error?.message || '신청을 저장하지 못했습니다. 입력 내용은 그대로 유지됩니다. 잠시 후 다시 시도해 주세요.', 'error');
      } finally {
        submit.textContent = '2027 시즌 1 신청하기';
      }
    });
  };
  const start = () => setTimeout(ready, 150);
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
})();
