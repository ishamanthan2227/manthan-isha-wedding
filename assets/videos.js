(() => {
  const cfg = window.WEDDING_CONFIG || {};
  const eventId =
    new URLSearchParams(location.search).get('event') || 'WEDDING';

  const MAX_VIDEO_SIZE = 500 * 1024 * 1024;
  const PREVIEW_SECONDS = 8;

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
  const uploadButton = uploadSection.querySelector('#wedding-video-upload');
  const status = uploadSection.querySelector('#wedding-video-status');
  const progress = uploadSection.querySelector('#wedding-video-progress');

  // Generate thumbnail for the already-uploaded Haldi video.
  const thumbnailButton = document.createElement('button');
  thumbnailButton.type = 'button';
  thumbnailButton.className = 'gold-button';
  thumbnailButton.textContent = 'GENERATE EXISTING HALDI THUMBNAIL';
  thumbnailButton.style.marginTop = '12px';

  uploadButton.insertAdjacentElement('afterend', thumbnailButton);

  thumbnailButton.addEventListener('click', async () => {
    const file = input.files && input.files[0];

    if (!file) {
      status.textContent = 'Please select the existing Haldi video.';
      return;
    }

    if (file.name !== 'IMG_20230101_171338.mp4') {
      status.textContent = 'Please select IMG_20230101_171338.mp4.';
      return;
    }

    thumbnailButton.disabled = true;
    status.textContent = 'Generating thumbnail…';

    try {
      const thumbnailBase64 = await createVideoThumbnail(file);

      await post({
        action: 'videoThumbnail',
        fileId: '1g5lxdSJysIE8rqfChkP-p7IfixmBVQgW',
        eventId: 'HALDI',
        thumbnailBase64
      });

      status.textContent = 'Haldi thumbnail saved successfully! ❤️';

      await loadPublicVideos();
  
    } catch (error) {
      console.error('THUMBNAIL ERROR:', error);
      status.textContent = 'Thumbnail failed: ' + error.message;

    } finally {
      thumbnailButton.disabled = false;
    }
  });
  // -----------------------------------------------------
  // PUBLIC VIDEO GALLERY
  // -----------------------------------------------------
  const gallerySection = document.createElement('section');
  gallerySection.className = 'rsvp-panel';
  gallerySection.style.marginTop = '30px';

  gallerySection.innerHTML = `
    <h3>Wedding Video Highlights</h3>
    <p class="body-copy">
      Hover over a video to watch a short, muted preview.
      On mobile, tap the thumbnail.
    </p>
    <div id="public-video-gallery">
      Loading wedding videos…
    </div>
  `;

  uploadSection.insertAdjacentElement('afterend', gallerySection);

  const gallery = gallerySection.querySelector('#public-video-gallery');

  loadPublicVideos();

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

      await uploadToDrive(session.uploadUrl, file, percent => {
        progress.value = percent;
        status.textContent = `Uploading video… ${percent}%`;
      });

      status.textContent = 'Verifying video in Google Drive…';

      // Apps Script locates and registers the uploaded video.
      const completion = await post({
        action: 'videoUploadComplete',
        eventId,
        uploadKey: session.uploadKey
      });

      if (!completion.fileId) {
        throw new Error(
          'Video was registered, but the server did not return its file ID. Check VIDEO_UPLOADS.'
        );
      }

      progress.value = 100;
      input.value = '';

      status.textContent = 'Video uploaded. Creating thumbnail…';

      try {
        // Capture a frame from the original local video.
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

      } catch (thumbnailError) {
        console.error('THUMBNAIL ERROR:', thumbnailError);

        status.textContent =
          'Video uploaded successfully, but thumbnail creation failed.';
      }

      // Refresh public gallery.
      await loadPublicVideos();

    } catch (error) {
      status.textContent = 'Upload failed: ' + error.message;
      console.error('WEDDING VIDEO UPLOAD ERROR:', error);

    } finally {
      uploadButton.disabled = false;
    }
  });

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

      // Group videos by wedding function.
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

          // Thumbnail and preview area.
          const media = document.createElement('div');

          media.style.position = 'relative';
          media.style.width = '100%';
          media.style.aspectRatio = '16 / 9';
          media.style.overflow = 'hidden';
          media.style.background =
            'linear-gradient(135deg,#51402e,#171513)';
          media.style.cursor = 'pointer';

          media.tabIndex = 0;
          media.setAttribute('role', 'button');
          media.setAttribute(
            'aria-label',
            `Play a short preview of ${video.fileName || eventName}`
          );

          // Thumbnail image.
          const thumbnail = document.createElement('img');

          thumbnail.alt =
            `Thumbnail for ${video.fileName || eventName}`;

          thumbnail.loading = 'lazy';
          thumbnail.style.position = 'absolute';
          thumbnail.style.inset = '0';
          thumbnail.style.width = '100%';
          thumbnail.style.height = '100%';
          thumbnail.style.objectFit = 'cover';
          thumbnail.style.display =
            video.thumbnailUrl ? 'block' : 'none';

          // Fallback when no thumbnail exists.
          const placeholder = document.createElement('div');

          placeholder.textContent = `▶  ${eventName}`;
          placeholder.style.position = 'absolute';
          placeholder.style.inset = '0';
          placeholder.style.display =
            video.thumbnailUrl ? 'none' : 'flex';
          placeholder.style.alignItems = 'center';
          placeholder.style.justifyContent = 'center';
          placeholder.style.padding = '12px';
          placeholder.style.color = '#fff';
          placeholder.style.textAlign = 'center';
          placeholder.style.fontSize = '14px';

          if (video.thumbnailUrl) {
            thumbnail.src = video.thumbnailUrl;
          }

          thumbnail.addEventListener('error', () => {
            thumbnail.style.display = 'none';
            placeholder.style.display = 'flex';
          });

          // Inline preview video.
          const preview = document.createElement('video');

          preview.muted = true;
          preview.defaultMuted = true;
          preview.playsInline = true;
          preview.preload = 'none';
          preview.controls = false;
          preview.disablePictureInPicture = true;

          preview.style.position = 'absolute';
          preview.style.inset = '0';
          preview.style.width = '100%';
          preview.style.height = '100%';
          preview.style.objectFit = 'cover';
          preview.style.display = 'none';

          // Hover instruction.
          const overlay = document.createElement('div');

          overlay.textContent = '▶  HOVER TO PREVIEW';
          overlay.style.position = 'absolute';
          overlay.style.left = '10px';
          overlay.style.bottom = '10px';
          overlay.style.padding = '7px 11px';
          overlay.style.borderRadius = '20px';
          overlay.style.background = 'rgba(0,0,0,.75)';
          overlay.style.color = '#fff';
          overlay.style.fontSize = '10px';
          overlay.style.letterSpacing = '1px';
          overlay.style.pointerEvents = 'none';

          media.append(
            thumbnail,
            placeholder,
            preview,
            overlay
          );

          // Filename and download link.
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
            `https://drive.google.com/uc?export=download&id=${encodeURIComponent(video.fileId)}`;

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

          let previewActive = false;
          let previewTimer = null;

          // Stop preview and restore thumbnail.
          const stopPreview = () => {
            if (!previewActive) return;

            previewActive = false;

            clearTimeout(previewTimer);
            previewTimer = null;

            preview.pause();
            preview.removeAttribute('src');
            preview.load();

            preview.style.display = 'none';

            thumbnail.style.display =
              video.thumbnailUrl ? 'block' : 'none';

            placeholder.style.display =
              video.thumbnailUrl ? 'none' : 'flex';

            overlay.style.display = 'block';
          };

          // Start muted inline preview.
          const startPreview = () => {
            if (previewActive || !video.fileId) return;

            previewActive = true;
            overlay.style.display = 'none';

            preview.src =
              `https://drive.google.com/uc?export=download&id=${encodeURIComponent(video.fileId)}`;

            preview.load();

            const playRequest = preview.play();

            if (
              playRequest &&
              typeof playRequest.catch === 'function'
            ) {
              playRequest.catch(error => {
                console.warn(
                  'Inline video preview could not start:',
                  error
                );

                stopPreview();
              });
            }
          };

          preview.addEventListener('playing', () => {
            if (!previewActive) return;

            thumbnail.style.display = 'none';
            placeholder.style.display = 'none';
            preview.style.display = 'block';

            // Stop after 8 seconds of actual playback.
            if (previewTimer === null) {
              previewTimer = setTimeout(
                stopPreview,
                PREVIEW_SECONDS * 1000
              );
            }
          });

          preview.addEventListener('error', () => {
            if (previewActive) {
              console.warn(
                'Google Drive could not stream this video inline.'
              );

              stopPreview();
            }
          });

          preview.addEventListener('ended', stopPreview);

          // Desktop hover.
          media.addEventListener('mouseenter', () => {
            if (
              window.matchMedia(
                '(hover: hover) and (pointer: fine)'
              ).matches
            ) {
              startPreview();
            }
          });

          media.addEventListener('mouseleave', stopPreview);

          // Mobile tap.
          media.addEventListener('click', () => {
            if (
              window.matchMedia(
                '(hover: none), (pointer: coarse)'
              ).matches
            ) {
              if (previewActive) {
                stopPreview();
              } else {
                startPreview();
              }
            }
          });

          // Keyboard accessibility.
          media.addEventListener('keydown', event => {
            if (
              event.key === 'Enter' ||
              event.key === ' '
            ) {
              event.preventDefault();

              if (previewActive) {
                stopPreview();
              } else {
                startPreview();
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
        if (
          xhr.status === 200 ||
          xhr.status === 201
        ) {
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
          response: xhr.responseText,
          readyState: xhr.readyState,
          allBytesSent
        });

        // Apps Script independently verifies the uploaded file.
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
