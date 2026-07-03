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
  const photo = document.getElementById('photo');
  const viewmodebutton = document.getElementById('viewmodebuton');
  const reloadbutton = document.getElementById('reloadbutton');
  const reloadbutton2 = document.getElementById('reloadbutton2');
  const counterE = document.getElementById('counter');
  const isScreenShutter = document.getElementById('isScreenShutter');
  const outputContainer = document.querySelector('.output');

  let counter = 0;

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
      // Ensure video plays
      video.onloadedmetadata = () => {
        video.play().catch(e => console.error('Video play failed:', e));
      };
    } catch (err) {
      console.error('Camera initialization failed:', err);
      // Fallback constraints if high resolution fails
      try {
        const fallbackStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        video.srcObject = fallbackStream;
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
    photo.src = data;
    photo.style.display = 'block';

    // Create a new image element and add it to the View tab
    const newImg = document.createElement('img');
    newImg.src = data;
    newImg.className = 'addimgtag img-fluid d-block';
    newImg.style.maxWidth = '100%';
    newImg.style.marginBottom = '10px';

    // Insert new photo before Clear2 button or at the bottom
    if (reloadbutton2) {
      outputContainer.insertBefore(newImg, reloadbutton2);
    } else {
      outputContainer.appendChild(newImg);
    }

    // Increment and update counter
    counter++;
    counterE.textContent = counter;
  }

  // Clear function
  function clearApp() {
    counter = 0;
    counterE.textContent = '0';
    photo.src = '';
    photo.style.display = 'none';

    // Remove all dynamically added images
    const dynamicImages = document.querySelectorAll('.addimgtag');
    dynamicImages.forEach(img => img.remove());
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

  // Clear buttons
  reloadbutton.addEventListener('click', (e) => {
    e.preventDefault();
    clearApp();
// Shotタブをアクティブにする処理を追加
    const tabaa = document.getElementById('tabaa');
    if (tabaa) {
      const shotTab = new bootstrap.Tab(tabaa);
      shotTab.show();
    }    
    // Re-trigger fullscreen as requested by original app behavior if desired
    if (!document.fullscreenElement) {
      toggleFullScreen();
    }
  });

  if (reloadbutton2) {
    reloadbutton2.addEventListener('click', (e) => {
      e.preventDefault();
      clearApp();
      
// Shotタブをアクティブにする処理を追加
      const tabaa = document.getElementById('tabaa');
      if (tabaa) {
        const shotTab = new bootstrap.Tab(tabaa);
        shotTab.show();
      }      
    });
  }

  // Initialize camera on load
  initCamera();
});
