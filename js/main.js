// Register Service Worker for PWA (offline cache)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .then((reg) => console.log('Service Worker registered successfully:', reg.scope))
      .catch((err) => console.error('Service Worker registration failed:', err));
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const video = document.getElementById('video');
  const videoaction = document.getElementById('videoaction');
  const startbutton = document.getElementById('startbutton');
  const fullscreenbutton = document.getElementById('fullscreenbutton');
  const canvas = document.getElementById('canvas');
  const viewmodebutton = document.getElementById('viewmodebuton');
  const reloadbutton = document.getElementById('reloadbutton');
  const reloadbutton2 = document.getElementById('reloadbutton2');
  const counterE = document.getElementById('counter');
  const isScreenShutter = document.getElementById('isScreenShutter');
  const photoList = document.getElementById('photoList');
  const emptyMessage = document.getElementById('emptyMessage');

  let counter = 0;

  const TESSERACT_CDN_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';

  // Shared Tesseract.js loader, worker, and sequential queue
  let tesseractLoadPromise = null;
  let ocrWorkerPromise = null;
  let activeLogger = null;
  let ocrQueue = Promise.resolve();

  const OCR_ICON_SVG = `
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M1.5 1a.5.5 0 0 0-.5.5v3a.5.5 0 0 1-1 0v-3A1.5 1.5 0 0 1 1.5 0h3a.5.5 0 0 1 0 1zM11 .5a.5.5 0 0 1 .5-.5h3A1.5 1.5 0 0 1 16 1.5v3a.5.5 0 0 1-1 0v-3a.5.5 0 0 0-.5-.5h-3a.5.5 0 0 1-.5-.5M.5 11a.5.5 0 0 1 .5.5v3a.5.5 0 0 0 .5.5h3a.5.5 0 0 1 0 1h-3A1.5 1.5 0 0 1 0 14.5v-3a.5.5 0 0 1 .5-.5m15 0a.5.5 0 0 1 .5.5v3a1.5 1.5 0 0 1-1.5 1.5h-3a.5.5 0 0 1 0-1h3a.5.5 0 0 0 .5-.5v-3a.5.5 0 0 1 .5-.5"/>
      <path d="M3 4.5a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5m0 3a.5.5 0 0 1 .5-.5h9a.5.5 0 0 1 0 1h-9a.5.5 0 0 1-.5-.5m0 3a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 0 1h-5a.5.5 0 0 1-.5-.5"/>
    </svg>`;

  const COPY_ICON_SVG = `
    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 1.5H3a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3.5a2 2 0 0 0-2-2h-1v1h1a1 1 0 0 1 1 1V14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1h1z"/>
      <path d="M9.5 1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5zm-3-1A1.5 1.5 0 0 0 5 1.5v1A1.5 1.5 0 0 0 6.5 4h3A1.5 1.5 0 0 0 11 2.5v-1A1.5 1.5 0 0 0 9.5 0z"/>
    </svg>`;

  const SHARE_ICON_SVG = `
    <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" fill="currentColor" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M13.5 1a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3M11 2.5a2.5 2.5 0 1 1 .603 1.628l-6.718 3.12a2.499 2.499 0 0 1 0 1.504l6.718 3.12a2.5 2.5 0 1 1-.488.876l-6.718-3.12a2.5 2.5 0 1 1 0-3.256l6.718-3.12A2.5 2.5 0 0 1 11 2.5m-8.5 4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3m11 5.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3"/>
    </svg>`;

  /**
   * Format OCR status messages into user-friendly Japanese text.
   */
  function formatOcrProgress(m) {
    const pct = typeof m.progress === 'number' ? Math.round(m.progress * 100) : null;
    switch (m.status) {
      case 'loading tesseract script':
        return '文字認識ライブラリを読み込み中...';
      case 'loading tesseract core':
        return '認識エンジンを読み込み中...';
      case 'initializing tesseract':
        return '認識エンジンを初期化中...';
      case 'loading language traineddata':
        return pct !== null
          ? `日本語・英語データを読み込み中... (${pct}%)`
          : '日本語・英語データを読み込み中...';
      case 'initializing api':
        return '文字認識の準備中...';
      case 'recognizing text':
        return pct !== null ? `文字を認識中... (${pct}%)` : '文字を認識中...';
      default:
        return '処理中...';
    }
  }

  /**
   * Clean up excessive horizontal spaces between non-ASCII (Japanese) characters
   * inserted by Tesseract while preserving newlines and spaces in English text.
   */
  function normalizeRecognizedText(rawText) {
    let text = (rawText || '').trim();
    let prev;
    do {
      prev = text;
      text = text.replace(/([^\x00-\x7F])[ \t]+([^\x00-\x7F])/g, '$1$2');
    } while (text !== prev);
    return text;
  }

  /**
   * Load Tesseract.js asynchronously on demand or in the background after initial render.
   */
  function loadTesseractScript() {
    if (typeof Tesseract !== 'undefined') {
      return Promise.resolve();
    }

    if (!tesseractLoadPromise) {
      tesseractLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = TESSERACT_CDN_URL;
        script.async = true;
        script.onload = () => {
          if (typeof Tesseract !== 'undefined') {
            resolve();
          } else {
            tesseractLoadPromise = null;
            reject(new Error('文字認識ライブラリの初期化に失敗しました。'));
          }
        };
        script.onerror = () => {
          tesseractLoadPromise = null;
          reject(new Error('文字認識ライブラリが読み込めませんでした。インターネット接続を確認してください。'));
        };
        document.head.appendChild(script);
      });
    }

    return tesseractLoadPromise;
  }

  /**
   * Get or initialize the shared Tesseract.js worker.
   */
  async function getOcrWorker() {
    await loadTesseractScript();

    if (!ocrWorkerPromise) {
      ocrWorkerPromise = Tesseract.createWorker(['jpn', 'eng'], 1, {
        logger: (m) => {
          if (activeLogger) {
            activeLogger(m);
          }
        }
      }).catch((err) => {
        ocrWorkerPromise = null;
        throw err;
      });
    }
    return ocrWorkerPromise;
  }

  /**
   * Queue an OCR job on the shared worker so requests execute safely in sequence.
   */
  function runOcrTask(imageSrc, onProgress) {
    const job = ocrQueue.then(async () => {
      activeLogger = onProgress;
      try {
        if (typeof Tesseract === 'undefined' && activeLogger) {
          activeLogger({ status: 'loading tesseract script' });
        }
        const worker = await getOcrWorker();
        const result = await worker.recognize(imageSrc);
        return normalizeRecognizedText(result?.data?.text);
      } finally {
        activeLogger = null;
      }
    });

    // Keep the queue alive even if one job fails
    ocrQueue = job.catch(() => {});
    return job;
  }

  /**
   * Copy text to clipboard with fallback for non-HTTPS or restricted contexts.
   */
  async function copyTextToClipboard(text, textareaEl) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }

    textareaEl.focus();
    textareaEl.select();
    textareaEl.setSelectionRange(0, textareaEl.value.length);
    const copied = document.execCommand('copy');
    if (!copied) {
      throw new Error('コピーに失敗しました');
    }
  }

  /**
   * Build a card element for a captured photo with per-image OCR controls
   * and a responsive editable/selectable result panel.
   */
  function createPhotoCard(imageSrc, photoIndex) {
    const card = document.createElement('div');
    card.className = 'card photo-card shadow-sm';

    // Header: Photo number + OCR trigger button + Share button
    const header = document.createElement('div');
    header.className = 'card-header bg-light d-flex justify-content-between align-items-center py-2';

    const title = document.createElement('span');
    title.className = 'fw-semibold text-secondary';
    title.textContent = `#${photoIndex}`;

    const headerButtons = document.createElement('div');
    headerButtons.className = 'd-flex gap-2';

    const shareButton = document.createElement('button');
    shareButton.type = 'button';
    shareButton.className = 'btn btn-outline-success btn-sm btn-icon';
    shareButton.innerHTML = `${SHARE_ICON_SVG}<span>共有</span>`;
    shareButton.setAttribute('aria-label', `写真${photoIndex}を共有`);

    const ocrButton = document.createElement('button');
    ocrButton.type = 'button';
    ocrButton.className = 'btn btn-outline-primary btn-sm btn-icon';
    ocrButton.innerHTML = `${OCR_ICON_SVG}<span>文字認識</span>`;
    ocrButton.setAttribute('aria-label', `写真${photoIndex}の文字を認識`);

    headerButtons.appendChild(shareButton);
    headerButtons.appendChild(ocrButton);

    header.appendChild(title);
    header.appendChild(headerButtons);

    // Body: Responsive flex container (mobile: OCR above image, md+: image left / OCR right)
    const body = document.createElement('div');
    body.className = 'card-body d-flex flex-column flex-md-row gap-3 align-items-stretch';

    // OCR panel (order-1 on mobile -> above image; order-md-2 on desktop -> right of image)
    const ocrPanel = document.createElement('div');
    ocrPanel.className = 'ocr-panel order-1 order-md-2 d-none flex-column gap-2';

    const ocrHeader = document.createElement('div');
    ocrHeader.className = 'd-flex justify-content-between align-items-center';

    const ocrLabel = document.createElement('span');
    ocrLabel.className = 'small fw-semibold text-secondary';
    ocrLabel.textContent = '認識した文字（選択・編集可）';

    const copyButton = document.createElement('button');
    copyButton.type = 'button';
    copyButton.className = 'btn btn-outline-secondary btn-sm btn-icon';
    copyButton.innerHTML = `${COPY_ICON_SVG}<span>コピー</span>`;
    copyButton.disabled = true;

    ocrHeader.appendChild(ocrLabel);
    ocrHeader.appendChild(copyButton);

    const statusBox = document.createElement('div');
    statusBox.className = 'd-none align-items-center gap-2 small text-primary bg-light rounded px-2 py-2 border';

    const spinner = document.createElement('div');
    spinner.className = 'spinner-border spinner-border-sm';
    spinner.setAttribute('role', 'status');

    const statusText = document.createElement('span');
    statusText.textContent = '待機中...';

    statusBox.appendChild(spinner);
    statusBox.appendChild(statusText);

    const textarea = document.createElement('textarea');
    textarea.className = 'form-control ocr-textarea flex-grow-1';
    textarea.placeholder = 'ここに認識された文字が表示されます。';

    const noticeText = document.createElement('div');
    noticeText.className = 'small text-muted d-none';

    ocrPanel.appendChild(ocrHeader);
    ocrPanel.appendChild(statusBox);
    ocrPanel.appendChild(textarea);
    ocrPanel.appendChild(noticeText);

    // Image wrapper (order-2 on mobile -> below OCR; order-md-1 on desktop -> left of OCR)
    const photoWrapper = document.createElement('div');
    photoWrapper.className = 'photo-wrapper order-2 order-md-1';

    const img = document.createElement('img');
    img.src = imageSrc;
    img.alt = `撮影した写真 #${photoIndex}`;
    img.className = 'photo-card-img img-fluid';

    photoWrapper.appendChild(img);

    body.appendChild(ocrPanel);
    body.appendChild(photoWrapper);

    card.appendChild(header);
    card.appendChild(body);

    // Share button handler
    shareButton.addEventListener('click', async () => {
      try {
        // Convert data URL to Blob
        const res = await fetch(imageSrc);
        const blob = await res.blob();
        const file = new File([blob], `photo-${photoIndex}.png`, { type: 'image/png' });

        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `写真 #${photoIndex}`,
          });
        } else {
          // Fallback: download the image
          const a = document.createElement('a');
          a.href = imageSrc;
          a.download = `photo-${photoIndex}.png`;
          a.click();
        }
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.error('Share failed:', err);
          alert('共有に失敗しました: ' + err.message);
        }
      }
    });

    // OCR execution handler
    ocrButton.addEventListener('click', async () => {
      ocrPanel.classList.remove('d-none');
      ocrPanel.classList.add('d-flex');
      noticeText.classList.add('d-none');
      noticeText.className = 'small text-muted d-none';

      ocrButton.disabled = true;
      copyButton.disabled = true;
      statusBox.classList.remove('d-none');
      statusBox.classList.add('d-flex');
      statusText.textContent = '順番待ち中...';

      try {
        const text = await runOcrTask(imageSrc, (progressInfo) => {
          statusText.textContent = formatOcrProgress(progressInfo);
        });

        textarea.value = text;
        copyButton.disabled = text.length === 0;

        if (text.length === 0) {
          noticeText.textContent = '文字を検出できませんでした。明るい場所で正面から撮影すると認識しやすくなります。';
          noticeText.className = 'small text-muted d-block';
        }

        ocrButton.innerHTML = `${OCR_ICON_SVG}<span>再認識</span>`;
      } catch (err) {
        console.error('OCR failed:', err);
        noticeText.textContent = err?.message || '文字認識中にエラーが発生しました。';
        noticeText.className = 'small text-danger d-block';
      } finally {
        statusBox.classList.add('d-none');
        statusBox.classList.remove('d-flex');
        ocrButton.disabled = false;
      }
    });

    // Enable copy button if user manually edits text
    textarea.addEventListener('input', () => {
      copyButton.disabled = textarea.value.length === 0;
    });

    // Copy button handler
    let copyResetTimer = null;
    copyButton.addEventListener('click', async () => {
      if (!textarea.value) return;

      try {
        await copyTextToClipboard(textarea.value, textarea);
        copyButton.innerHTML = `${COPY_ICON_SVG}<span>コピー完了</span>`;
        copyButton.classList.remove('btn-outline-secondary');
        copyButton.classList.add('btn-success');

        if (copyResetTimer) clearTimeout(copyResetTimer);
        copyResetTimer = setTimeout(() => {
          copyButton.innerHTML = `${COPY_ICON_SVG}<span>コピー</span>`;
          copyButton.classList.remove('btn-success');
          copyButton.classList.add('btn-outline-secondary');
        }, 1800);
      } catch (err) {
        console.error('Copy failed:', err);
        noticeText.textContent = 'クリップボードへのコピーに失敗しました。テキストを直接選択してコピーしてください。';
        noticeText.className = 'small text-danger d-block';
      }
    });

    return card;
  }

  // Keep video element sized to the full frame with the stream's actual aspect ratio (iPad Safari workaround)
  function syncVideoAspectRatio() {
    if (video.videoWidth > 0 && video.videoHeight > 0) {
      video.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
    }
  }

  video.addEventListener('loadedmetadata', syncVideoAspectRatio);
  video.addEventListener('resize', syncVideoAspectRatio);
  video.addEventListener('playing', syncVideoAspectRatio);

  // Initialize camera with optimal constraints for autofocus
  async function initCamera() {
    // We request standard aspect ratios (4:3 or 16:9) to allow mobile browsers to auto-focus optimally
    const constraints = {
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        // Try autofocus hints where supported
        focusMode: 'continuous'
      },
      audio: false
    };

    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = stream;
      // Ensure video plays and size updates even if metadata fires early
      const startPlayback = () => {
        syncVideoAspectRatio();
        video.play().catch(e => console.error('Video play failed:', e));
      };
      video.onloadedmetadata = startPlayback;
      if (video.readyState >= 1) {
        startPlayback();
      }
    } catch (err) {
      console.error('Camera initialization failed:', err);
      // Fallback constraints if high resolution fails
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        video.srcObject = fallbackStream;
        syncVideoAspectRatio();
        video.play().catch(e => console.error('Fallback video play failed:', e));
      } catch (fallbackErr) {
        alert('カメラの起動に失敗しました: ' + fallbackErr.message);
      }
    }
  }

  // Take photo function
  function takePhoto() {
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    context.drawImage(video, 0, 0, width, height);

    const data = canvas.toDataURL('image/png');

    // Increment and update counter
    counter++;
    counterE.textContent = counter;

    // Hide empty message and add photo card to View tab
    if (emptyMessage) {
      emptyMessage.classList.add('d-none');
    }
    const card = createPhotoCard(data, counter);
    photoList.appendChild(card);
  }

  // Clear function
  function clearApp() {
    counter = 0;
    counterE.textContent = '0';

    if (photoList) {
      photoList.innerHTML = '';
    }
    if (emptyMessage) {
      emptyMessage.classList.remove('d-none');
    }
  }

  // Toggle video display (ViewMode)
  viewmodebutton.addEventListener('click', (e) => {
    e.preventDefault();
    if (video.style.display === 'none') {
      video.style.display = 'block';
    } else {
      video.style.display = 'none';
    }
  });

  // Take photo on shutter button click
  startbutton.addEventListener('click', (e) => {
    e.preventDefault();
    takePhoto();
  });

  // Take photo on video touch (if TapShutter is enabled)
  videoaction.addEventListener('touchend', (e) => {
    if (isScreenShutter && isScreenShutter.checked) {
      takePhoto();
      e.preventDefault();
    }
  }, { passive: false });

  // Full Screen toggle
  function toggleFullScreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.warn('Error enabling full-screen:', err);
      });
    } else {
      document.exitFullscreen().catch(err => {
        console.warn('Error exiting full-screen:', err);
      });
    }
  }

  fullscreenbutton.addEventListener('click', (e) => {
    e.preventDefault();
    toggleFullScreen();
  });

  // Switch to Shot tab helper
  function switchToShotTab() {
    const tabaa = document.getElementById('tabaa');
    if (tabaa) {
      bootstrap.Tab.getOrCreateInstance(tabaa).show();
    }
  }

  // Clear buttons
  reloadbutton.addEventListener('click', (e) => {
    e.preventDefault();
    clearApp();
    switchToShotTab();
    // Re-trigger fullscreen as requested by original app behavior if desired
    if (!document.fullscreenElement) {
      toggleFullScreen();
    }
  });

  if (reloadbutton2) {
    reloadbutton2.addEventListener('click', (e) => {
      e.preventDefault();
      clearApp();
      switchToShotTab();
    });
  }

  // Initialize camera on load
  initCamera();

  // Preload Tesseract.js asynchronously after the initial screen finishes loading
  function scheduleBackgroundTesseractLoad() {
    const startLoad = () => {
      loadTesseractScript().catch((err) => {
        console.warn('Background Tesseract.js preload skipped:', err);
      });
    };

    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(startLoad, { timeout: 3000 });
    } else {
      setTimeout(startLoad, 500);
    }
  }

  if (document.readyState === 'complete') {
    scheduleBackgroundTesseractLoad();
  } else {
    window.addEventListener('load', scheduleBackgroundTesseractLoad, { once: true });
  }
});
