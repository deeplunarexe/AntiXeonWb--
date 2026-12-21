document.addEventListener('DOMContentLoaded', () => {
  const apiKeyInput = document.getElementById('apiKey');
  const saveBtn = document.getElementById('saveBtn');
  const testBtn = document.getElementById('testBtn');
  const toggleVisibility = document.getElementById('toggleVisibility');
  const statusDiv = document.getElementById('status');

  const enableTransformerCb = document.getElementById('enableTransformer');
  const enableOnnxOcrCb = document.getElementById('enableOnnxOcr');
  const localOnlyModeCb = document.getElementById('localOnlyMode');
  const enableHeavyArtilleryCb = document.getElementById('enableHeavyArtillery');
  const warmupOcrBtn = document.getElementById('warmupOcrBtn');
  const refreshRatesBtn = document.getElementById('refreshRatesBtn');
  const infoBtn = document.getElementById('infoBtn');
  const infoSection = document.getElementById('infoSection');

  chrome.storage.local.get(
    ['openrouterApiKey', 'enableTransformer', 'enableOnnxOcr', 'localOnlyMode', 'enableHeavyArtillery'],
    (result) => {
      if (result.openrouterApiKey) apiKeyInput.value = result.openrouterApiKey;
      if (enableTransformerCb) {
        enableTransformerCb.checked = result.enableTransformer !== undefined ? Boolean(result.enableTransformer) : true;
      }
      if (enableOnnxOcrCb) {
        enableOnnxOcrCb.checked = result.enableOnnxOcr !== undefined ? Boolean(result.enableOnnxOcr) : true;
      }
      if (localOnlyModeCb) {
        localOnlyModeCb.checked = Boolean(result.localOnlyMode);
      }
      if (enableHeavyArtilleryCb) {
        enableHeavyArtilleryCb.checked = Boolean(result.enableHeavyArtillery);
      }
    }
  );

  enableTransformerCb?.addEventListener('change', () => {
    chrome.storage.local.set({ enableTransformer: enableTransformerCb.checked }, () => {
      showStatus(
        enableTransformerCb.checked ? 'MicroCrossTransformer (20K ONNX) включён ⚡' : 'Трансформер отключён (только правила)',
        'info'
      );
    });
  });

  enableOnnxOcrCb?.addEventListener('change', () => {
    chrome.storage.local.set({ enableOnnxOcr: enableOnnxOcrCb.checked }, () => {
      showStatus(
        enableOnnxOcrCb.checked ? 'ONNX OCR оригиналов обложек включён 🧠' : 'ONNX OCR отключён (только текст/ТТХ)',
        'info'
      );
    });
  });

  localOnlyModeCb?.addEventListener('change', () => {
    chrome.storage.local.set({ localOnlyMode: localOnlyModeCb.checked }, () => {
      showStatus(
        localOnlyModeCb.checked ? 'Включён полностью локальный режим 🔒' : 'Включён гибридный режим (Локально + OpenRouter)',
        'info'
      );
    });
  });

  enableHeavyArtilleryCb?.addEventListener('change', () => {
    chrome.storage.local.set({ enableHeavyArtillery: enableHeavyArtilleryCb.checked }, () => {
      showStatus(
        enableHeavyArtilleryCb.checked
          ? 'Тяжёлая артиллерия включена 💥 (DuckDuckGo + Qwen3.8-27B Vision)'
          : 'Тяжёлая артиллерия отключена',
        'info'
      );
    });
  });

  warmupOcrBtn?.addEventListener('click', async () => {
    warmupOcrBtn.disabled = true;
    showStatus('Загрузка и кэширование ONNX OCR моделей (~14 МБ)...', 'info');
    try {
      const res = await chrome.runtime.sendMessage({ type: 'OCR_WARMUP' });
      if (res && res.ok) {
        showStatus('ONNX OCR модели загружены и закэшированы! ✅', 'success');
      } else {
        showStatus(`Ошибка ONNX OCR: ${res?.error || 'не удалось загрузить модели'}`, 'error');
      }
    } catch (err) {
      showStatus(`Ошибка ONNX OCR: ${err?.message || 'нет связи с фоновым процессом'}`, 'error');
    } finally {
      warmupOcrBtn.disabled = false;
    }
  });

  toggleVisibility?.addEventListener('click', () => {
    if (apiKeyInput.type === 'password') {
      apiKeyInput.type = 'text';
      toggleVisibility.textContent = '🔒';
    } else {
      apiKeyInput.type = 'password';
      toggleVisibility.textContent = '👁️';
    }
  });

  infoBtn?.addEventListener('click', () => {
    infoSection.classList.toggle('hidden');
    infoBtn.textContent = infoSection.classList.contains('hidden') ? 'ℹ️ Справка' : '✖️ Скрыть';
  });

  refreshRatesBtn?.addEventListener('click', async () => {
    showStatus('Обновление живых курсов валют...', 'info');
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/RUB');
      if (res.ok) {
        const data = await res.json();
        if (data && data.rates) {
          chrome.storage.local.set({
            fxRatesPerRub: {
              RUB: 1,
              KZT: data.rates.KZT || 5.4,
              BYN: data.rates.BYN || 0.035,
              UZS: data.rates.UZS || 145,
              AMD: data.rates.AMD || 4.3,
              KGS: data.rates.KGS || 0.98,
              USD: data.rates.USD || 0.011,
              EUR: data.rates.EUR || 0.010
            },
            fxRatesTs: Date.now()
          });
        }
        showStatus('Живые курсы валют (RUB/KZT/BYN/UZS/USD) обновлены! 🚀', 'success');
      } else {
        showStatus('Ошибка обновления курсов.', 'error');
      }
    } catch (e) {
      showStatus('Ошибка сети.', 'error');
    }
  });

  saveBtn?.addEventListener('click', () => {
    const key = apiKeyInput.value.trim();
    if (!key) {
      chrome.storage.local.remove(['openrouterApiKey'], () => {
        showStatus('Ключ очищен — работает локальный режим.', 'info');
      });
      return;
    }
    chrome.storage.local.set({ openrouterApiKey: key }, () => {
      showStatus('Ключ OpenRouter успешно сохранён! 🚀', 'success');
    });
  });

  testBtn?.addEventListener('click', async () => {
    const key = apiKeyInput.value.trim();
    if (!key) {
      showStatus('Сначала введите API ключ OpenRouter!', 'error');
      return;
    }

    showStatus('Поиск актуальной бесплатной VL-модели OpenRouter...', 'info');
    let models = ['openrouter/free'];
    try {
      const mRes = await fetch('https://openrouter.ai/api/v1/models');
      if (mRes.ok) {
        const mJson = await mRes.json();
        const liveVl = (mJson?.data || [])
          .filter(
            (m) =>
              String(m.id || '').endsWith(':free') &&
              (m.architecture?.input_modalities || []).includes('image') &&
              (m.architecture?.output_modalities || ['text']).includes('text')
          )
          .map((m) => m.id)
          .slice(0, 5);
        if (liveVl.length) models = [...liveVl, 'openrouter/free'];
      }
    } catch (_) {}

    let ok = false;
    let lastErr = '';

    for (const model of models) {
      try {
        const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${key}`,
            'HTTP-Referer': 'https://github.com/AntiXeonWb',
            'X-Title': 'AntiXeonWb RU'
          },
          body: JSON.stringify({
            model,
            max_tokens: 16,
            messages: [{ role: 'user', content: 'Ответь одним словом: ОК' }]
          })
        });
        const data = await res.json();
        if (res.ok && data?.choices?.[0]?.message?.content) {
          showStatus(`OpenRouter работает без VPN! ✅ (${model})`, 'success');
          ok = true;
          break;
        }
        lastErr = data?.error?.message || `HTTP ${res.status}`;
      } catch (_) {
        lastErr = 'Ошибка сети';
      }
    }
    if (!ok) showStatus(`Ошибка OpenRouter: ${lastErr}`, 'error');
  });

  function showStatus(message, type) {
    statusDiv.textContent = message;
    statusDiv.className = `status-msg ${type}`;
    statusDiv.classList.remove('hidden');
  }
});
