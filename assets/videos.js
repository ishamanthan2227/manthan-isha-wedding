
(() => {
  const cfg = window.WEDDING_CONFIG || {};
  const eventId =
    new URLSearchParams(location.search).get('event') || 'WEDDING';

  const MAX_VIDEO_SIZE = 500 * 1024 * 1024;

  // Create the video upload section without changing the photo uploader.
  const section = document.createElement('section');
  section.className = 'rsvp-panel';
  section.style.marginTop = '30px';

  section.innerHTML = `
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
    photoPanel.insertAdjacentElement('afterend', section);
  } else {
    document.querySelector('main')?.append(section);
  }

  const input = section.querySelector('#wedding-video-file');
  const button = section.querySelector('#wedding-video-upload');
  const status = section.querySelector('#wedding-video-status');
  const progress = section.querySelector('#wedding-video-progress');

  button.addEventListener('click', async () => {
    const file = input.files[0];

    if (!file) {
      status.textContent = 'Please choose a video first.';
      return;
    }

    if (!file.type.startsWith('video/')) {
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

    button.disabled = true;
    progress.style.display = 'block';
    progress.value = 0;

    try {
      status.textContent = 'Preparing video upload…';

      // Ask Apps Script to create a secure resumable upload session.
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

      // Upload directly to Google Drive.
      // The browser does not need to read the Drive response.
      await uploadToDrive(
        session.uploadUrl,
        file,
        (percent) => {
          progress.value = percent;
          status.textContent = `Uploading video… ${percent}%`;
        }
      );

      status.textContent = 'Verifying video in Google Drive…';

      // Apps Script finds the file using its uploadKey,
      // verifies it and registers it in VIDEO_UPLOADS.
      await post({
        action: 'videoUploadComplete',
        eventId,
        uploadKey: session.uploadKey
      });

      progress.value = 100;
      status.textContent =
        'Video uploaded successfully. Thank you! ❤️';

      input.value = '';

    } catch (error) {
      status.textContent = 'Upload failed: ' + error.message;
      console.error('WEDDING VIDEO UPLOAD ERROR:', error);

    } finally {
      button.disabled = false;
    }
  });

  function uploadToDrive(uploadUrl, file, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      let allBytesSent = false;

      xhr.open('PUT', uploadUrl, true);

      xhr.setRequestHeader(
        'Content-Range',
        `bytes 0-${file.size - 1}/${file.size}`
      );

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress(
            Math.round((event.loaded / event.total) * 100)
          );

          if (event.loaded >= file.size) {
            allBytesSent = true;
          }
        }
      };

      // This event indicates the browser has finished sending
      // the request body, even if it cannot read Google's response.
      xhr.upload.onload = () => {
        allBytesSent = true;
      };

      xhr.onload = () => {
        if (xhr.status === 200 || xhr.status === 201) {
          resolve({ transferSent: true });
        } else {
          reject(new Error(
            `Google Drive upload error (${xhr.status}).`
          ));
        }
      };

      xhr.onerror = () => {
        console.error('DRIVE UPLOAD ERROR:', {
          status: xhr.status,
          response: xhr.responseText,
          readyState: xhr.readyState,
          allBytesSent
        });

        // Let Apps Script independently verify the file.
        // Do not treat this as proof that the upload succeeded.
        if (allBytesSent) {
          resolve({ transferSent: true });
        } else {
          reject(new Error(
            'Network error during video upload. Please try again.'
          ));
        }
      };

      xhr.onabort = () => {
        reject(new Error('Upload was cancelled.'));
      };

      xhr.send(file);
    });
  }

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

      const timeout = setTimeout(() => {
        window.removeEventListener('message', handler);
        form.remove();
        reject(new Error('Server timeout. Please try again.'));
      }, 60000);

      const handler = (event) => {
        console.log(
          'VIDEO API MESSAGE:',
          event.origin,
          event.data
        );

        const allowedOrigin =
          event.origin === 'https://script.google.com' ||
          event.origin.endsWith('.googleusercontent.com');

        if (!allowedOrigin) {
          return;
        }

        if (!event.data ||
            typeof event.data.ok !== 'boolean') {
          return;
        }

        clearTimeout(timeout);
        window.removeEventListener('message', handler);
        form.remove();

        if (event.data.ok) {
          resolve(event.data);
        } else {
          reject(new Error(
            event.data.error || 'Server request failed.'
          ));
        }
      };

      window.addEventListener('message', handler);

      form.submit();
      form.remove();
    });
  }
})();
