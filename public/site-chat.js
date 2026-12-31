// Agentibe website assistant — embeddable widget for connected supplier sites.
// Paste on the supplier website:
//   <script src="https://<agentibe-host>/site-chat.js" data-connection="<connection-id>" defer></script>
// Renders a launcher + dialog; questions go to /api/site-chat/<id> which answers
// only from the supplier's own published catalog and knowledge facts.
(() => {
  const script = document.currentScript;
  const connection = script?.dataset?.connection || '';
  if (!/^[-a-zA-Z0-9_]{1,80}$/.test(connection)) return;
  const api = new URL(script.src).origin + '/api/site-chat/' + encodeURIComponent(connection);
  const css = document.createElement('style');
  css.textContent = `
    .agc-launch{position:fixed;bottom:18px;right:18px;z-index:99998;border:0;border-radius:999px;padding:12px 18px;background:#14332b;color:#fff;font:600 14px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.25)}
    .agc-launch:hover{background:#1d4a3e}
    .agc-dialog{position:fixed;bottom:78px;right:18px;z-index:99999;width:min(360px,calc(100vw - 36px));height:min(480px,calc(100vh - 110px));display:flex;flex-direction:column;background:#fff;border:1px solid #d8ddd9;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,.22);font:14px/1.45 system-ui,sans-serif;color:#1b1f1d}
    .agc-dialog[hidden]{display:none}
    .agc-head{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid #e6eae7}
    .agc-head strong{font-size:14px}
    .agc-head button{border:0;background:none;font-size:18px;cursor:pointer;color:#555}
    .agc-log{flex:1;overflow-y:auto;padding:10px 14px;display:flex;flex-direction:column;gap:8px}
    .agc-msg{max-width:88%;padding:8px 11px;border-radius:10px;white-space:pre-wrap;word-break:break-word}
    .agc-q{align-self:flex-end;background:#e8f0ec}
    .agc-a{align-self:flex-start;background:#f4f5f3}
    .agc-a.agc-ungrounded{border:1px dashed #b8a05a}
    .agc-src{font-size:12px;margin-top:4px}
    .agc-src a{color:#276749}
    .agc-note{font-size:11px;color:#77817b;padding:0 14px 6px}
    .agc-form{display:flex;gap:8px;padding:10px 14px;border-top:1px solid #e6eae7}
    .agc-form input{flex:1;border:1px solid #cfd6d1;border-radius:8px;padding:8px 10px;font:inherit}
    .agc-form button{border:0;border-radius:8px;padding:8px 14px;background:#14332b;color:#fff;font:inherit;cursor:pointer}
    .agc-form button:disabled{opacity:.5;cursor:default}`;
  document.head.append(css);
  const launch = document.createElement('button');
  launch.type = 'button'; launch.className = 'agc-launch'; launch.textContent = 'Ask us';
  const dialog = document.createElement('div');
  dialog.className = 'agc-dialog'; dialog.hidden = true; dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-label', 'Website assistant');
  const head = document.createElement('div'); head.className = 'agc-head';
  const title = document.createElement('strong'); title.textContent = 'Ask about us';
  const close = document.createElement('button'); close.type = 'button'; close.textContent = '×'; AgentibeLocale.setAttribute(close,"aria-label",'Close');
  head.append(title, close);
  const log = document.createElement('div'); log.className = 'agc-log'; log.setAttribute('aria-live', 'polite');
  const note = document.createElement('p'); note.className = 'agc-note';
  note.textContent = 'Answers come from this business’s published catalog and information — marked supplier-provided. Confirm price and availability before purchase.';
  const form = document.createElement('form'); form.className = 'agc-form';
  const input = document.createElement('input'); input.maxLength = 500; input.required = true; input.placeholder = 'Ask a question…'; input.setAttribute('aria-label', 'Your question');
  const send = document.createElement('button'); send.type = 'submit'; AgentibeLocale.setText(send,'Send');
  form.append(input, send);
  dialog.append(head, log, note, form);
  document.body.append(launch, dialog);
  const bubble = (text, cls) => { const el = document.createElement('div'); el.className = 'agc-msg ' + cls; el.textContent = text; log.append(el); log.scrollTop = log.scrollHeight; return el; };
  launch.addEventListener('click', () => { dialog.hidden = false; launch.hidden = true; if (!log.children.length) bubble('Hello — ask me anything about this business, its products or services.', 'agc-a'); input.focus(); });
  close.addEventListener('click', () => { dialog.hidden = true; launch.hidden = false; });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question) return;
    input.value = ''; send.disabled = true;
    bubble(question, 'agc-q');
    const pending = bubble('…', 'agc-a');
    try {
      const response = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'The assistant is unavailable right now.');
      pending.textContent = data.reply;
      if (data.grounded === false) pending.classList.add('agc-ungrounded');
      for (const source of (data.sources || []).slice(0, 4)) {
        const line = document.createElement('div'); line.className = 'agc-src';
        const link = document.createElement('a'); link.href = source; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = 'Source: ' + source;
        line.append(link); pending.append(line);
      }
    } catch (error) { pending.textContent = error.message; }
    send.disabled = false; input.focus();
  });
})();
