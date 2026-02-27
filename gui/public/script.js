// ── DOM refs ──────────────────────────────────────────────────
const statusEl         = document.getElementById('status');
const tokensTextarea   = document.getElementById('deviceTokens');
const payloadTextarea  = document.getElementById('payload');
const saveNameInput    = document.getElementById('saveName');
const savedListDiv     = document.getElementById('savedList');
const sendBtn          = document.getElementById('sendBtn');
const tokenBadge       = document.getElementById('tokenCount');
const failedSection    = document.getElementById('failedSection');
const failedTokensArea = document.getElementById('failedTokens');
const failedSummary    = document.getElementById('failedSummary');

// 現在ロードしている設定名（未ロード時は null）
let activeConfigName = null;

// ── Token input ───────────────────────────────────────────────

function parseTokens(text) {
  // 改行・カンマ・スペースをすべて区切り文字として扱う
  return text.split(/[\s,]+/).map((t) => t.trim()).filter((t) => t.length > 0);
}

function normalizeTokenInput() {
  const tokens = parseTokens(tokensTextarea.value);
  tokensTextarea.value = tokens.join('\n');
  refreshTokenBadge(tokens.length);
}

function refreshTokenBadge(count) {
  tokenBadge.textContent = count;
  tokenBadge.className = 'token-badge' + (count === 0 ? ' zero' : '');
}

// ペースト直後に正規化（ペーストが DOM に反映されてから実行）
tokensTextarea.addEventListener('paste', () => setTimeout(normalizeTokenInput, 0));

// フォーカスを外したときも正規化
tokensTextarea.addEventListener('blur', normalizeTokenInput);

// 入力中はバッジだけリアルタイム更新
tokensTextarea.addEventListener('input', () => {
  refreshTokenBadge(parseTokens(tokensTextarea.value).length);
});

// 保存名 input で Enter → 保存
saveNameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') saveConfig();
});

// ── Status ────────────────────────────────────────────────────

function updateStatus(message, type = 'success') {
  statusEl.className = `status-${type}`;
  statusEl.textContent = message;
}

function clearStatus() {
  statusEl.className = '';
  statusEl.textContent = '';
}

// ── JSON format ───────────────────────────────────────────────

function formatJson() {
  clearStatus();
  const cleaned = payloadTextarea.value.trim().replace(/,\s*([}\]])/g, '$1');
  try {
    payloadTextarea.value = JSON.stringify(JSON.parse(cleaned), null, 2);
    updateStatus('JSON を整形しました。', 'idle');
  } catch {
    updateStatus('無効な JSON 形式です。', 'error');
  }
}

// ── Send ──────────────────────────────────────────────────────

async function sendMessage() {
  clearStatus();
  failedSection.style.display = 'none';

  const tokens = parseTokens(tokensTextarea.value);
  const payloadText = payloadTextarea.value.trim();

  if (tokens.length === 0) { updateStatus('トークンを入力してください。', 'error'); return; }
  if (!payloadText)         { updateStatus('ペイロードを入力してください。', 'error'); return; }

  let payload;
  try { payload = JSON.parse(payloadText); }
  catch { updateStatus('ペイロードの JSON 形式が不正です。', 'error'); return; }

  sendBtn.disabled = true;
  updateStatus(`送信中... (${tokens.length} 件)`, 'idle');

  try {
    const res = await fetch('/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tokens, payload }),
    });
    const result = await res.json();

    if (!res.ok) { updateStatus(`送信失敗: ${result.error}`, 'error'); return; }

    const type = result.failureCount > 0 ? 'error' : 'success';
    updateStatus(
      `送信完了: 成功 ${result.successCount} 件 / 失敗 ${result.failureCount} 件  (計 ${result.totalTokens} 件)`,
      type,
    );

    if (result.failureCount > 0 && result.failedTokens?.length > 0) {
      failedTokensArea.value = result.failedTokens
        .map((t) => `${t.token}  [${t.errorCode || 'unknown'}]`)
        .join('\n');
      failedSummary.textContent = `失敗したトークン (${result.failureCount} 件)`;
      failedSection.style.display = '';
      failedSection.open = true;
    }
  } catch (e) {
    updateStatus(`エラー: ${e.message}`, 'error');
  } finally {
    sendBtn.disabled = false;
  }
}

function copyFailedTokens() {
  const tokens = failedTokensArea.value
    .split('\n')
    .map((l) => l.split('  [')[0].trim())
    .filter((t) => t.length > 0)
    .join('\n');
  navigator.clipboard.writeText(tokens).then(() => {
    updateStatus('クリップボードにコピーしました。', 'idle');
  });
}

// ── Active config state ───────────────────────────────────────

function setActiveConfig(name) {
  activeConfigName = name;
  saveNameInput.value = name ?? '';
  // サイドバーのアクティブ状態を更新
  document.querySelectorAll('.saved-item').forEach((el) => {
    el.classList.toggle('active', el.dataset.name === name);
  });
}

// ── Save / Load / Delete ──────────────────────────────────────

async function saveConfig() {
  const name = saveNameInput.value.trim();
  if (!name) { saveNameInput.focus(); return; }

  const tokens = parseTokens(tokensTextarea.value);
  if (tokens.length === 0) { updateStatus('トークンを入力してください。', 'error'); return; }

  let payload;
  try { payload = JSON.parse(payloadTextarea.value.trim()); }
  catch { updateStatus('ペイロードが有効な JSON 形式ではありません。', 'error'); return; }

  try {
    const res = await fetch('/saved', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, tokens, payload }),
    });
    const result = await res.json();
    if (!res.ok) { updateStatus(`保存失敗: ${result.error}`, 'error'); return; }

    updateStatus(result.message, 'success');
    setActiveConfig(name);
    await loadSavedList();
  } catch (e) {
    updateStatus(`保存エラー: ${e.message}`, 'error');
  }
}

async function loadConfig(name) {
  try {
    const res = await fetch(`/saved/${encodeURIComponent(name)}`);
    const result = await res.json();
    if (!res.ok) { updateStatus(`読み込み失敗: ${result.error}`, 'error'); return; }

    tokensTextarea.value = result.tokens.join('\n');
    payloadTextarea.value = JSON.stringify(result.payload, null, 2);
    refreshTokenBadge(result.tokens.length);
    setActiveConfig(name);
    clearStatus();
  } catch (e) {
    updateStatus(`読み込みエラー: ${e.message}`, 'error');
  }
}

async function deleteConfig(name) {
  if (!confirm(`"${name}" を削除しますか？`)) return;
  try {
    const res = await fetch(`/saved/${encodeURIComponent(name)}`, { method: 'DELETE' });
    const result = await res.json();
    if (!res.ok) { updateStatus(`削除失敗: ${result.error}`, 'error'); return; }

    if (activeConfigName === name) setActiveConfig(null);
    updateStatus(result.message, 'success');
    await loadSavedList();
  } catch (e) {
    updateStatus(`削除エラー: ${e.message}`, 'error');
  }
}

async function loadSavedList() {
  try {
    const res = await fetch('/saved');
    const result = await res.json();

    if (!res.ok || !result.names) {
      savedListDiv.innerHTML = '<div class="saved-list-empty">読み込みに失敗しました</div>';
      return;
    }

    if (result.names.length === 0) {
      savedListDiv.innerHTML = '<div class="saved-list-empty">保存された設定はありません</div>';
      return;
    }

    savedListDiv.innerHTML = '';
    for (const name of result.names) {
      const item = document.createElement('div');
      item.className = 'saved-item' + (name === activeConfigName ? ' active' : '');
      item.dataset.name = name;

      const loadBtn = document.createElement('button');
      loadBtn.className = 'btn-load';
      loadBtn.textContent = name;
      loadBtn.title = name;
      loadBtn.onclick = () => loadConfig(name);

      const delBtn = document.createElement('button');
      delBtn.className = 'btn-delete';
      delBtn.textContent = '✕';
      delBtn.title = '削除';
      delBtn.onclick = (e) => { e.stopPropagation(); deleteConfig(name); };

      item.appendChild(loadBtn);
      item.appendChild(delBtn);
      savedListDiv.appendChild(item);
    }
  } catch {
    savedListDiv.innerHTML = '<div class="saved-list-empty">接続に失敗しました</div>';
  }
}
