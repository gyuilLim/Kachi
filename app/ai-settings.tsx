import { useEffect, useRef, useState } from 'react';
import { Settings, X, LoaderCircle } from 'lucide-react';
import { t } from '@/lib/i18n/ui';
import { languages } from '@/lib/i18n/languages';
import { briefingLanguages, type BriefingLanguage } from '@/lib/i18n/briefing';
import { providers, defaultBase, editable, local, type Provider, type Status } from '@/lib/ai/providers';
import './ai.css';

export function useStatus() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    fetch('/api/ai', { signal: abort.signal, cache: 'no-store' })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json() as Promise<Status>;
      })
      .then(setStatus)
      .catch(() => {
        if (!abort.signal.aborted) setError(true);
      });
    return () => abort.abort();
  }, []);
  return { status, error };
}
export function SettingsButton({ status, wide = false }: { status: Status; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className={wide ? 'cp-button cp-button-primary' : 'ai-gear'}
        aria-label={t('AI 설정')}
        onClick={() => setOpen(true)}
      >
        <Settings size={18} />
        {wide && t('AI 연결')}
      </button>
      {open && <SettingsDialog status={status} close={() => setOpen(false)} />}
    </>
  );
}
const failures: Record<string, string> = {
  admin: '관리자 키를 확인하세요.',
  auth: '로그인 또는 API 키를 확인하세요.',
  'rate-limit': '사용 한도에 도달했어요.',
  'invalid-output': '모델이 요청한 JSON 형식으로 응답하지 않았어요.',
  timeout: '연결 시간이 초과됐어요.',
};
function SettingsDialog({ status, close }: { status: Status; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [id, setId] = useState<Provider>(status.demo ? 'openai' : status.provider);
  const [base, setBase] = useState(status.demo ? defaultBase('openai', status.container) : status.base);
  const [key, setKey] = useState(''),
    [admin, setAdmin] = useState(''),
    [model, setModel] = useState(status.model);
  const [briefing, setBriefing] = useState<BriefingLanguage>(status.briefing);
  const [models, setModels] = useState<string[]>([]);
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [ok, setOk] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => {
      controller.current?.abort();
      el.close();
    };
  }, []);
  const reusable = status.hasKey && status.provider === id && status.base === base;
  function change(next: Provider) {
    setId(next);
    setBase(next === status.provider ? status.base : defaultBase(next, status.container));
    setModel(next === status.provider ? status.model : '');
    setKey('');
    setModels([]);
  }
  async function send(action: 'test' | 'save' | 'models') {
    setNotice('');
    setBusy(true);
    setOk(false);
    const abort = (controller.current = new AbortController());
    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Kachi': 'settings' },
        signal: abort.signal,
        body: JSON.stringify({ action, provider: id, model, base, key, admin, briefing, reuse: !key && reusable }),
      });
      const data = await response.json() as {error:string;models:string[]};
      if (!response.ok) {
        setNotice(t(failures[data.error] || '연결할 수 없어요. 주소와 모델 ID를 확인하세요.'));
        return;
      }
      if (action === 'save') {
        window.location.reload();
        return;
      }
      if (action === 'models') {
        setModels(data.models);
        setModel(data.models.includes(model) ? model : data.models[0] || '');
        if (!data.models.length) setNotice(t('설치된 모델이 없어요.'));
      } else {
        setOk(true);
        setNotice(t('연결 성공'));
      }
    } catch {
      if (!abort.signal.aborted) setNotice(t('요청을 처리하지 못했어요.'));
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog className="ai-dialog" aria-labelledby="ai-settings" ref={ref} onCancel={close}>
      <form
        onChange={() => setNotice('')}
        onSubmit={(e) => {
          e.preventDefault();
          void send('save');
        }}
      >
        <header>
          <h2 id="ai-settings">{t('AI 설정')}</h2>
          <button type="button" aria-label={t('닫기')} onClick={close}>
            <X size={20} />
          </button>
        </header>
        <fieldset disabled={busy}>
          <label>
            {t('AI 제공자')}
            <select value={id} onChange={(e) => change(e.target.value as Provider)}>
              {Object.entries(providers)
                .filter(([value]) => !status.container || value !== 'codex')
                .map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
            </select>
          </label>
          {id === 'codex' ? (
            <p>{status.signedIn ? t('로그인됨') : 'codex login'}</p>
          ) : (
            <>
              {editable(id) && (
                <label>
                  Base URL
                  <input
                    type="url"
                    required
                    value={base}
                    placeholder="https://example.com/v1"
                    onChange={(e) => {
                      setBase(e.target.value);
                      setModels([]);
                    }}
                  />
                </label>
              )}
              <label>
                {t('모델 ID')}
                <input
                  list="ai-options"
                  required
                  maxLength={200}
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                />
              </label>
              <datalist id="ai-options">
                {models.map((name) => (
                  <option value={name} key={name} />
                ))}
              </datalist>
              <label>
                API Key
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder={
                    reusable ? t('저장된 키 사용') : local(id) || id === 'custom' ? t('선택 사항') : ''
                  }
                  required={!local(id) && id !== 'custom' && !reusable}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                />
              </label>
            </>
          )}
          <label>
            {t('브리핑 작성 언어')}
            <select
              value={briefing}
              aria-describedby="ai-briefing-help"
              onChange={(e) => setBriefing(e.target.value as BriefingLanguage)}
            >
              {briefingLanguages.map((code) => (
                <option key={code} value={code} lang={code}>
                  {languages[code]}
                </option>
              ))}
            </select>
          </label>
          <p id="ai-briefing-help">
            {t('AI가 브리핑을 쓰는 언어예요. 다른 언어로 읽으면 번역 요청이 추가돼요. 바꾸면 현재 소식을 다시 정리해요.')}
          </p>
          {status.remote && (
            <label>
              {t('관리자 키')} · ai-admin.key
              <input
                type="password"
                autoComplete="off"
                required
                value={admin}
                onChange={(e) => setAdmin(e.target.value)}
              />
            </label>
          )}
          {local(id) && (
            <button type="button" onClick={() => send('models')}>
              {t('모델 목록 가져오기')}
            </button>
          )}
          <p>
            {t(
              '저장하면 이 서버의 모든 브리핑에 적용됩니다. 연결 테스트와 자동 갱신 시 API 비용이 발생할 수 있어요.',
            )}
          </p>
          <p role="status" data-ok={ok}>
            {busy ? <LoaderCircle className="spin" size={18} /> : notice}
          </p>
          <footer>
            <button
              type="button"
              onClick={(e) => {
                if (e.currentTarget.form?.reportValidity()) void send('test');
              }}
            >
              {t('연결 테스트')}
            </button>
            <button type="submit">{t('연결 후 저장')}</button>
          </footer>
        </fieldset>
      </form>
    </dialog>
  );
}
