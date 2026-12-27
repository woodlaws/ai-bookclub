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
    const required = [
      ['ageGroup', '연령대를 선택해 주세요.'],
      ['region', '지역을 선택해 주세요.'],
      ['jobType', '하시는 일을 선택해 주세요.'],
      ['aiLevel', 'AI 활용 정도를 선택해 주세요.'],
      ['readingLevel', '최근 1년 독서량을 선택해 주세요.'],
      ['workshop', '워크숍 참여 의향을 선택해 주세요.'],
      ['referral', '알게 된 경로를 선택해 주세요.'],
    ];
    const errorNames = ['name', 'phone', 'email', 'privacy', 'rules', 'refund', 'jobDetail', 'motivation', ...required.map(([n]) => n)];
    const validate = () => {
      errorNames.forEach((name) => fieldError(name, ''));
      const name = value('name').trim();
      const phone = value('phone').replace(/\D/g, '');
      const email = value('email').trim();
      let firstInvalid = null;
      const fail = (key, message) => { fieldError(key, message); if (!firstInvalid) firstInvalid = key; };
      if (name.length < 2 || name.length > 40) fail('name', '이름은 2~40자로 입력해 주세요.');
      if (!/^01[016789]\d{7,8}$/.test(phone)) fail('phone', '휴대전화 번호를 확인해 주세요.');
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('email', '이메일 형식을 확인해 주세요.');
      required.forEach(([key, message]) => { if (!value(key)) fail(key, message); });
      if (value('jobDetail').trim().length < 2) fail('jobDetail', '하시는 일을 구체적으로 적어 주세요.');
      if (value('motivation').replace(/\s/g, '').length < 30) fail('motivation', '지원 동기와 목표를 30자 이상 적어 주세요.');
      if (!form.elements.rulesConsent.checked) fail('rules', '클럽 약속 3가지에 동의해 주세요.');
      if (!form.elements.refundConsent.checked) fail('refund', '참여 비용과 환불 규정을 확인해 주세요.');
      if (!form.elements.privacyConsent.checked) fail('privacy', '필수 개인정보 수집·이용 동의가 필요합니다.');
      if (firstInvalid) {
        const node = document.getElementById(`${firstInvalid}-error`);
        const target = node?.closest('.form-field') || node;
        target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return !firstInvalid;
    };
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
      if (!validate()) return setStatus('입력 내용을 확인해 주세요.', 'error');
      const submit = document.getElementById('join-submit');
      submit.disabled = true;
      submit.textContent = '접수 중…';
      setStatus('신청 내용을 안전하게 저장하고 있습니다.');
      const payload = {
        applicationId: getApplicationId(),
        name: form.elements.name.value,
        phone: form.elements.phone.value,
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
