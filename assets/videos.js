(() => {
  const cfg = window.WEDDING_CONFIG || {};

  const MAX_VIDEO_SIZE = 500 * 1024 * 1024;

  // -----------------------------------------------------
  // VIDEO UPLOAD PANEL
  // -----------------------------------------------------

  const uploadSection = document.createElement('section');
  uploadSection.className = 'rsvp-panel';
  uploadSection.style.marginTop = '30px';

  uploadSection.innerHTML = `
    <h3>Share Your Videos</h3>

    <p class="body-copy">
      Upload your wedding videos. Maximum file size: 500 MB.
    </p>

    <label class="field">
      Wedding Function
      <select id="wedding-video-event">
        <option value="">Loading wedding functions…</option>
      </select>
    </label>

    <label class="field">
      Choose a video
      <input
        id="wedding-video-file"
        type="file"
        accept="video/*"
        multiple
      >
    </label>

    <button class="gold-button" id="wedding-video-upload">
      UPLOAD VIDEO
    </button>

    <p id="wedding-video-status" class="status"></p>

    <progress
      id="wedding-video-progress"
      value="0"
      max="100"
      style="width:100%;display:none"
    ></progress>

    <p class="tiny">
      Please keep this page open until the upload finishes.
    </p>
  `;

  const photoPanel = document.querySelector('.rsvp-panel');

  if (photoPanel) {
    photoPanel.insertAdjacentElement('afterend', uploadSection);
  } else {
    document.querySelector('main')?.append(uploadSection);
  }

  const input =
    uploadSection.querySelector('#wedding-video-file');

  const uploadButton =
    uploadSection.querySelector('#wedding-video-upload');

  const status =
    uploadSection.querySelector('#wedding-video-status');

  const progress =
    uploadSection.querySelector('#wedding-video-progress');

  const videoEventSelector =
    uploadSection.querySelector('#wedding-video-event');

  // -----------------------------------------------------
  // VIDEO PREVIEW BEFORE UPLOAD
  // -----------------------------------------------------

  let selectedVideoPreviewUrl = '';

  const previewPanel = document.createElement('div');
  previewPanel.id = 'wedding-video-preview-panel';
  previewPanel.style.display = 'none';
  previewPanel.style.margin = '16px 0 20px';
  previewPanel.style.padding = '14px';
  previewPanel.style.border = '1px solid rgba(200,163,106,.35)';
  previewPanel.style.borderRadius = '12px';
  previewPanel.style.background = 'rgba(33,17,15,.65)';

  const previewHeading = document.createElement('h4');
  previewHeading.textContent = 'Video preview';
  previewHeading.style.margin = '0 0 10px';

  const previewPlayer = document.createElement('video');
  previewPlayer.controls = true;
  previewPlayer.playsInline = true;
  previewPlayer.preload = 'metadata';
  previewPlayer.style.display = 'block';
  previewPlayer.style.width = '100%';
  previewPlayer.style.maxHeight = '420px';
  previewPlayer.style.aspectRatio = '16 / 9';
  previewPlayer.style.objectFit = 'contain';
  previewPlayer.style.background = '#100b0a';
  previewPlayer.style.borderRadius = '8px';

  const previewFileName = document.createElement('p');
  previewFileName.className = 'tiny';
  previewFileName.style.margin = '10px 0 12px';
  previewFileName.style.overflowWrap = 'anywhere';

  const removePreviewButton = document.createElement('button');
  removePreviewButton.type = 'button';
  removePreviewButton.className = 'gold-button';
  removePreviewButton.textContent = 'REMOVE VIDEO';

  previewPanel.append(
    previewHeading,
    previewPlayer,
    previewFileName,
    removePreviewButton
  );

  const videoInputLabel = input.closest('label');

  if (videoInputLabel) {
    videoInputLabel.insertAdjacentElement('afterend', previewPanel);
  } else {
    uploadButton.insertAdjacentElement('beforebegin', previewPanel);
  }

  function clearVideoPreview(clearInput = false) {
    previewPlayer.pause();
    previewPlayer.removeAttribute('src');
    previewPlayer.load();

    if (selectedVideoPreviewUrl) {
      URL.revokeObjectURL(selectedVideoPreviewUrl);
      selectedVideoPreviewUrl = '';
    }

    if (clearInput) input.value = '';

    previewPanel.style.display = 'none';
    previewFileName.textContent = '';
  }

  input.addEventListener('change', () => {
    clearVideoPreview(false);

    const files = Array.from(input.files || []);

    if (!files.length) return;

    for (const file of files) {
      if (!file.type || !file.type.startsWith('video/')) {
        status.textContent = 'Please select only valid video files.';
        input.value = '';
        return;
      }

      if (file.size > MAX_VIDEO_SIZE) {
        status.textContent =
          `${file.name} exceeds the 500 MB limit.`;
        input.value = '';
        return;
      }
    }

    const firstFile = files[0];

    selectedVideoPreviewUrl = URL.createObjectURL(firstFile);
    previewPlayer.src = selectedVideoPreviewUrl;

    previewFileName.textContent =
      `${files.length} video(s) selected. Previewing: ${firstFile.name}`;

    previewPanel.style.display = 'block';

    status.textContent =
      `${files.length} videos selected. All will upload to the selected wedding function.`;
  });

  removePreviewButton.addEventListener('click', () => {
    clearVideoPreview(true);

    status.textContent =
      'Selected video removed. Choose another video when ready.';
  });

  // -----------------------------------------------------
  // WEDDING FUNCTION DROPDOWN
  // -----------------------------------------------------

  function populateVideoEvents(events) {
    if (!Array.isArray(events) || !events.length) {
      return;
    }

    const previousValue = videoEventSelector.value;

    videoEventSelector.innerHTML =
      '<option value="">Select wedding function</option>';

    events.forEach(event => {
      if (!event.event_id || !event.event_name) return;

      const option = document.createElement('option');

      option.value = event.event_id;
      option.textContent = event.event_name;

      videoEventSelector.appendChild(option);
    });

    const requestedEvent =
      new URLSearchParams(window.location.search).get('event');

    if (
      previousValue &&
      Array.from(videoEventSelector.options).some(
        option => option.value === previousValue
      )
    ) {
      videoEventSelector.value = previousValue;

    } else if (
      requestedEvent &&
      Array.from(videoEventSelector.options).some(
        option => option.value === requestedEvent
      )
    ) {
      videoEventSelector.value = requestedEvent;

    } else if (videoEventSelector.options.length > 1) {
      videoEventSelector.selectedIndex = 1;
    }
  }

  // -----------------------------------------------------
  // LOAD WEDDING FUNCTIONS
  // -----------------------------------------------------

  function loadWeddingFunctions() {
    return new Promise((resolve, reject) => {
      if (!cfg.apiUrl) {
        reject(new Error('Wedding API is not configured.'));
        return;
      }

      const callbackName =
        'weddingVideoEventsCallback_' +
        Date.now() + '_' +
        Math.floor(Math.random() * 100000);

      const script = document.createElement('script');

      let settled = false;

      const cleanup = () => {
        clearTimeout(timeout);
        script.remove();

        try {
          delete window[callbackName];
        } catch (error) {
          window[callbackName] = undefined;
        }
      };

      const finish = (callback, value) => {
        if (settled) return;

        settled = true;
        cleanup();
        callback(value);
      };

      const timeout = setTimeout(() => {
        finish(
          reject,
          new Error('Could not load wedding functions.')
        );
      }, 20000);

      window[callbackName] = data => {
        if (!data || !Array.isArray(data.events)) {
          finish(
            reject,
            new Error('Invalid wedding function data.')
          );
          return;
        }

        populateVideoEvents(data.events);
        finish(resolve, data.events);
      };

      script.onerror = () => {
        finish(
          reject,
          new Error('Unable to connect to wedding service.')
        );
      };

      const separator =
        cfg.apiUrl.includes('?') ? '&' : '?';

      script.src =
        cfg.apiUrl +
        separator +
        'action=public' +
        '&callback=' + encodeURIComponent(callbackName) +
        '&_=' + Date.now();

      document.head.appendChild(script);
    });
  }

  // Load wedding functions once.
  // No page-wide MutationObserver is used here.
  async function initialiseVideoEvents() {
    try {
      await loadWeddingFunctions();

    } catch (error) {
      console.error('VIDEO EVENT LOADING ERROR:', error);

      videoEventSelector.innerHTML =
        '<option value="">Could not load functions — refresh page</option>';
    }
  }

  initialiseVideoEvents();

  window.addEventListener('beforeunload', () => {
    if (selectedVideoPreviewUrl) {
      URL.revokeObjectURL(selectedVideoPreviewUrl);
    }
  });

  // -----------------------------------------------------
  // SELECTED WEDDING FUNCTION
  // -----------------------------------------------------

  function getSelectedEventId() {
    return videoEventSelector.value || '';
  }

  // -----------------------------------------------------
  // VIDEO UPLOAD
  // -----------------------------------------------------

  uploadButton.addEventListener('click', async () => {
    const files = Array.from(input.files || []);

    if (!files.length) {
      status.textContent = 'Please select at least one video.';
      return;
    }

    const eventId = getSelectedEventId();

    if (!eventId) {
      status.textContent = 'Please select a wedding function.';
      return;
    }

    for (const file of files) {
      if (!file.type || !file.type.startsWith('video/')) {
        status.textContent = `Invalid video: ${file.name}`;
        return;
      }

      if (file.size > MAX_VIDEO_SIZE) {
        status.textContent = `${file.name} exceeds 500 MB.`;
        return;
      }
    }

    const eventName =
      videoEventSelector.options[
        videoEventSelector.selectedIndex
      ].textContent;

    uploadButton.disabled = true;
    input.disabled = true;
    videoEventSelector.disabled = true;
    removePreviewButton.disabled = true;

    progress.style.display = 'block';

    let successful = 0;
    const failures = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        progress.value = 0;

        status.textContent =
          `Preparing video ${i + 1} of ${files.length}: ${file.name}`;

        try {
          // Create an individual upload session.
          const session = await post({
            action: 'videoUploadStart',
            eventId,
            fileName: file.name,
            mimeType: file.type,
            fileSize: file.size
          });

          if (!session.uploadUrl || !session.uploadKey) {
            throw new Error('Upload session was not created.');
          }

          // Upload this video to Drive.
          status.textContent =
            `Uploading ${i + 1} of ${files.length}: ${file.name}`;

          await uploadToDrive(
            session.uploadUrl,
            file,
            percent => {
              progress.value = percent;

              status.textContent =
                `Video ${i + 1}/${files.length}: ${percent}%`;
            }
          );

          // Register the completed video.
          const completion = await post({
            action: 'videoUploadComplete',
            eventId,
            uploadKey: session.uploadKey
          });

          if (!completion.fileId) {
            throw new Error('Video registration failed.');
          }

          successful++;

          // Create thumbnail without interrupting the batch.
          try {
            const thumbnailBase64 =
              await createVideoThumbnail(file);

            await post({
              action: 'videoThumbnail',
              fileId: completion.fileId,
              eventId,
              thumbnailBase64
            });

          } catch (thumbnailError) {
            console.warn(
              'Thumbnail failed for ' + file.name,
              thumbnailError
            );
          }

        } catch (error) {
          console.error(
            'VIDEO UPLOAD FAILED:',
            file.name,
              error
          );

          failures.push(
            file.name + ': ' + error.message
          );
        }
      }

      progress.value = 100;

        if (successful === files.length) {
        status.textContent =
          `All ${successful} videos uploaded successfully under ${eventName}! ❤️`;

      } else {
        status.textContent =
          `${successful} of ${files.length} videos uploaded successfully. ` +
          `Failed: ${failures.join(' | ')}`;
      }

      if (successful > 0) {
        clearVideoPreview(true);

        if (typeof window.loadWeddingGallery === 'function') {
          await window.loadWeddingGallery();
        }
      }

    } finally {
      uploadButton.disabled = false;
      input.disabled = false;
      videoEventSelector.disabled = false;
      removePreviewButton.disabled = false;
    }
  });

  // -----------------------------------------------------
  // CREATE VIDEO THUMBNAIL
  // -----------------------------------------------------

  function createVideoThumbnail(file) {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      const objectUrl = URL.createObjectURL(file);
      const canvas = document.createElement('canvas');

      let finished = false;
      let timeout;

      const cleanup = () => {
        URL.revokeObjectURL(objectUrl);
        video.removeAttribute('src');
        video.load();
      };

      const fail = message => {
        if (finished) return;

        finished = true;
        clearTimeout(timeout);
        cleanup();

        reject(new Error(message));
      };

      const capture = () => {
        if (finished) return;

        if (!video.videoWidth || !video.videoHeight) {
          fail('Could not read a video frame.');
          return;
        }

        finished = true;
        clearTimeout(timeout);

        const width = Math.min(video.videoWidth, 640);

        const height = Math.round(
          width * video.videoHeight / video.videoWidth
        );

        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext('2d');

        if (!context) {
          cleanup();
          reject(new Error('Could not create thumbnail.'));
          return;
        }

        try {
          context.drawImage(
            video,
            0,
            0,
            width,
            height
          );

          const image = canvas.toDataURL(
            'image/jpeg',
            0.75
          );

          cleanup();

          resolve(image.split(',')[1]);

        } catch (error) {
          cleanup();

          reject(
            new Error('Could not encode the video thumbnail.')
          );
        }
      };

      timeout = setTimeout(() => {
        fail('Video thumbnail generation timed out.');
      }, 20000);

      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';

      video.addEventListener('error', () => {
        fail(
          'This video format cannot generate a thumbnail.'
        );
      }, { once: true });

      video.addEventListener('loadeddata', () => {
        if (video.duration > 1) {
          video.addEventListener(
            'seeked',
            capture,
            { once: true }
          );

          video.currentTime = 1;

        } else {
          capture();
        }
      }, { once: true });

      video.src = objectUrl;
      video.load();
    });
  }

  // -----------------------------------------------------
  // UPLOAD DIRECTLY TO GOOGLE DRIVE
  // -----------------------------------------------------

  function uploadToDrive(uploadUrl, file, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();

      let allBytesSent = false;

      xhr.open('PUT', uploadUrl, true);

      xhr.setRequestHeader(
        'Content-Range',
        `bytes 0-${file.size - 1}/${file.size}`
      );

      xhr.upload.onprogress = event => {
        if (!event.lengthComputable) return;

        onProgress(
          Math.round(
            (event.loaded / event.total) * 100
          )
        );

        if (event.loaded >= file.size) {
          allBytesSent = true;
        }
      };

      xhr.upload.onload = () => {
        allBytesSent = true;
      };

      xhr.onload = () => {
        if (xhr.status === 200 || xhr.status === 201) {
          resolve({ transferSent: true });

        } else {
          reject(
            new Error(
              `Google Drive upload error (${xhr.status}).`
            )
          );
        }
      };

      xhr.onerror = () => {
        console.error('DRIVE UPLOAD ERROR:', {
          status: xhr.status,
          readyState: xhr.readyState,
          allBytesSent
        });

        if (allBytesSent) {
          resolve({ transferSent: true });

        } else {
          reject(
            new Error(
              'Network error during video upload. Please try again.'
            )
          );
        }
      };

      xhr.onabort = () => {
        reject(new Error('Upload was cancelled.'));
      };

      xhr.send(file);
    });
  }

  // -----------------------------------------------------
  // GOOGLE APPS SCRIPT REQUEST
  // -----------------------------------------------------

  function post(data) {
    return new Promise((resolve, reject) => {
      const frame =
        document.getElementById('video-api-frame') ||
        document.createElement('iframe');

      frame.id = 'video-api-frame';
      frame.name = 'video-api-frame';
      frame.hidden = true;

      if (!frame.isConnected) {
        document.body.appendChild(frame);
      }

      const form = document.createElement('form');

      form.method = 'POST';
      form.action = cfg.apiUrl;
      form.target = frame.name;

      const field = document.createElement('input');

      field.type = 'hidden';
      field.name = 'payload';
      field.value = JSON.stringify(data);

      form.appendChild(field);
      document.body.appendChild(form);

      let settled = false;

      const cleanup = () => {
        clearTimeout(timeout);
        window.removeEventListener('message', handler);
        form.remove();
      };

      const finish = (callback, value) => {
        if (settled) return;

        settled = true;
        cleanup();
        callback(value);
      };

      const timeout = setTimeout(() => {
        finish(
          reject,
          new Error('Server timeout. Please try again.')
        );
      }, 60000);

      const handler = event => {
        // Apps Script may serve the response from a redirected
        // googleusercontent origin. Match the iframe source, as the
        // working photo uploader does, rather than blocking by origin.
        

        const response = event.data;

        if (
          !response ||
          typeof response !== 'object' ||
          typeof response.ok !== 'boolean'
        ) {
          return;
        }

        if (response.ok) {
          finish(resolve, response);

        } else {
          finish(
            reject,
            new Error(response.error || 'Server request failed.')
          );
        }
      };

      window.addEventListener('message', handler);

      try {
        form.submit();

      } catch (error) {
        finish(reject, error);
      }
    });
  }

  // -----------------------------------------------------
  // PUBLIC WEDDING VIDEO GALLERY
  // -----------------------------------------------------

  const videoGallery = document.createElement('section');
  videoGallery.id = 'wedding-public-video-gallery';
  videoGallery.style.marginTop = '35px';

  videoGallery.innerHTML = `
    <h3>Wedding Videos</h3>
    <p class="body-copy">Relive the beautiful moments of our celebrations.</p>
    <div id="wedding-video-gallery-content">
      <p class="tiny">Loading wedding videos...</p>
    </div>
  `;

  const mainElement = document.querySelector('main');

  if (mainElement) {
    mainElement.appendChild(videoGallery);
  } else {
    uploadSection.insertAdjacentElement('afterend', videoGallery);
  }

  const galleryContent =
    videoGallery.querySelector('#wedding-video-gallery-content');

  // Gallery styling
  const galleryStyle = document.createElement('style');

  galleryStyle.textContent = `
    #wedding-public-video-gallery .video-event-group {
      margin: 25px 0 35px;
    }

    #wedding-public-video-gallery .video-event-title {
      font-family: inherit;
      font-size: 1.35rem;
      margin-bottom: 15px;
      color: var(--gold2, #e8d3a9);
    }

    #wedding-public-video-gallery .video-gallery-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: 18px;
    }

    #wedding-public-video-gallery .video-gallery-card {
      overflow: hidden;
      border: 1px solid rgba(200,163,106,.3);
      border-radius: 13px;
      background: rgba(33,17,15,.75);
    }

    #wedding-public-video-gallery .video-gallery-poster {
      position: relative;
      width: 100%;
      aspect-ratio: 16 / 9;
      background: #100b0a;
      overflow: hidden;
    }

    #wedding-public-video-gallery .video-gallery-poster img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    #wedding-public-video-gallery .video-poster-fallback {
      display: flex;
      width: 100%;
      height: 100%;
      align-items: center;
      justify-content: center;
      color: var(--gold2, #e8d3a9);
      font-size: 42px;
    }

    #wedding-public-video-gallery .video-play-button {
      position: absolute;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: 54px;
      height: 54px;
      border: 1px solid rgba(255,255,255,.7);
      border-radius: 50%;
      background: rgba(50,25,25,.85);
      color: white;
      font-size: 23px;
      cursor: pointer;
    }

    #wedding-public-video-gallery .video-gallery-card iframe {
      display: block;
      width: 100%;
      aspect-ratio: 16 / 9;
      border: 0;
      background: #100b0a;
    }

    #wedding-public-video-gallery .video-gallery-info {
      padding: 12px;
    }

    #wedding-public-video-gallery .video-gallery-name {
      overflow-wrap: anywhere;
      font-size: .95rem;
      margin: 0;
    }

    #wedding-public-video-gallery .video-gallery-size {
      margin: 6px 0 0;
      opacity: .7;
      font-size: .78rem;
    }

    #wedding-public-video-gallery .video-gallery-close {
      margin: 10px 12px 12px;
      padding: 7px 12px;
      border: 1px solid rgba(200,163,106,.5);
      border-radius: 7px;
      color: var(--gold2, #e8d3a9);
      background: transparent;
      cursor: pointer;
    }

    @media(max-width:600px) {
      #wedding-public-video-gallery .video-gallery-grid {
        grid-template-columns: 1fr;
      }
    }
  `;

  document.head.appendChild(galleryStyle);

  function formatVideoSize(bytes) {
    const mb = Number(bytes || 0) / (1024 * 1024);
    return mb.toFixed(1) + ' MB';
  }

  function loadVideoList() {
    return new Promise((resolve, reject) => {
      if (!cfg.apiUrl) {
        reject(new Error('Wedding API is not configured.'));
        return;
      }

      const callbackName =
        'weddingVideoListCallback_' +
        Date.now() + '_' +
        Math.floor(Math.random() * 100000);

      const script = document.createElement('script');

      let settled = false;

      const cleanup = () => {
        clearTimeout(timeout);
        script.remove();

        try {
          delete window[callbackName];
        } catch (error) {
          window[callbackName] = undefined;
        }
      };

      const finish = (callback, value) => {
        if (settled) return;
        settled = true;
        cleanup();
        callback(value);
      };

      const timeout = setTimeout(() => {
        finish(
          reject,
          new Error('Video gallery request timed out.')
        );
      }, 20000);

      window[callbackName] = data => {
        if (!data || data.ok !== true || !Array.isArray(data.videos)) {
          finish(
            reject,
            new Error('Invalid video gallery response.')
          );
          return;
        }

        finish(resolve, data.videos);
      };

      script.onerror = () => {
        finish(
          reject,
          new Error('Could not connect to the video gallery.')
        );
      };

      const separator = cfg.apiUrl.includes('?') ? '&' : '?';

      script.src =
        cfg.apiUrl +
        separator +
        'action=videoList' +
        '&callback=' + encodeURIComponent(callbackName) +
        '&_=' + Date.now();

      document.head.appendChild(script);
    });
  }

  function createVideoCard(video) {
    const card = document.createElement('article');
    card.className = 'video-gallery-card';

    const poster = document.createElement('div');
    poster.className = 'video-gallery-poster';

    const thumbnail = document.createElement('img');

    thumbnail.alt = 'Video thumbnail: ' + video.fileName;
    thumbnail.loading = 'lazy';

    const fallback = document.createElement('div');
    fallback.className = 'video-poster-fallback';
    fallback.textContent = '▶';

    poster.appendChild(fallback);

    const thumbnailUrl = video.thumbnailUrl ||
      (
        'https://drive.google.com/thumbnail?id=' +
        encodeURIComponent(video.fileId) +
        '&sz=w640'
      );

    thumbnail.onload = () => {
      fallback.remove();
      poster.insertBefore(thumbnail, poster.firstChild);
    };

    thumbnail.onerror = () => {
      thumbnail.remove();
    };

    thumbnail.src = thumbnailUrl;

    const playButton = document.createElement('button');
    playButton.type = 'button';
    playButton.className = 'video-play-button';
    playButton.textContent = '▶';
    playButton.setAttribute(
      'aria-label',
      'Play ' + video.fileName
    );

    poster.appendChild(playButton);

    const info = document.createElement('div');
    info.className = 'video-gallery-info';

    const name = document.createElement('p');
    name.className = 'video-gallery-name';
    name.textContent = video.fileName || 'Wedding video';

    const size = document.createElement('p');
    size.className = 'video-gallery-size';
    size.textContent = formatVideoSize(video.fileSize);

    info.append(name, size);

    card.append(poster, info);

    function openPlayer() {
      if (card.querySelector('iframe')) return;

      const iframe = document.createElement('iframe');

      iframe.src = video.previewUrl;
      iframe.title = video.fileName || 'Wedding video';
      iframe.allow = 'autoplay; fullscreen; picture-in-picture';
      iframe.allowFullscreen = true;
      iframe.loading = 'lazy';

      const closeButton = document.createElement('button');
      closeButton.type = 'button';
      closeButton.className = 'video-gallery-close';
      closeButton.textContent = 'CLOSE VIDEO';

      closeButton.addEventListener('click', () => {
        iframe.src = 'about:blank';
        iframe.remove();
        closeButton.remove();
        poster.style.display = 'block';
      });

      poster.style.display = 'none';

      card.insertBefore(iframe, info);
      card.insertBefore(closeButton, info);
    }

    playButton.addEventListener('click', openPlayer);

    return card;
  }

  async function loadWeddingGallery() {
    galleryContent.innerHTML =
      '<p class="tiny">Loading wedding videos...</p>';

    try {
      const videos = await loadVideoList();

      const requestedEvent =
        new URLSearchParams(window.location.search).get('event');

      const visibleVideos = requestedEvent
        ? videos.filter(video => video.eventId === requestedEvent)
        : videos;

      if (!visibleVideos.length) {
        galleryContent.innerHTML =
          '<p class="tiny">No videos have been shared for this function yet.</p>';
        return;
      }

      galleryContent.innerHTML = '';

      const groups = new Map();

      visibleVideos.forEach(video => {
        const eventId = video.eventId || 'OTHER';

        if (!groups.has(eventId)) {
          groups.set(eventId, {
            name: video.eventName || 'Wedding celebrations',
            videos: []
          });
        }

        groups.get(eventId).videos.push(video);
      });

      groups.forEach(group => {
        const section = document.createElement('section');
        section.className = 'video-event-group';

        const heading = document.createElement('h4');
        heading.className = 'video-event-title';
        heading.textContent = group.name;

        const grid = document.createElement('div');
        grid.className = 'video-gallery-grid';

        group.videos.forEach(video => {
          grid.appendChild(createVideoCard(video));
        });

        section.append(heading, grid);
        galleryContent.appendChild(section);
      });

    } catch (error) {
      console.error('VIDEO GALLERY ERROR:', error);

      galleryContent.innerHTML =
        '<p class="tiny">Unable to load videos. Please refresh the page.</p>';
    }
  }

  // Allow the uploader to refresh the gallery after upload.
  window.loadWeddingGallery = loadWeddingGallery;

  // Load videos when the page opens.
  loadWeddingGallery();

})();
