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

    const file = input.files && input.files[0];
    if (!file) return;

    if (!file.type || !file.type.startsWith('video/')) {
      status.textContent = 'Please select a valid video file.';
      input.value = '';
      return;
    }

    if (file.size > MAX_VIDEO_SIZE) {
      status.textContent = 'Video must not exceed 500 MB.';
      input.value = '';
      return;
    }

    selectedVideoPreviewUrl = URL.createObjectURL(file);
    previewPlayer.src = selectedVideoPreviewUrl;

    previewFileName.textContent =
      `${file.name} · ${(file.size / (1024 * 1024)).toFixed(1)} MB`;

    previewPanel.style.display = 'block';

    status.textContent =
      'Preview your video, then select UPLOAD VIDEO when ready.';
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
    const file = input.files && input.files[0];

    if (!file) {
      status.textContent = 'Please choose a video first.';
      return;
    }

    if (!file.type || !file.type.startsWith('video/')) {
      status.textContent = 'Please select a valid video file.';
      return;
    }

    if (file.size > MAX_VIDEO_SIZE) {
      status.textContent = 'Video must not exceed 500 MB.';
      return;
    }

    if (!cfg.apiUrl) {
      status.textContent = 'Video service is not connected.';
      return;
    }

    const eventId = getSelectedEventId();

    if (!eventId) {
      status.textContent =
        'Please select the wedding function for this video.';
      return;
    }

    const selectedEventName =
      videoEventSelector.options[
        videoEventSelector.selectedIndex
      ].textContent;

    uploadButton.disabled = true;
    input.disabled = true;
    videoEventSelector.disabled = true;
    removePreviewButton.disabled = true;

    progress.style.display = 'block';
    progress.value = 0;

    try {
      status.textContent =
        `Preparing video for ${selectedEventName}…`;

      // Start resumable upload session.
      const session = await post({
        action: 'videoUploadStart',
        eventId,
        fileName: file.name,
        mimeType: file.type,
        fileSize: file.size
      });

      if (!session.uploadUrl || !session.uploadKey) {
        throw new Error('Could not create an upload session.');
      }

      // Upload video directly to Google Drive.
      status.textContent = 'Uploading video…';

      await uploadToDrive(
        session.uploadUrl,
        file,
        percent => {
          progress.value = percent;

          status.textContent =
            `Uploading video… ${percent}%`;
        }
      );

      // Register completed upload in Apps Script.
      status.textContent =
        'Verifying video in Google Drive…';

      const completion = await post({
        action: 'videoUploadComplete',
        eventId,
        uploadKey: session.uploadKey
      });

      if (!completion.fileId) {
        throw new Error(
          'Video was transferred, but the server did not return its file ID.'
        );
      }

      progress.value = 100;

      clearVideoPreview(true);

      status.textContent =
        'Video uploaded. Creating thumbnail…';

      // Generate and upload thumbnail.
      try {
        const thumbnailBase64 =
          await createVideoThumbnail(file);

        await post({
          action: 'videoThumbnail',
          fileId: completion.fileId,
          eventId,
          thumbnailKey: completion.thumbnailKey,
          thumbnailBase64
        });

        status.textContent =
          `Video uploaded successfully under ${selectedEventName}! ❤️`;

      } catch (thumbnailError) {
        console.error(
          'THUMBNAIL ERROR:',
          thumbnailError
        );

        status.textContent =
          `Video uploaded under ${selectedEventName}, but thumbnail creation failed.`;
      }

      // Refresh the unified gallery.
      if (typeof window.loadWeddingGallery === 'function') {
        await window.loadWeddingGallery();
      }

    } catch (error) {
      status.textContent =
        'Upload failed: ' + error.message;

      console.error(
        'WEDDING VIDEO UPLOAD ERROR:',
        error
      );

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
        if (event.source !== frame.contentWindow) return;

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

})();
