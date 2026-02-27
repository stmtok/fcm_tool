const statusEl = document.getElementById('status');
const tokensTextarea = document.getElementById('deviceTokens');
const payloadTextarea = document.getElementById('payload');
const saveNameInput = document.getElementById('saveName');
const savedListDiv = document.getElementById('savedList');
const sendBtn = document.getElementById('sendBtn');
const tokenCountEl = document.getElementById('tokenCount');
const failedTokensArea = document.getElementById('failedTokensArea');
const failedTokensTextarea = document.getElementById('failedTokens');
const failedSummary = document.getElementById('failedSummary');

// トークン件数をリアルタイム更新
function updateTokenCount() {
  const count = tokensTextarea.value
    .split('\n')
    .map((t) => t.trim())
    .filter((t) => t.length > 0).length;
  tokenCountEl.textContent = `${count} 件`;
}

function updateStatus(message, isError = false) {
  statusEl.className = isError ? 'status-error' : 'status-success';
  statusEl.textContent = message;
}

function clearStatus() {
  statusEl.className = '';
  statusEl.textContent = '';
}

// JSON 整形（末尾カンマ自動除去）
function formatJson() {
  clearStatus();
  let json = payloadTextarea.value.trim();
  json = json.replace(/,\s*([}\]])/g, '$1');

  try {
    payloadTextarea.value = JSON.stringify(JSON.parse(json), null, 2);
    updateStatus('JSON を整形しました。');
  } catch {
    updateStatus('無効な JSON 形式です。', true);
  }
}

// FCM 送信
async function sendMessage() {
  clearStatus();
  failedTokensArea.style.display = 'none';

  const tokens = tokensTextarea.value
    .split('\n')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);

  const payloadText = payloadTextarea.value.trim();

  if (tokens.length === 0) {
    updateStatus('トークンを入力してください。', true);
    return;
  }
  if (!payloadText) {
    updateStatus('ペイロードを入力してください。', true);
    return;
  }

  let payload;
  try {
    payload = JSON.parse(payloadText);
  } catch {
    updateStatus('ペイロードの JSON 形式が不正です。', true);
    return;
  }

  sendBtn.disabled = true;
  updateStatus(`送信中... (${tokens.length} 件)`);

  try {
    const res = await fetch('/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tokens, payload }),
    });

    const result = await res.json();

    if (!res.ok) {
      updateStatus(`送信失敗: ${result.error}`, true);
      return;
    }

    const msg =
      `送信完了: 成功 ${result.successCount} 件 / 失敗 ${result.failureCount} 件` +
      ` (計 ${result.totalTokens} 件)`;
    updateStatus(msg, result.failureCount > 0);

    if (result.failureCount > 0 && result.failedTokens && result.failedTokens.length > 0) {
      const lines = result.failedTokens.map((t) => `${t.token}  [${t.errorCode || 'unknown'}]`);
      failedTokensTextarea.value = lines.join('\n');
      failedSummary.textContent = `失敗したトークン一覧 (${result.failureCount} 件)`;
      failedTokensArea.style.display = '';
      failedTokensArea.open = true;
    }
  } catch (e) {
    updateStatus(`エラーが発生しました: ${e.message}`, true);
  } finally {
    sendBtn.disabled = false;
  }
}

function copyFailedTokens() {
  const tokens = failedTokensTextarea.value
    .split('\n')
    .map((line) => line.split('  [')[0].trim())
    .filter((t) => t.length > 0)
    .join('\n');

  navigator.clipboard.writeText(tokens).then(() => {
    updateStatus('失敗トークンをクリップボードにコピーしました。');
  });
}

// 保存
async function saveConfig() {
  const name = saveNameInput.value.trim();
  const tokens = tokensTextarea.value
    .split('\n')
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  const payloadText = payloadTextarea.value.trim();

  if (!name) { alert('保存名を入力してください。'); return; }
  if (tokens.length === 0) { alert('トークンを入力してください。'); return; }

  let payload;
  try {
    payload = JSON.parse(payloadText);
  } catch {
    alert('ペイロードが有効な JSON 形式ではありません。');
    return;
  }

  updateStatus(`"${name}" を保存中...`);

  try {
    const res = await fetch('/saved', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, tokens, payload }),
    });

    const result = await res.json();

    if (!res.ok) {
      updateStatus(`保存失敗: ${result.error}`, true);
      return;
    }

    updateStatus(result.message);
    saveNameInput.value = '';
    await loadSavedList();
  } catch (e) {
    updateStatus(`保存中にエラーが発生しました: ${e.message}`, true);
  }
}

// 読み込み
async function loadConfig(name) {
  updateStatus(`"${name}" を読み込み中...`);

  try {
    const res = await fetch(`/saved/${encodeURIComponent(name)}`);
    const result = await res.json();

    if (!res.ok) {
      updateStatus(`読み込み失敗: ${result.error}`, true);
      return;
    }

    tokensTextarea.value = result.tokens.join('\n');
    payloadTextarea.value = JSON.stringify(result.payload, null, 2);
    updateTokenCount();
    updateStatus(`"${name}" を読み込みました。`);
  } catch (e) {
    updateStatus(`読み込み中にエラーが発生しました: ${e.message}`, true);
  }
}

// 削除
async function deleteConfig(name) {
  if (!confirm(`"${name}" を削除しますか？`)) return;

  try {
    const res = await fetch(`/saved/${encodeURIComponent(name)}`, { method: 'DELETE' });
    const result = await res.json();

    if (!res.ok) {
      updateStatus(`削除失敗: ${result.error}`, true);
      return;
    }

    updateStatus(result.message);
    await loadSavedList();
  } catch (e) {
    updateStatus(`削除中にエラーが発生しました: ${e.message}`, true);
  }
}

// 保存済みリストを取得して表示
async function loadSavedList() {
  savedListDiv.textContent = '読み込み中...';

  try {
    const res = await fetch('/saved');
    const result = await res.json();

    if (!res.ok) {
      savedListDiv.textContent = 'リストの読み込みに失敗しました。';
      return;
    }

    if (result.names.length === 0) {
      savedListDiv.textContent = '保存された設定はありません。';
      return;
    }

    savedListDiv.innerHTML = '';
    for (const name of result.names) {
      const item = document.createElement('div');
      item.className = 'saved-item';

      const loadBtn = document.createElement('button');
      loadBtn.className = 'btn-load';
      loadBtn.textContent = name;
      loadBtn.onclick = () => loadConfig(name);

      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'btn-danger';
      deleteBtn.title = '削除';
      deleteBtn.textContent = '✕';
      deleteBtn.onclick = () => deleteConfig(name);

      item.appendChild(loadBtn);
      item.appendChild(deleteBtn);
      savedListDiv.appendChild(item);
    }
  } catch {
    savedListDiv.textContent = 'リスト取得 API への接続に失敗しました。';
  }
}
