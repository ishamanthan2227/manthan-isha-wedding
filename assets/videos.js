
(() => {
  const cfg = window.WEDDING_CONFIG || {};
  const eventId =
    new URLSearchParams(location.search).get('event') || 'WEDDING';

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

  const input = uploadSection.querySelector('#wedding-video-file');
  const uploadButton =
    uploadSection.querySelector('#wedding-video-upload');
  const status = uploadSection.querySelector('#wedding-video-status');
  const progress =
    uploadSection.querySelector('#wedding-video-progress');

  // -----------------------------------------------------
  // PUBLIC VIDEO GALLERY
  // -----------------------------------------------------
  const gallerySection = document.createElement('section');
  gallerySection.className = 'rsvp-panel';
  gallerySection.style.marginTop = '30px';

  gallerySection.innerHTML = `
    <h3>Wedding Video Highlights</h3>
    <p class="body-copy">
      Watch and download memories from our celebrations.
    </p>
    <div id="public-video-gallery">
      Loading wedding videos…
    </div>
  `;

  uploadSection.insertAdjacentElement('afterend', gallerySection);

  const gallery =
    gallerySection.querySelector('#public-video-gallery');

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

    uploadButton.disabled = true;
    progress.style.display = 'block';
    progress.value = 0;

    try {
      status.textContent = 'Preparing video upload…';

      // Create secure Google Drive upload session.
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

      // Apps Script finds and registers the uploaded file.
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
          thumbnailBase64
        });

        status.textContent =
          'Video and thumbnail uploaded successfully! ❤️';

      } catch (thumbnailError) {
        console.error('THUMBNAIL ERROR:', thumbnailError);

        status.textContent =
          'Video uploaded successfully, but thumbnail creation failed.';
      }

      // Refresh gallery after upload.
      await loadPublicVideos();

    } catch (error) {
      status.textContent = 'Upload failed: ' + error.message;
      console.error('WEDDING VIDEO UPLOAD ERROR:', error);

    } finally {
      uploadButton.disabled = false;
    }
  });

  // -----------------------------------------------------
  // THUMBNAIL URL
  // -----------------------------------------------------
  function getThumbnailUrl(video) {
    const savedUrl = String(video.thumbnailUrl || '').trim();

    if (!savedUrl) return '';

    try {
      const parsed = new URL(savedUrl);

      const imageId =
        parsed.searchParams.get('id') ||
        parsed.searchParams.get('fileId');

      // Use the Drive thumbnail endpoint for saved Drive images.
      if (
        imageId &&
        parsed.hostname === 'drive.google.com'
      ) {
        return (
          'https://drive.google.com/thumbnail?id=' +
          encodeURIComponent(imageId) +
          '&sz=w1000'
        );
      }
    } catch (error) {
      console.warn('Could not normalize thumbnail URL:', error);
    }

    return savedUrl;
  }

  // -----------------------------------------------------
  // LOAD PUBLIC VIDEOS
  // -----------------------------------------------------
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

      // Group by wedding function.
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
        heading.style.margin = '28px 0 14px';

        gallery.appendChild(heading);

        const grid = document.createElement('div');

        grid.style.display = 'grid';
        grid.style.gridTemplateColumns =
          'repeat(auto-fit, minmax(230px, 1fr))';
        grid.style.gap = '18px';

        items.forEach(video => {
          const card = document.createElement('article');

          card.style.minWidth = '0';
          card.style.overflow = 'hidden';
          card.style.border =
            '1px solid rgba(180,150,100,.3)';
          card.style.borderRadius = '12px';
          card.style.background = '#171513';
          card.style.color = '#fff';

          // ---------------------------------------------
          // MEDIA AREA
          // ---------------------------------------------
          const media = document.createElement('div');

          media.style.position = 'relative';
          media.style.width = '100%';
          media.style.aspectRatio = '16 / 9';
          media.style.overflow = 'hidden';
          media.style.background = '#252019';

          // Thumbnail.
          const thumbnail = document.createElement('img');

          const thumbnailUrl = getThumbnailUrl(video);

          thumbnail.alt =
            `Thumbnail for ${video.fileName || eventName}`;

          thumbnail.loading = 'lazy';
          thumbnail.style.position = 'absolute';
          thumbnail.style.inset = '0';
          thumbnail.style.width = '100%';
          thumbnail.style.height = '100%';
          thumbnail.style.objectFit = 'cover';
          thumbnail.style.display =
            thumbnailUrl ? 'block' : 'none';

          if (thumbnailUrl) {
            thumbnail.src = thumbnailUrl;
          }

          // Fallback if thumbnail is unavailable.
          const placeholder = document.createElement('div');

          placeholder.textContent = eventName;
          placeholder.style.position = 'absolute';
          placeholder.style.inset = '0';
          placeholder.style.display =
            thumbnailUrl ? 'none' : 'flex';
          placeholder.style.alignItems = 'center';
          placeholder.style.justifyContent = 'center';
          placeholder.style.color = '#fff';
          placeholder.style.fontSize = '14px';

          thumbnail.addEventListener('error', () => {
            thumbnail.style.display = 'none';
            placeholder.style.display = 'flex';
          });

          // Embedded Google Drive player.
          const preview = document.createElement('iframe');

          preview.title =
            `Wedding video: ${video.fileName || eventName}`;

          preview.allow =
            'autoplay; encrypted-media; fullscreen';

          preview.allowFullscreen = true;
          preview.frameBorder = '0';

          preview.style.position = 'absolute';
          preview.style.inset = '0';
          preview.style.width = '100%';
          preview.style.height = '100%';
          preview.style.border = '0';
          preview.style.display = 'none';
          preview.style.zIndex = '2';

          // Central play button.
          const playButton = document.createElement('button');

          playButton.type = 'button';
          playButton.textContent = '▶';
          playButton.setAttribute('aria-label', 'Play video');

          playButton.style.position = 'absolute';
          playButton.style.left = '50%';
          playButton.style.top = '50%';
          playButton.style.transform =
            'translate(-50%, -50%)';
          playButton.style.width = '64px';
          playButton.style.height = '64px';
          playButton.style.borderRadius = '50%';
          playButton.style.border = '2px solid #fff';
          playButton.style.background = 'rgba(0,0,0,.72)';
          playButton.style.color = '#fff';
          playButton.style.fontSize = '25px';
          playButton.style.cursor = 'pointer';
          playButton.style.zIndex = '1';

          // Close player button.
          const closeButton = document.createElement('button');

          closeButton.type = 'button';
          closeButton.textContent = '×';
          closeButton.setAttribute(
            'aria-label',
            'Close video player'
          );

          closeButton.style.position = 'absolute';
          closeButton.style.top = '8px';
          closeButton.style.right = '8px';
          closeButton.style.width = '34px';
          closeButton.style.height = '34px';
          closeButton.style.border = '0';
          closeButton.style.borderRadius = '50%';
          closeButton.style.background = 'rgba(0,0,0,.8)';
          closeButton.style.color = '#fff';
          closeButton.style.fontSize = '23px';
          closeButton.style.cursor = 'pointer';
          closeButton.style.display = 'none';
          closeButton.style.zIndex = '3';

          media.append(
            thumbnail,
            placeholder,
            preview,
            playButton,
            closeButton
          );

          // ---------------------------------------------
          // VIDEO DETAILS
          // ---------------------------------------------
          const details = document.createElement('div');
          details.style.padding = '14px';

          const filename = document.createElement('p');

          filename.textContent =
            video.fileName || 'Wedding video';

          filename.style.fontWeight = '600';
          filename.style.fontSize = '13px';
          filename.style.margin = '0 0 12px';
          filename.style.overflowWrap = 'anywhere';

          const download = document.createElement('a');

          download.href = video.downloadUrl ||
            'https://drive.google.com/uc?export=download&id=' +
            encodeURIComponent(video.fileId);

          download.target = '_blank';
          download.rel = 'noopener noreferrer';
          download.textContent = '↓  DOWNLOAD FULL VIDEO';

          download.style.display = 'inline-block';
          download.style.color = '#dfc18c';
          download.style.fontSize = '12px';
          download.style.textDecoration = 'none';

          details.append(filename, download);
          card.append(media, details);
          grid.appendChild(card);

          // ---------------------------------------------
          // OPEN PLAYER IN SAME CARD
          // ---------------------------------------------
          let playerOpen = false;

          function closePlayer() {
            if (!playerOpen) return;

            playerOpen = false;

            preview.removeAttribute('src');
            preview.style.display = 'none';

            thumbnail.style.display =
              thumbnailUrl ? 'block' : 'none';

            placeholder.style.display =
              thumbnailUrl ? 'none' : 'flex';

            playButton.style.display = 'block';
            closeButton.style.display = 'none';
          }

          function openPlayer() {
            if (playerOpen || !video.fileId) return;

            playerOpen = true;

            thumbnail.style.display = 'none';
            placeholder.style.display = 'none';
            playButton.style.display = 'none';
            closeButton.style.display = 'block';

            preview.style.display = 'block';

            // Google Drive embedded player stays in this card.
            preview.src =
              'https://drive.google.com/file/d/' +
              encodeURIComponent(video.fileId) +
              '/preview?autoplay=1';
          }

          // Click the thumbnail or central play button.
          playButton.addEventListener('click', openPlayer);
          thumbnail.addEventListener('click', openPlayer);
          placeholder.addEventListener('click', openPlayer);

          closeButton.addEventListener('click', closePlayer);

          // Keyboard support.
          media.addEventListener('keydown', event => {
            if (
              event.key === 'Enter' ||
              event.key === ' '
            ) {
              event.preventDefault();

              if (playerOpen) {
                closePlayer();
              } else {
                openPlayer();
              }
            }
          });
        });

        gallery.appendChild(grid);
      });

    } catch (error) {
      console.error('PUBLIC VIDEO GALLERY ERROR:', error);

      gallery.textContent =
        'Unable to load videos. Please refresh the page.';
    }
  }

  // Load gallery.
  loadPublicVideos();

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
        fail('This video format cannot generate a thumbnail.');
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

        // Apps Script independently verifies the file.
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

      const timeout = setTimeout(() => {
        window.removeEventListener('message', handler);
        form.remove();

        reject(
          new Error('Server timeout. Please try again.')
        );
      }, 60000);

      const handler = event => {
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

        clearTimeout(timeout);
        window.removeEventListener('message', handler);
        form.remove();

        if (event.data.ok) {
          resolve(event.data);
        } else {
          reject(
            new Error(
              event.data.error || 'Server request failed.'
            )
          );
        }
      };

      window.addEventListener('message', handler);

      form.submit();
      form.remove();
    });
  }

})();
