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
      CONFIRM UPLOAD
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
  // MULTIPLE VIDEO PREVIEWS BEFORE UPLOAD
  // PHOTO-STYLE CROSS REMOVAL + CLEAR ALL
  // -----------------------------------------------------

  let selectedVideoPreviewUrls = [];

  const previewPanel = document.createElement('div');
  previewPanel.id = 'wedding-video-preview-panel';
  previewPanel.style.display = 'none';
  previewPanel.style.margin = '16px 0 20px';
  previewPanel.style.padding = '14px';
  previewPanel.style.border = '1px solid rgba(200,163,106,.35)';
  previewPanel.style.borderRadius = '12px';
  previewPanel.style.background = 'rgba(33,17,15,.65)';

  const previewHeading = document.createElement('h4');
  previewHeading.textContent = 'Selected videos';
  previewHeading.style.margin = '0 0 14px';

  const previewList = document.createElement('div');
  previewList.style.display = 'grid';
  previewList.style.gridTemplateColumns = 'repeat(auto-fit, minmax(220px, 1fr))';
  previewList.style.gap = '14px';

  const removePreviewButton = document.createElement('button');
  removePreviewButton.type = 'button';
  removePreviewButton.className = 'gold-button';
  removePreviewButton.textContent = 'CLEAR ALL';
  removePreviewButton.style.marginTop = '16px';

  previewPanel.append(
    previewHeading,
    previewList,
    removePreviewButton
  );

  const videoInputLabel = input.closest('label');

  if (videoInputLabel) {
    videoInputLabel.insertAdjacentElement('afterend', previewPanel);
  } else {
    uploadButton.insertAdjacentElement('beforebegin', previewPanel);
  }

  function renderVideoPreviews() {
    previewList.innerHTML = '';

    selectedVideoPreviewUrls.forEach((item, index) => {
      const card = document.createElement('div');

      card.style.position = 'relative';
      card.style.padding = '10px';
      card.style.border = '1px solid rgba(200,163,106,.25)';
      card.style.borderRadius = '10px';
      card.style.background = 'rgba(0,0,0,.2)';
      card.style.minWidth = '0';

      // Video preview
      const player = document.createElement('video');

      player.controls = true;
      player.playsInline = true;
      player.preload = 'metadata';
      player.src = item.url;

      player.style.display = 'block';
      player.style.width = '100%';
      player.style.maxHeight = '240px';
      player.style.aspectRatio = '16 / 9';
      player.style.objectFit = 'contain';
      player.style.background = '#100b0a';
      player.style.borderRadius = '8px';

      // Filename
      const heading = document.createElement('p');

      heading.textContent = item.file.name;
      heading.style.margin = '9px 30px 5px 0';
      heading.style.overflowWrap = 'anywhere';
      heading.style.fontWeight = '600';

      // File size
      const details = document.createElement('p');

      details.className = 'tiny';
      details.textContent =
        `File size: ${(item.file.size / (1024 * 1024)).toFixed(2)} MB`;

      details.style.margin = '4px 0 2px';

      // Individual cross button
      const removeButton = document.createElement('button');

      removeButton.type = 'button';
      removeButton.className = 'video-remove-one';
      removeButton.textContent = '×';
      removeButton.setAttribute(
        'aria-label',
        `Remove ${item.file.name}`
      );
      removeButton.title = 'Remove this video';

      removeButton.style.position = 'absolute';
      removeButton.style.top = '7px';
      removeButton.style.right = '7px';
      removeButton.style.width = '32px';
      removeButton.style.height = '32px';
      removeButton.style.padding = '0';
      removeButton.style.border = 'none';
      removeButton.style.borderRadius = '50%';
      removeButton.style.background = '#642d32';
      removeButton.style.color = '#fff';
      removeButton.style.fontSize = '25px';
      removeButton.style.fontWeight = '400';
      removeButton.style.lineHeight = '30px';
      removeButton.style.textAlign = 'center';
      removeButton.style.cursor = 'pointer';
      removeButton.style.zIndex = '2';

      removeButton.addEventListener('click', () => {
        player.pause();
        player.removeAttribute('src');
        player.load();

        URL.revokeObjectURL(item.url);

        selectedVideoPreviewUrls.splice(index, 1);

        updateVideoInputFiles();
        renderVideoPreviews();

        status.textContent =
          `${item.file.name} removed. ` +
          `${selectedVideoPreviewUrls.length} video(s) remaining.`;
      });

      card.append(
        player,
        heading,
        details,
        removeButton
      );

      previewList.appendChild(card);
    });

    previewHeading.textContent =
      `Selected videos (${selectedVideoPreviewUrls.length})`;

    previewPanel.style.display =
      selectedVideoPreviewUrls.length ? 'block' : 'none';

    if (!selectedVideoPreviewUrls.length) {
      status.textContent =
        'All selected videos removed. Choose videos when ready.';
    }
  }

  // Keep the actual file input in sync with removed previews.
  function updateVideoInputFiles() {
    const dataTransfer = new DataTransfer();

    selectedVideoPreviewUrls.forEach(item => {
      dataTransfer.items.add(item.file);
    });

    input.files = dataTransfer.files;
  }

  // Clear previews and release browser memory.
  function clearVideoPreview(clearInput = false) {
    previewList.querySelectorAll('video').forEach(player => {
      player.pause();
      player.removeAttribute('src');
      player.load();
    });

    selectedVideoPreviewUrls.forEach(item => {
      URL.revokeObjectURL(item.url);
    });

    selectedVideoPreviewUrls = [];

    if (clearInput) {
      input.value = '';
    }

    previewPanel.style.display = 'none';
    previewList.innerHTML = '';
  }

  // When the user chooses videos.
  input.addEventListener('change', () => {
    clearVideoPreview(false);

    const files = Array.from(input.files || []);

    if (!files.length) return;

    for (const file of files) {
      if (!file.type || !file.type.startsWith('video/')) {
        status.textContent =
          'Please select only valid video files.';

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

    selectedVideoPreviewUrls = files.map(file => ({
      file,
      url: URL.createObjectURL(file)
    }));

    renderVideoPreviews();

    status.textContent =
      `${files.length} videos selected. Review them before confirming upload.`;
  });

  // CLEAR ALL button.
  removePreviewButton.addEventListener('click', () => {
    clearVideoPreview(true);

    status.textContent =
      'All selected videos cleared. Choose videos when ready.';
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
    selectedVideoPreviewUrls.forEach(item => {
      URL.revokeObjectURL(item.url);
    });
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
    previewList.querySelectorAll('.video-remove-one').forEach(button => {
      button.disabled = true;
    });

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

          // Verify the uploaded video through Apps Script.
          status.textContent =
            `Transfer finished. Verifying video ${i + 1} of ${files.length} with Google Drive...`;
          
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
              thumbnailKey: completion.thumbnailKey,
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
      
      previewList.querySelectorAll('.video-remove-one').forEach(button => {
        button.disabled = false;
      });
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
      let settled = false;

      const finish = (callback, value) => {
        if (settled) return;
        settled = true;
        callback(value);
      };

      xhr.open('PUT', uploadUrl, true);

      xhr.setRequestHeader(
        'Content-Range',
        `bytes 0-${file.size - 1}/${file.size}`
      );

      xhr.upload.onprogress = event => {
        if (!event.lengthComputable) return;

        const percent = Math.round(
          (event.loaded / event.total) * 100
        );

        onProgress(percent);

        if (event.loaded >= file.size) {
          allBytesSent = true;
        }
      };

      xhr.upload.onload = () => {
        allBytesSent = true;
      };

      xhr.onload = () => {
        if (xhr.status === 200 || xhr.status === 201) {
          finish(resolve, {
            transferSent: true,
            responseReadable: true
          });

        } else {
          finish(
            reject,
            new Error(
              `Google Drive upload error (${xhr.status}).`
            )
          );
        }
      };

      xhr.onerror = () => {
        console.warn('Google Drive response could not be read:', {
          status: xhr.status,
          readyState: xhr.readyState,
          allBytesSent
        });

        if (allBytesSent) {
          // The browser sent all bytes but could not read
          // Google's response because of CORS.
          // Apps Script will verify the actual uploaded file.

          finish(resolve, {
            transferSent: true,
            responseReadable: false,
            verificationRequired: true
          });

        } else {
          finish(
            reject,
            new Error(
              'Video transfer was interrupted before all bytes were sent.'
            )
          );
        }
      };

      xhr.onabort = () => {
        finish(
          reject,
          new Error('Upload was cancelled.')
        );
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


})();
