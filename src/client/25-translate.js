const TRANSLATE_ROUTE = '/business-analysis-kit/translate';

function isSingleEnglishWord(text) {
  return /^[A-Za-z]+(?:['’-][A-Za-z]+)*$/.test(text);
}

function normalizeSelectedText(value) {
  let text = String(value ?? '').trim();
  for (let pass = 0; pass < 2; pass += 1) {
    // Inline code and emphasis are presentation syntax, not part of the selected text.
    const unwrapped = text.replace(/^(`+)([\s\S]*?)\1$/, '$2').trim();
    if (unwrapped === text) break;
    text = unwrapped;
  }
  return text;
}

function readTranslationText(readText) {
  const selected = readText();
  if (selected === null) return '';
  let domText = '';
  try {
    domText = window.getSelection()?.toString() ?? '';
  } catch { /* fall back to the slot's selection reader */ }
  return normalizeSelectedText(domText.trim() || selected);
}

function readSelectionAnchor() {
  try {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;
    const rect = selection.getRangeAt(0).getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) return null;
    return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
  } catch {
    return null;
  }
}

function elementAnchor(element) {
  if (!element || typeof element.getBoundingClientRect !== 'function') return null;
  const rect = element.getBoundingClientRect();
  return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
}

function translateErrorKey(code) {
  if (code === 'TRANSLATION_TEXT_LIMIT' || code === 'SELECTION_TOO_LONG') {
    return 'Selected text is too long. Select a shorter passage.';
  }
  if (code === 'TRANSLATION_TIMEOUT') return 'Translation timed out. Please try again.';
  if (code === 'TRANSLATION_HTTP_ERROR'
    || code === 'TRANSLATION_REQUEST_FAILED'
    || code === 'TRANSLATION_INVALID_RESPONSE'
    || code === 'TRANSLATION_RESPONSE_LIMIT') {
    return 'Translator is unavailable. Please try again later.';
  }
  return 'Translation failed. Please try again.';
}

function createTranslationStore() {
  let state = {
    status: 'idle',
    source: '',
    result: '',
    error: '',
    word: false,
    anchor: null,
    phonetic: '',
  };
  let requestId = 0;
  let controller = null;
  let timer = null;
  const listeners = new Set();
  const emit = () => {
    for (const listener of listeners) listener();
  };
  const set = (patch) => {
    state = { ...state, ...patch };
    emit();
  };
  const cancelPending = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    if (controller) {
      controller.abort();
      controller = null;
    }
  };
  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    clear() {
      cancelPending();
      requestId += 1;
      set({ status: 'idle', source: '', result: '', error: '', word: false, anchor: null, phonetic: '' });
    },
    async start(text, anchor) {
      const source = String(text ?? '').trim();
      if (!source) {
        this.clear();
        return;
      }
      cancelPending();
      requestId += 1;
      const currentRequest = requestId;
      set({
        status: 'loading',
        source,
        result: '',
        error: '',
        word: isSingleEnglishWord(source),
        anchor: anchor || null,
        phonetic: '',
      });
      controller = new AbortController();
      const activeController = controller;
      timer = setTimeout(() => {
        try { activeController.abort(); } catch { /* already completed */ }
        if (requestId === currentRequest && state.status === 'loading') {
          set({ status: 'error', error: 'Translation timed out. Please try again.' });
        }
      }, 15000);
      try {
        const response = await fetch(TRANSLATE_ROUTE, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text: source }),
          signal: activeController.signal,
        });
        let payload = null;
        try { payload = await response.json(); } catch { /* non-JSON response */ }
        if (requestId !== currentRequest || state.status !== 'loading') return;
        if (!response.ok) {
          const code = payload && typeof payload.error === 'string' ? payload.error : '';
          set({ status: 'error', error: translateErrorKey(code) });
          return;
        }
        const translation = payload && typeof payload.translation === 'string'
          ? payload.translation
          : '';
        if (!translation) {
          set({ status: 'error', error: 'Translation failed. Please try again.' });
          return;
        }
        set({
          status: 'success',
          result: translation,
          error: '',
          phonetic: payload && typeof payload.phonetic === 'string' ? payload.phonetic : '',
        });
      } catch (error) {
        if (requestId !== currentRequest) return;
        if (error && error.name === 'AbortError') return;
        set({ status: 'error', error: 'Translation failed. Please try again.' });
      } finally {
        if (requestId === currentRequest) {
          if (timer !== null) {
            clearTimeout(timer);
            timer = null;
          }
          controller = null;
        }
      }
    },
  };
}

const translationStore = createTranslationStore();

function useTranslationStore() {
  const [state, setState] = useState(() => translationStore.get());
  useEffect(() => {
    const update = () => setState(translationStore.get());
    const unsubscribe = translationStore.subscribe(update);
    update();
    return unsubscribe;
  }, []);
  return state;
}

const TRANSLATE_CSS = `
.ba-translate-action {
  padding: 5px 10px;
  border: 0;
  border-radius: 0;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: var(--dsw-font-xs-13, 13px/18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
  white-space: nowrap;
  cursor: pointer;
}
.ba-translate-action:focus-visible { background: var(--dsw-alias-button-floating-hover); }
@media (hover: hover) {
  .ba-translate-action:hover { background: var(--dsw-alias-button-floating-hover); }
}
.ba-translation-card {
  position: fixed;
  z-index: 2147483000;
  box-sizing: border-box;
  padding: 12px 14px 13px;
  border: 1px solid var(--dsw-alias-border-l3);
  border-radius: 12px;
  background: var(--dsw-alias-button-floating-fill, #fff);
  color: var(--dsw-alias-label-primary, #0f1115);
  box-shadow: var(--dsw-elevation-panel, 0 4px 16px rgba(0, 0, 0, .14));
  font: var(--dsw-font-sm-14, 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);
  overflow: auto;
  overscroll-behavior: contain;
  user-select: text;
}
.ba-translation-title {
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
  font-weight: 600;
}
.ba-translation-source {
  display: -webkit-box;
  margin-top: 4px;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-size: 12.5px;
  line-height: 1.45;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}
.ba-translation-phonetic {
  margin-top: 2px;
  color: var(--dsw-alias-label-secondary);
  font-family: "Segoe UI", "Microsoft YaHei", sans-serif;
  font-size: 12.5px;
  line-height: 1.45;
}
.ba-translation-result {
  margin-top: 10px;
  color: var(--dsw-alias-label-primary);
  font-size: 14.5px;
  line-height: 1.6;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.ba-translation-state {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 1.5;
}
.ba-translation-error { color: var(--dsw-alias-state-error-primary); }
.ba-translation-spinner {
  width: 14px;
  height: 14px;
  flex: none;
  border: 2px solid var(--dsw-alias-border-l3);
  border-top-color: var(--dsw-alias-label-primary);
  border-radius: 50%;
  animation: ba-translation-spin .8s linear infinite;
}
@keyframes ba-translation-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .ba-translation-spinner { animation: none; }
}
`;

function TranslateSelectionAction({ ctx, readText, clearSelection, dismiss }) {
  const t = useT(ctx);
  return h(React.Fragment, null,
    h('style', null, TRANSLATE_CSS),
    h('button', {
      type: 'button',
      className: 'ba-translate-action',
      'data-ba-translate-action': 'true',
      onPointerDown: (event) => event.preventDefault(),
      onClick: (event) => {
        const text = readTranslationText(readText);
        if (!text) {
          dismiss();
          return;
        }
        const anchor = readSelectionAnchor() || elementAnchor(event.currentTarget);
        void translationStore.start(text, anchor);
        clearSelection();
        dismiss();
      },
    }, t('Translate')));
}

function translationCardPosition(anchor) {
  const viewportWidth = window.innerWidth || 1024;
  const viewportHeight = window.innerHeight || 768;
  const margin = 8;
  const width = Math.max(200, Math.min(360, viewportWidth - margin * 2));
  const rect = anchor || {
    left: viewportWidth - width - margin,
    right: viewportWidth - margin,
    top: Math.round(viewportHeight / 2),
    bottom: Math.round(viewportHeight / 2),
  };
  const left = Math.min(Math.max(margin, rect.left), Math.max(margin, viewportWidth - width - margin));
  const belowSpace = viewportHeight - (rect.bottom ?? rect.top) - margin * 2;
  const aboveSpace = (rect.top ?? rect.bottom) - margin * 2;
  const placeBelow = belowSpace >= 140 || belowSpace >= aboveSpace;
  if (placeBelow) {
    return {
      left,
      top: (rect.bottom ?? rect.top) + margin,
      width,
      maxHeight: Math.min(420, Math.max(96, belowSpace)),
    };
  }
  return {
    left,
    bottom: viewportHeight - (rect.top ?? rect.bottom) + margin,
    width,
    maxHeight: Math.min(420, Math.max(96, aboveSpace)),
  };
}

function TranslateOverlay({ ctx }) {
  const t = useT(ctx);
  const state = useTranslationStore();

  useEffect(() => {
    if (state.status === 'idle') return undefined;
    const onPointerDown = (event) => {
      if (event.button !== 0) return;
      // A primary click anywhere, including on the result card, dismisses the translation.
      translationStore.clear();
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') translationStore.clear();
    };
    window.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [state.status]);

  if (state.status === 'idle') return h('style', null, TRANSLATE_CSS);
  const style = translationCardPosition(state.anchor);
  return h(React.Fragment, null,
    h('style', null, TRANSLATE_CSS),
    h('div', {
      className: 'ba-translation-card',
      style,
      role: 'status',
      'aria-live': 'polite',
      'aria-label': t('Translation'),
      'data-ba-translation': 'true',
      'data-translation-status': state.status,
    },
    h('div', { className: 'ba-translation-title' }, t(state.word ? 'Word meaning' : 'Translation')),
    h('div', { className: 'ba-translation-source', lang: 'en' }, state.source),
    state.phonetic ? h('div', { className: 'ba-translation-phonetic', lang: 'en' }, state.phonetic) : null,
    state.status === 'loading'
      ? h('div', { className: 'ba-translation-state' },
        h('span', { className: 'ba-translation-spinner', 'aria-hidden': true }),
        t('Translating…'))
      : state.status === 'error'
        ? h('div', { className: 'ba-translation-state ba-translation-error', role: 'alert' }, t(state.error))
        : h('div', { className: 'ba-translation-result', lang: 'zh-CN' }, state.result)));
}
