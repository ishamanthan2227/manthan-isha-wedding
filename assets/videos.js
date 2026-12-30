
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
      Choose a video
      <input id="wedding-video-file" type="file" accept="video/*">
    </label>

    <button class="gold-button" id="wedding-video-upload">
      UPLOAD VIDEO
    </button>

    <p id="wedding-video-status" class="status"></p>

    <progress id="wedding-video-progress"
      value="0" max="100"
      style="width:100%;display:none">
    </progress>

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

  // -----------------------------------------------------
  // SELECTED WEDDING FUNCTION
  // -----------------------------------------------------
  function getSelectedEventId() {
    const selector = document.getElementById('upload-event');

    if (selector) {
      return selector.value || '';
    }

    return new URLSearchParams(location.search)
      .get('event') || '';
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
        'Wedding functions are still loading. Please wait and try again.';
      return;
    }

    uploadButton.disabled = true;
    progress.style.display = 'block';
    progress.value = 0;

    try {
      status.textContent = 'Preparing video upload…';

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

      status.textContent = 'Uploading video…';

      await uploadToDrive(
        session.uploadUrl,
        file,
        percent => {
          progress.value = percent;
          status.textContent = `Uploading video… ${percent}%`;
        }
      );

      status.textContent = 'Verifying video in Google Drive…';

      const completion = await post({
        action: 'videoUploadComplete',
        eventId,
        uploadKey: session.uploadKey
      });

      if (!completion.fileId) {
        throw new Error(
          'Video was registered, but the server did not return its file ID.'
        );
      }

      progress.value = 100;
      input.value = '';

      status.textContent = 'Video uploaded. Creating thumbnail…';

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
          'Video and thumbnail uploaded successfully! ❤️';

      } catch (thumbnailError) {
        console.error('THUMBNAIL ERROR:', thumbnailError);

        status.textContent =
          'Video uploaded successfully, but thumbnail creation failed.';
      }

      // Refresh the unified gallery after upload.
      if (typeof window.loadWeddingGallery === 'function') {
        await window.loadWeddingGallery();
      }

    } catch (error) {
      status.textContent = 'Upload failed: ' + error.message;
      console.error('WEDDING VIDEO UPLOAD ERROR:', error);

    } finally {
      uploadButton.disabled = false;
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
          context.drawImage(video, 0, 0, width, height);

          const image = canvas.toDataURL('image/jpeg', 0.75);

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
        fail('This video format cannot generate a thumbnail.');
      }, { once: true });

      video.addEventListener('loadeddata', () => {
        if (video.duration > 1) {
          video.addEventListener('seeked', capture, { once: true });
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
          Math.round((event.loaded / event.total) * 100)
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
        if (event.source !== frame.contentWindow) return;

        const allowedOrigin =
          event.origin === 'https://script.google.com' ||
          event.origin.endsWith('.googleusercontent.com');

        if (!allowedOrigin) return;

        if (
          !event.data ||
          typeof event.data.ok !== 'boolean'
        ) {
          return;
        }

        if (event.data.ok) {
          finish(resolve, event.data);
        } else {
          finish(
            reject,
            new Error(
              event.data.error || 'Server request failed.'
            )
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
