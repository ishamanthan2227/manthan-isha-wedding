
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
  
    // Verify and register the uploaded video.
    const completion = await post({
      action: 'videoUploadComplete',
      eventId,
      uploadKey: session.uploadKey
    });

    progress.value = 100;
    input.value = '';

    status.textContent = 'Video uploaded. Creating thumbnail…';

    try {
      // Capture a frame from the original video.
      const thumbnailBase64 = await createVideoThumbnail(file);

      // Save the thumbnail in Google Drive.
      await post({
        action: 'videoThumbnail',
        fileId: completion.fileId,
        eventId,
        thumbnailBase64
      });

      status.textContent =
        'Video and thumbnail uploaded successfully! ❤️';

      // Refresh the public gallery.
      await loadPublicVideos();

    } catch (thumbnailError) {
      console.error('THUMBNAIL ERROR:', thumbnailError);

      status.textContent =
        'Video uploaded successfully, but thumbnail creation failed.';
    }


    } catch (error) {
      status.textContent = 'Upload failed: ' + error.message;
      console.error('WEDDING VIDEO UPLOAD ERROR:', error);

    } finally {
      button.disabled = false;
    }
  });

  // Public wedding video gallery
  const gallerySection = document.createElement('section');
  gallerySection.className = 'rsvp-panel';
  gallerySection.style.marginTop = '30px';

  gallerySection.innerHTML = `
    <h3>Wedding Video Highlights</h3>
    <p class="body-copy">
      Relive our celebrations through videos shared by family and friends.
    </p>
    <div id="public-video-gallery">
      Loading wedding videos…
    </div>
  `;

  section.insertAdjacentElement('afterend', gallerySection);

  const gallery = gallerySection.querySelector(
    '#public-video-gallery'
  );

  loadPublicVideos();

  async function loadPublicVideos() {
    try {
      const result = await post({
        action: 'videoList'
      });

      const videos = Array.isArray(result.videos)
        ? result.videos
        : [];

      gallery.replaceChildren();

      if (!videos.length) {
        gallery.textContent =
          'No public videos have been uploaded yet.';
        return;
      }

      const groups = {};

      videos.forEach(video => {
        const name = video.eventName || 'Other Celebrations';

        if (!groups[name]) {
          groups[name] = [];
        }

        groups[name].push(video);
      });

      Object.entries(groups).forEach(([eventName, items]) => {
        const heading = document.createElement('h4');
        heading.textContent = eventName;
        heading.style.marginTop = '25px';
        gallery.appendChild(heading);

        items.forEach(video => {
          const card = document.createElement('div');
          card.style.margin = '18px 0';
          card.style.padding = '16px';
          card.style.border = '1px solid rgba(180,150,100,.3)';
          card.style.borderRadius = '12px';

          const filename = document.createElement('p');
          filename.textContent = video.fileName || 'Wedding video';
          filename.style.fontWeight = 'bold';

          const previewHost = document.createElement('div');
          previewHost.style.width = '100%';
          previewHost.style.marginTop = '12px';

          const previewButton = document.createElement('button');
          previewButton.className = 'gold-button';
          previewButton.textContent = 'PLAY 10-SECOND PREVIEW';

          previewButton.addEventListener('click', () => {
            previewButton.disabled = true;
            previewButton.textContent = 'Loading preview…';

            const frame = document.createElement('iframe');

            frame.width = '100%';
            frame.height = '240';
            frame.style.border = '0';
            frame.style.borderRadius = '8px';
            frame.allow = 'autoplay; encrypted-media';
            frame.allowFullscreen = true;
            frame.title = '10-second wedding video preview';

            let timerStarted = false;

            frame.addEventListener('load', () => {
              if (timerStarted) return;
              timerStarted = true;

              previewButton.textContent = 'Preview playing…';

              setTimeout(() => {
                frame.src = 'about:blank';
                frame.remove();

                const ended = document.createElement('p');
                ended.textContent =
                  '10-second preview ended. Download the full video below.';

                previewHost.replaceChildren(ended);
              }, 10000);
            });

            frame.src =
              'https://drive.google.com/file/d/' +
              encodeURIComponent(video.fileId) +
              '/preview?autoplay=1';

            previewHost.replaceChildren(frame);
          });

          const download = document.createElement('a');
          download.className = 'gold-button';
          download.textContent = 'DOWNLOAD FULL VIDEO';
          download.href = video.downloadUrl ||
            'https://drive.google.com/uc?export=download&id=' +
            encodeURIComponent(video.fileId);
          download.target = '_blank';
          download.rel = 'noopener noreferrer';
          download.style.display = 'inline-block';
          download.style.marginTop = '12px';
          download.style.textDecoration = 'none';

          card.appendChild(filename);
          card.appendChild(previewButton);
          card.appendChild(previewHost);
          card.appendChild(download);

          gallery.appendChild(card);
        });
      });

    } catch (error) {
      console.error('PUBLIC VIDEO GALLERY ERROR:', error);
      gallery.textContent =
        'Unable to load videos. Please refresh the page.';
    }
  }
  
function createVideoThumbnail(file) {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    const objectUrl = URL.createObjectURL(file);
    const canvas = document.createElement('canvas');
    let finished = false;

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
      video.removeAttribute('src');
      video.load();
    };

    const fail = (message) => {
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

      context.drawImage(video, 0, 0, width, height);

      const image = canvas.toDataURL('image/jpeg', 0.75);

      cleanup();

      resolve(image.split(',')[1]);
    };

    const timeout = setTimeout(() => {
      fail('Video thumbnail generation timed out.');
    }, 20000);

    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    video.addEventListener('error', () => {
      fail('This video format cannot generate a thumbnail.');
    });

    video.addEventListener('loadeddata', () => {
      if (video.duration > 1) {
        video.addEventListener('seeked', capture, {
          once: true
        });

        video.currentTime = 1;
      } else {
        capture();
      }
    }, { once: true });

    video.src = objectUrl;
    video.load();
  });
}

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
