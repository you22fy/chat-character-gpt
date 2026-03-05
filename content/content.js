'use strict';

const ICON_MARKER_CLASS = 'cgpt-custom-icon';
const BUBBLE_WRAPPER_CLASS = 'cgpt-bubble-wrapper';
const BUBBLE_CLASS = 'cgpt-bubble';
const BG_ACTIVE_CLASS = 'cgpt-has-bg';

let currentIconDataUrl = null;
let currentBgDataUrl = null;
let currentBubbleBg = null;
let currentBubbleColor = null;
let observer = null;

// --- Bubble color ---

function applyBubbleColors(bg, color) {
  const root = document.documentElement;
  root.style.setProperty('--cgpt-bubble-bg', bg || '#f0f0f0');
  root.style.setProperty('--cgpt-bubble-color', color || '#1a1a1a');
}

// --- Bubble + Icon injection ---

function injectBubbleToMessage(messageEl, iconDataUrl) {
  if (!iconDataUrl) return;
  if (messageEl.querySelector('.' + BUBBLE_WRAPPER_CLASS)) return;

  // Create the bubble wrapper (icon + bubble side by side)
  const wrapper = document.createElement('div');
  wrapper.className = BUBBLE_WRAPPER_CLASS;

  // Create icon
  const img = document.createElement('img');
  img.className = ICON_MARKER_CLASS;
  img.src = iconDataUrl;
  img.alt = '';

  // Create bubble container
  const bubble = document.createElement('div');
  bubble.className = BUBBLE_CLASS;

  // Move all existing children of the message element into the bubble
  // We need to find the actual content container inside the message.
  // ChatGPT structure: [data-message-author-role] contains child divs
  // with the message content.
  const contentContainer = findContentContainer(messageEl);

  if (contentContainer) {
    // Move all children from the content container into the bubble
    while (contentContainer.firstChild) {
      bubble.appendChild(contentContainer.firstChild);
    }
    // Place wrapper inside the content container
    contentContainer.appendChild(wrapper);
  } else {
    // Fallback: wrap all children of messageEl
    while (messageEl.firstChild) {
      bubble.appendChild(messageEl.firstChild);
    }
    messageEl.appendChild(wrapper);
  }

  wrapper.appendChild(img);
  wrapper.appendChild(bubble);
}

function findContentContainer(messageEl) {
  // ChatGPT's message structure has the text content nested inside divs.
  // We look for the innermost container that holds the markdown content.
  // Typically: [data-message-author-role] > div > div (contains the text)
  // We target the first direct child div as the content container.
  const directDiv = messageEl.querySelector(':scope > div');
  return directDiv || messageEl;
}

function removeAllBubbles() {
  document.querySelectorAll('.' + BUBBLE_WRAPPER_CLASS).forEach((wrapper) => {
    const parent = wrapper.parentElement;
    if (!parent) return;

    // Find the bubble and move its children back
    const bubble = wrapper.querySelector('.' + BUBBLE_CLASS);
    if (bubble) {
      while (bubble.firstChild) {
        parent.insertBefore(bubble.firstChild, wrapper);
      }
    }
    wrapper.remove();
  });
}

function injectBubbleToAllMessages(iconDataUrl) {
  if (!iconDataUrl) return;
  document.querySelectorAll('[data-message-author-role="assistant"]').forEach((el) => {
    injectBubbleToMessage(el, iconDataUrl);
  });
}

// --- Background image ---

function applyBackground(dataUrl) {
  const main = document.querySelector('main');
  if (!main) return;
  if (dataUrl) {
    main.style.backgroundImage = `url("${dataUrl}")`;
    main.classList.add(BG_ACTIVE_CLASS);
  } else {
    main.style.backgroundImage = '';
    main.classList.remove(BG_ACTIVE_CLASS);
  }
}

// --- MutationObserver ---

function setupObserver() {
  if (observer) observer.disconnect();

  observer = new MutationObserver((mutations) => {
    let mainChanged = false;

    for (const mutation of mutations) {
      for (const node of mutation.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;

        // Check for new assistant messages
        const assistantEls = [];
        if (node.matches && node.matches('[data-message-author-role="assistant"]')) {
          assistantEls.push(node);
        }
        if (node.querySelectorAll) {
          assistantEls.push(
            ...node.querySelectorAll('[data-message-author-role="assistant"]')
          );
        }
        for (const el of assistantEls) {
          injectBubbleToMessage(el, currentIconDataUrl);
        }

        // Check if <main> was replaced (SPA navigation)
        if (
          (node.matches && node.matches('main')) ||
          (node.querySelector && node.querySelector('main'))
        ) {
          mainChanged = true;
        }
      }
    }

    if (mainChanged) {
      applyBackground(currentBgDataUrl);
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });
}

// --- Initialization ---

async function init() {
  const data = await chrome.storage.local.get([
    'characterIcon', 'backgroundImage', 'bubbleBg', 'bubbleColor',
  ]);
  currentIconDataUrl = data.characterIcon || null;
  currentBgDataUrl = data.backgroundImage || null;
  currentBubbleBg = data.bubbleBg || null;
  currentBubbleColor = data.bubbleColor || null;

  applyBubbleColors(currentBubbleBg, currentBubbleColor);
  applyBackground(currentBgDataUrl);
  injectBubbleToAllMessages(currentIconDataUrl);
  setupObserver();
}

// React to settings changes in real-time
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;

  if (changes.characterIcon !== undefined) {
    currentIconDataUrl = changes.characterIcon.newValue || null;
    removeAllBubbles();
    injectBubbleToAllMessages(currentIconDataUrl);
  }

  if (changes.backgroundImage !== undefined) {
    currentBgDataUrl = changes.backgroundImage.newValue || null;
    applyBackground(currentBgDataUrl);
  }

  if (changes.bubbleBg !== undefined || changes.bubbleColor !== undefined) {
    if (changes.bubbleBg) currentBubbleBg = changes.bubbleBg.newValue || null;
    if (changes.bubbleColor) currentBubbleColor = changes.bubbleColor.newValue || null;
    applyBubbleColors(currentBubbleBg, currentBubbleColor);
  }
});

init();
