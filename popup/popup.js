'use strict';

// === Color presets ===
const BUBBLE_PRESETS = [
  { id: 'default',  label: 'デフォルト',   bg: '#f0f0f0',  color: '#1a1a1a' },
  { id: 'green',    label: 'グリーン',     bg: '#d6f5e0',  color: '#1a3a2a' },
  { id: 'blue',     label: 'ブルー',       bg: '#dbeafe',  color: '#1e3a5f' },
  { id: 'purple',   label: 'パープル',     bg: '#ede9fe',  color: '#3b1f6e' },
  { id: 'pink',     label: 'ピンク',       bg: '#fce7f3',  color: '#6b1d4a' },
  { id: 'orange',   label: 'オレンジ',     bg: '#ffedd5',  color: '#6b3410' },
  { id: 'dark',     label: 'ダーク',       bg: '#2f2f2f',  color: '#e5e5e5' },
  { id: 'midnight', label: 'ミッドナイト', bg: '#1e293b',  color: '#cbd5e1' },
];

const presetList = document.getElementById('preset-list');

function renderPresets(activeId) {
  presetList.innerHTML = '';
  for (const preset of BUBBLE_PRESETS) {
    const item = document.createElement('div');
    item.className = 'preset-item' + (preset.id === activeId ? ' active' : '');

    const swatch = document.createElement('div');
    swatch.className = 'preset-swatch';
    swatch.style.background = preset.bg;
    swatch.style.color = preset.color;
    swatch.textContent = 'Aa';

    const label = document.createElement('span');
    label.className = 'preset-label';
    label.textContent = preset.label;

    item.appendChild(swatch);
    item.appendChild(label);

    item.addEventListener('click', () => {
      chrome.storage.local.set({
        bubblePreset: preset.id,
        bubbleBg: preset.bg,
        bubbleColor: preset.color,
      });
      renderPresets(preset.id);
    });

    presetList.appendChild(item);
  }
}

const iconInput = document.getElementById('icon-input');
const iconPreview = document.getElementById('icon-preview');
const iconPlaceholder = document.getElementById('icon-placeholder');
const iconClear = document.getElementById('icon-clear');

const bgInput = document.getElementById('bg-input');
const bgPreview = document.getElementById('bg-preview');
const bgPlaceholder = document.getElementById('bg-placeholder');
const bgClear = document.getElementById('bg-clear');

function showPreview(previewEl, placeholderEl, dataUrl) {
  previewEl.src = dataUrl;
  previewEl.style.display = 'block';
  placeholderEl.style.display = 'none';
}

function hidePreview(previewEl, placeholderEl) {
  previewEl.src = '';
  previewEl.style.display = 'none';
  placeholderEl.style.display = '';
}

function resizeImage(file, maxSize) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxSize || height > maxSize) {
        const ratio = Math.min(maxSize / width, maxSize / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.src = URL.createObjectURL(file);
  });
}

function handleFileSelect(inputEl, storageKey, previewEl, placeholderEl, clearBtn, maxSize) {
  inputEl.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const dataUrl = await resizeImage(file, maxSize);
    chrome.storage.local.set({ [storageKey]: dataUrl });
    showPreview(previewEl, placeholderEl, dataUrl);
    clearBtn.disabled = false;
  });
}

function handleClear(clearBtn, storageKey, previewEl, placeholderEl, inputEl) {
  clearBtn.addEventListener('click', () => {
    chrome.storage.local.remove(storageKey);
    hidePreview(previewEl, placeholderEl);
    clearBtn.disabled = true;
    inputEl.value = '';
  });
}

// Load existing settings
chrome.storage.local.get(['characterIcon', 'backgroundImage', 'bubblePreset'], (data) => {
  renderPresets(data.bubblePreset || 'default');
  if (data.characterIcon) {
    showPreview(iconPreview, iconPlaceholder, data.characterIcon);
    iconClear.disabled = false;
  }
  if (data.backgroundImage) {
    showPreview(bgPreview, bgPlaceholder, data.backgroundImage);
    bgClear.disabled = false;
  }
});

// Icon handlers
handleFileSelect(iconInput, 'characterIcon', iconPreview, iconPlaceholder, iconClear, 128);
handleClear(iconClear, 'characterIcon', iconPreview, iconPlaceholder, iconInput);

// Background handlers
handleFileSelect(bgInput, 'backgroundImage', bgPreview, bgPlaceholder, bgClear, 1920);
handleClear(bgClear, 'backgroundImage', bgPreview, bgPlaceholder, bgInput);
