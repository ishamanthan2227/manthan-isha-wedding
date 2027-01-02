
(() => {
  const cfg = window.WEDDING_CONFIG || {};
  const apiUrl = cfg.apiUrl;

  const input = document.getElementById('photo-files');
  const uploadButton = document.getElementById('upload');
  const status = document.getElementById('upload-status');
  const gallery = document.getElementById('gallery');
  const navigation = document.getElementById('event-navigation');

  if (!gallery || !navigation) return;

  let weddingEvents = [];
  let publicPhotos = [];
  let publicVideos = [];

  // -----------------------------------------------------
  // PHOTO SELECTION AND PREVIEW
  // -----------------------------------------------------

  let selectedPhotos = [];
  const previewObjectUrls = new Map();

  function getPreviewObjectUrl(file) {
    if (!previewObjectUrls.has(file)) {
      previewObjectUrls.set(file, URL.createObjectURL(file));
    }

    return previewObjectUrls.get(file);
  }

  function releasePreviewObjectUrl(file) {
    const url = previewObjectUrls.get(file);

    if (url) {
      URL.revokeObjectURL(url);
      previewObjectUrls.delete(file);
    }
  }

  const previewPanel = document.createElement('div');
  previewPanel.id = 'photo-preview-panel';
  previewPanel.style.display = 'none';
  previewPanel.style.margin = '20px 0';
  previewPanel.style.padding = '16px';
  previewPanel.style.border = '1px solid rgba(200,163,106,.35)';
  previewPanel.style.borderRadius = '12px';
  previewPanel.style.background = 'rgba(33,17,15,.65)';

  const previewHeading = document.createElement('h4');
  previewHeading.textContent = 'Selected photographs (0)';
  previewHeading.style.margin = '0 0 14px';

  const previewGrid = document.createElement('div');
  previewGrid.style.display = 'grid';
  previewGrid.style.gridTemplateColumns =
    'repeat(auto-fill, minmax(110px, 1fr))';
  previewGrid.style.gap = '10px';

  const previewActions = document.createElement('div');
  previewActions.style.display = 'flex';
  previewActions.style.flexWrap = 'wrap';
  previewActions.style.gap = '10px';
  previewActions.style.marginTop = '16px';

  const clearPhotosButton = document.createElement('button');
  clearPhotosButton.type = 'button';
  clearPhotosButton.textContent = 'CLEAR ALL';
  clearPhotosButton.className = 'gold-button';

  const confirmPhotosButton = document.createElement('button');
  confirmPhotosButton.type = 'button';
  confirmPhotosButton.textContent = 'CONFIRM UPLOAD';
  confirmPhotosButton.className = 'gold-button';

  // Photo upload progress display.
  const uploadProgressPanel = document.createElement('div');
  uploadProgressPanel.style.display = 'none';
  uploadProgressPanel.style.margin = '18px 0 4px';
  uploadProgressPanel.style.padding = '13px';
  uploadProgressPanel.style.border = '1px solid rgba(200,163,106,.28)';
  uploadProgressPanel.style.borderRadius = '10px';
  uploadProgressPanel.style.background = 'rgba(0,0,0,.18)';

  const uploadProgressLabel = document.createElement('p');
  uploadProgressLabel.style.margin = '0 0 9px';
  uploadProgressLabel.style.fontSize = '13px';
  uploadProgressLabel.style.color = '#e8d3a9';

  const uploadProgressTrack = document.createElement('div');
  uploadProgressTrack.style.width = '100%';
  uploadProgressTrack.style.height = '9px';
  uploadProgressTrack.style.overflow = 'hidden';
  uploadProgressTrack.style.borderRadius = '20px';
  uploadProgressTrack.style.background = 'rgba(232,211,169,.18)';

  const uploadProgressFill = document.createElement('div');
  uploadProgressFill.style.width = '0%';
  uploadProgressFill.style.height = '100%';
  uploadProgressFill.style.borderRadius = '20px';
  uploadProgressFill.style.background =
    'linear-gradient(90deg, #c8a36a, #e8d3a9)';
  uploadProgressFill.style.transition = 'width .2s ease';

  const progressAnimation = document.createElement('style');
  progressAnimation.textContent =
    '@keyframes photoUploadIndeterminate {' +
    '0%{transform:translateX(-110%)}' +
    '100%{transform:translateX(350%)}' +
    '}';

  uploadProgressTrack.appendChild(uploadProgressFill);
  uploadProgressPanel.append(
    uploadProgressLabel,
    uploadProgressTrack,
    progressAnimation
  );

  function setPhotoProgress(percent, message) {
    uploadProgressPanel.style.display = 'block';
    uploadProgressLabel.textContent = message;
    uploadProgressFill.style.animation = 'none';

    if (percent === null) {
      uploadProgressFill.style.width = '35%';
      uploadProgressFill.style.animation =
        'photoUploadIndeterminate 1.25s ease-in-out infinite';
    } else {
      uploadProgressFill.style.width =
        Math.max(0, Math.min(100, percent)) + '%';
    }
  }

  previewActions.append(clearPhotosButton, confirmPhotosButton);
  previewPanel.append(
    previewHeading,
    previewGrid,
    uploadProgressPanel,
    previewActions
  );

  if (input) {
    input.addEventListener('change', () => {
      selectedPhotos = [
        ...selectedPhotos,
        ...[...(input.files || [])]
      ];

      input.value = '';
      renderPhotoPreviews();
    });

    const inputLabel = input.closest('label');

    if (inputLabel) {
      inputLabel.insertAdjacentElement('afterend', previewPanel);
    }
  }

  function renderPhotoPreviews() {
    previewGrid.replaceChildren();

    previewHeading.textContent =
      `Selected photographs (${selectedPhotos.length})`;

    previewPanel.style.display =
      selectedPhotos.length ? 'block' : 'none';

    selectedPhotos.forEach((file, index) => {
      const card = document.createElement('div');
      card.style.position = 'relative';
      card.style.minWidth = '0';

      const image = document.createElement('img');
      const imageUrl = getPreviewObjectUrl(file);

      image.src = imageUrl;
      image.alt = file.name;
      image.title = file.name;
      image.style.width = '100%';
      image.style.aspectRatio = '1';
      image.style.objectFit = 'cover';
      image.style.borderRadius = '8px';
      image.style.cursor = 'pointer';

      image.addEventListener('click', () => {
        openSelectedPhoto(imageUrl, file.name);
      });

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.disabled = confirmPhotosButton.disabled;
      remove.setAttribute('aria-label', 'Remove ' + file.name);
      remove.style.position = 'absolute';
      remove.style.top = '5px';
      remove.style.right = '5px';
      remove.style.width = '28px';
      remove.style.height = '28px';
      remove.style.border = '0';
      remove.style.borderRadius = '50%';
      remove.style.background = '#e8d3a9';
      remove.style.color = '#21110f';
      remove.style.fontSize = '20px';
      remove.style.cursor = 'pointer';

      remove.addEventListener('click', () => {
        releasePreviewObjectUrl(file);
        selectedPhotos.splice(index, 1);
        renderPhotoPreviews();
      });

      const name = document.createElement('p');
      name.textContent = file.name;
      name.style.fontSize = '11px';
      name.style.overflowWrap = 'anywhere';
      name.style.margin = '5px 0';

      card.append(image, remove, name);
      previewGrid.appendChild(card);
    });
  }

  function openSelectedPhoto(src, name) {
    const overlay = document.createElement('div');

    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '100000';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'center';
    overlay.style.justifyContent = 'center';
    overlay.style.padding = '20px';
    overlay.style.background = 'rgba(0,0,0,.94)';

    const image = document.createElement('img');
    image.src = src;
    image.alt = name;
    image.style.maxWidth = '100%';
    image.style.maxHeight = '90vh';
    image.style.objectFit = 'contain';

    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = '×';
    close.style.position = 'absolute';
    close.style.top = '15px';
    close.style.right = '20px';
    close.style.width = '45px';
    close.style.height = '45px';
    close.style.border = '0';
    close.style.borderRadius = '50%';
    close.style.background = '#e8d3a9';
    close.style.color = '#21110f';
    close.style.fontSize = '30px';

    close.addEventListener('click', () => overlay.remove());

    overlay.addEventListener('click', event => {
      if (event.target === overlay) overlay.remove();
    });

    overlay.append(image, close);
    document.body.appendChild(overlay);
  }

  clearPhotosButton.addEventListener('click', () => {
    selectedPhotos.forEach(releasePreviewObjectUrl);
    selectedPhotos = [];
    renderPhotoPreviews();

    if (status) {
      status.textContent = 'Selection cleared.';
    }
  });

  function getPhotoMimeType(file) {
    const browserType = (file.type || '').toLowerCase();

    if (browserType.startsWith('image/')) {
      return browserType;
    }

    const extension = file.name
      .split('.')
      .pop()
      .toLowerCase();

    const extensionTypes = {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      heic: 'image/heic',
      heif: 'image/heif',
      gif: 'image/gif'
    };

    return extensionTypes[extension] || '';
  }

  // -----------------------------------------------------
  // SHARED EVENT SELECTOR FOR PHOTO AND VIDEO UPLOADS
  // -----------------------------------------------------

  const photoPanel = uploadButton?.closest('.rsvp-panel');

  const eventLabel = document.createElement('label');
  eventLabel.className = 'field';
  eventLabel.textContent = 'Choose wedding function';

  const eventSelect = document.createElement('select');
  eventSelect.id = 'upload-event';
  eventSelect.style.width = '100%';
  eventSelect.style.marginTop = '8px';

  eventLabel.appendChild(eventSelect);

  if (photoPanel && input) {
    const inputLabel = input.closest('label');

    if (inputLabel) {
      inputLabel.insertAdjacentElement('beforebegin', eventLabel);
    } else {
      photoPanel.insertBefore(eventLabel, photoPanel.firstChild);
    }
  }

  // -----------------------------------------------------
  // LOAD PUBLIC WEBSITE DATA
  // -----------------------------------------------------

  function loadPublicData() {
    return new Promise((resolve, reject) => {
      if (!apiUrl) {
        reject(new Error('Wedding service is not connected.'));
        return;
      }

      const callbackName =
        'weddingPublicCallback_' +
        Date.now() +
        '_' +
        Math.floor(Math.random() * 10000);

      const script = document.createElement('script');

      const cleanup = () => {
        delete window[callbackName];
        script.remove();
      };

      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error('Could not load wedding gallery data.'));
      }, 30000);

      window[callbackName] = data => {
        clearTimeout(timeout);
        cleanup();

        if (!data || !data.ok) {
          reject(new Error('Invalid gallery response.'));
          return;
        }

        resolve(data);
      };

      script.onerror = () => {
        clearTimeout(timeout);
        cleanup();
        reject(new Error('Could not connect to the wedding gallery.'));
      };

      script.src =
        apiUrl +
        '?action=public&callback=' +
        encodeURIComponent(callbackName) +
        '&_=' +
        Date.now();

      document.body.appendChild(script);
    });
  }


  // -----------------------------------------------------
  // LOAD PUBLIC VIDEOS - JSONP GET
  // -----------------------------------------------------

  function loadPublicVideos() {
    return new Promise((resolve, reject) => {
      if (!apiUrl) {
        reject(new Error('Wedding video service is not connected.'));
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
        if (
          !data ||
          data.ok !== true ||
          !Array.isArray(data.videos)
        ) {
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

      const separator = apiUrl.includes('?') ? '&' : '?';

      script.src =
        apiUrl +
        separator +
        'action=videoList' +
        '&callback=' + encodeURIComponent(callbackName) +
        '&_=' + Date.now();

      document.head.appendChild(script);
    });
  }


  // -----------------------------------------------------
  // EVENT SELECTOR
  // -----------------------------------------------------

  function populateEventSelector() {
    const previousValue = eventSelect.value;

    eventSelect.replaceChildren();

    weddingEvents.forEach(event => {
      const option = document.createElement('option');

      option.value = event.event_id;
      option.textContent = event.event_name;

      eventSelect.appendChild(option);
    });

    const requestedEvent =
      new URLSearchParams(location.search).get('event');

    if (
      previousValue &&
      weddingEvents.some(e => e.event_id === previousValue)
    ) {
      eventSelect.value = previousValue;

    } else if (
      requestedEvent &&
      weddingEvents.some(e => e.event_id === requestedEvent)
    ) {
      eventSelect.value = requestedEvent;

    } else if (weddingEvents.length) {
      eventSelect.value = weddingEvents[0].event_id;
    }
  }

  // -----------------------------------------------------
  // EVENT NAVIGATION
  // -----------------------------------------------------

  function renderEventNavigation() {
    navigation.replaceChildren();

    const heading = document.createElement('p');
    heading.className = 'eyebrow';
    heading.textContent = 'EXPLORE OUR CELEBRATIONS';

    navigation.appendChild(heading);

    const links = document.createElement('div');

    links.style.display = 'flex';
    links.style.flexWrap = 'wrap';
    links.style.gap = '10px';
    links.style.margin = '18px 0 40px';

    weddingEvents.forEach(event => {
      const link = document.createElement('a');

      link.href = '#event-' + event.event_id;
      link.textContent = event.event_name;

      link.style.display = 'inline-block';
      link.style.padding = '9px 15px';
      link.style.border = '1px solid rgba(200,163,106,.45)';
      link.style.borderRadius = '30px';
      link.style.color = '#e8d3a9';
      link.style.fontSize = '13px';
      link.style.textDecoration = 'none';

      links.appendChild(link);
    });

    navigation.appendChild(links);
  }

  // -----------------------------------------------------
  // COMPLETE WEDDING TIMELINE
  // -----------------------------------------------------

  function renderGallery() {
    gallery.replaceChildren();

    if (!weddingEvents.length) {
      gallery.textContent = 'No wedding functions are available.';
      return;
    }

    weddingEvents.forEach(event => {
      const section = document.createElement('section');

      section.id = 'event-' + event.event_id;
      section.style.padding = '35px 0';
      section.style.scrollMarginTop = '110px';

      // Event heading.
      const heading = document.createElement('h3');

      heading.textContent = event.event_name;
      heading.style.fontSize = 'clamp(26px, 4vw, 36px)';
      heading.style.margin = '0 0 8px';
      heading.style.color = '#e8d3a9';

      section.appendChild(heading);

      const date = document.createElement('p');

      date.textContent = [
        event.event_date,
        event.event_time
      ].filter(Boolean).join(' · ');

      date.className = 'tiny';
      date.style.marginBottom = '25px';

      section.appendChild(date);

      // Photos first.
      const photos = publicPhotos.filter(photo =>
        String(photo.event_id) === String(event.event_id)
      );

      const photoHeading = document.createElement('h4');
      photoHeading.textContent = 'Photographs';
      photoHeading.style.margin = '20px 0 15px';

      section.appendChild(photoHeading);

      if (photos.length) {
        const photoGrid = document.createElement('div');

        photoGrid.style.display = 'grid';
        photoGrid.style.gridTemplateColumns =
          'repeat(auto-fill, minmax(min(100%, 220px), 1fr))';
        photoGrid.style.gap = '12px';

        photos.forEach(photo => {
          photoGrid.appendChild(createPhotoCard(photo));
        });

        section.appendChild(photoGrid);

      } else {
        section.appendChild(
          createEmptyMessage('No photographs uploaded yet.')
        );
      }

      // Videos underneath photographs.
      const videos = publicVideos.filter(video =>
        String(video.eventId) === String(event.event_id)
      );

      const videoHeading = document.createElement('h4');
      videoHeading.textContent = 'Videos';
      videoHeading.style.margin = '35px 0 15px';

      section.appendChild(videoHeading);

      if (videos.length) {
        const videoGrid = document.createElement('div');

        videoGrid.style.display = 'grid';
        videoGrid.style.gridTemplateColumns =
          'repeat(auto-fill, minmax(min(100%, 260px), 1fr))';
        videoGrid.style.gap = '18px';

        videos.forEach(video => {
          videoGrid.appendChild(createVideoCard(video));
        });

        section.appendChild(videoGrid);

      } else {
        section.appendChild(
          createEmptyMessage('No videos uploaded yet.')
        );
      }

      gallery.appendChild(section);

      const divider = document.createElement('div');

      divider.style.height = '1px';
      divider.style.margin = '10px 0';
      divider.style.background =
        'linear-gradient(to right, transparent, rgba(200,163,106,.5), transparent)';

      gallery.appendChild(divider);
    });
  }

  // -----------------------------------------------------
  // EMPTY SECTION MESSAGE
  // -----------------------------------------------------

  function createEmptyMessage(message) {
    const element = document.createElement('p');

    element.textContent = message;
    element.className = 'tiny';
    element.style.padding = '12px 0';
    element.style.opacity = '.7';

    return element;
  }

  // -----------------------------------------------------
  // PHOTO CARD
  // -----------------------------------------------------

  function createPhotoCard(photo) {
    const card = document.createElement('button');

    card.type = 'button';
    card.style.display = 'block';
    card.style.width = '100%';
    card.style.padding = '0';
    card.style.border = '1px solid rgba(200,163,106,.3)';
    card.style.borderRadius = '12px';
    card.style.overflow = 'hidden';
    card.style.background = '#21110f';
    card.style.cursor = 'pointer';

    const image = document.createElement('img');

    image.src =
      'https://drive.google.com/thumbnail?id=' +
      encodeURIComponent(photo.file_id) +
      '&sz=w1000';

    image.alt = photo.file_name || 'Wedding photograph';
    image.loading = 'lazy';

    image.style.display = 'block';
    image.style.width = '100%';
    image.style.aspectRatio = '4 / 3';
    image.style.objectFit = 'cover';

    image.addEventListener('error', () => {
      image.style.display = 'none';

      const message = document.createElement('span');
      message.textContent = 'Photo preview unavailable';
      message.style.display = 'block';
      message.style.padding = '35px 10px';
      message.style.color = '#e8d3a9';

      card.appendChild(message);
    });

    card.appendChild(image);

    card.addEventListener('click', () => {
      openPhotoViewer(photo);
    });

    return card;
  }

  // -----------------------------------------------------
  // ENLARGED PHOTO VIEWER
  // -----------------------------------------------------

  function openPhotoViewer(photo) {
    const overlay = document.createElement('div');

    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '99999';
    overlay.style.display = 'flex';
    overlay.style.alignItems = 'center';
    overlay.style.justifyContent = 'center';
    overlay.style.padding = '20px';
    overlay.style.background = 'rgba(0,0,0,.94)';

    const image = document.createElement('img');

    image.src =
      'https://drive.google.com/thumbnail?id=' +
      encodeURIComponent(photo.file_id) +
      '&sz=w2000';

    image.alt = photo.file_name || 'Wedding photograph';

    image.style.maxWidth = '100%';
    image.style.maxHeight = '90vh';
    image.style.objectFit = 'contain';

    const close = document.createElement('button');

    close.type = 'button';
    close.textContent = '×';
    close.setAttribute('aria-label', 'Close photograph');

    close.style.position = 'absolute';
    close.style.top = '15px';
    close.style.right = '20px';
    close.style.width = '45px';
    close.style.height = '45px';
    close.style.border = '0';
    close.style.borderRadius = '50%';
    close.style.background = '#e8d3a9';
    close.style.color = '#21110f';
    close.style.fontSize = '30px';
    close.style.cursor = 'pointer';

    close.addEventListener('click', closeViewerAndCleanup);

    overlay.addEventListener('click', event => {
      if (event.target === overlay) {
        closeViewerAndCleanup();
      }
    });

    const keyboardHandler = event => {
      if (event.key === 'Escape') {
        closeViewerAndCleanup();
      }
    };

    const closeViewerAndCleanup = () => {
      document.removeEventListener('keydown', keyboardHandler);
      overlay.remove();
    };

    overlay.append(image, close);
    document.body.appendChild(overlay);

    document.addEventListener('keydown', keyboardHandler, {
      once: true
    });
  }

  // -----------------------------------------------------
  // VIDEO THUMBNAIL URL
  // -----------------------------------------------------

  function getThumbnailUrl(video) {
    const savedUrl = String(video.thumbnailUrl || '').trim();

    if (!savedUrl) return '';

    try {
      const parsed = new URL(savedUrl);

      const imageId =
        parsed.searchParams.get('id') ||
        parsed.searchParams.get('fileId');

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
      console.warn('Could not read thumbnail URL:', error);
    }

    return savedUrl;
  }

  // -----------------------------------------------------
  // VIDEO CARD - INLINE PLAYBACK, NO DOWNLOAD LINK
  // -----------------------------------------------------

  function createVideoCard(video) {
    const card = document.createElement('article');

    card.style.minWidth = '0';
    card.style.overflow = 'hidden';
    card.style.border = '1px solid rgba(200,163,106,.3)';
    card.style.borderRadius = '12px';
    card.style.background = '#21110f';

    const media = document.createElement('div');

    media.style.position = 'relative';
    media.style.width = '100%';
    media.style.aspectRatio = 'auto';
    media.style.minHeight = '220px';
    media.style.overflow = 'visible';
    media.style.background = '#100b0a';

    const thumbnailUrl = getThumbnailUrl(video);

    const thumbnail = document.createElement('img');

    thumbnail.alt = 'Wedding video preview';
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

    const play = document.createElement('button');

    play.type = 'button';
    play.textContent = '▶';
    play.setAttribute('aria-label', 'Play wedding video');

    play.style.position = 'absolute';
    play.style.left = '50%';
    play.style.top = '50%';
    play.style.transform = 'translate(-50%, -50%)';
    play.style.width = '62px';
    play.style.height = '62px';
    play.style.borderRadius = '50%';
    play.style.border = '2px solid white';
    play.style.background = 'rgba(0,0,0,.75)';
    play.style.color = 'white';
    play.style.fontSize = '25px';
    play.style.cursor = 'pointer';

    const player = document.createElement('iframe');

    player.title = video.fileName || 'Wedding video';
    player.allow = 'autoplay; encrypted-media; fullscreen';
    player.allowFullscreen = true;

    player.style.position = 'relative';
    player.style.display = 'none';
    player.style.width = '100%';
    player.style.height = 'auto';
    player.style.aspectRatio = '16 / 9';
    player.style.minHeight = '220px';
    player.style.border = '0';
    player.style.background = '#100b0a';
    
    const openPlayer = () => {
      if (!video.fileId) return;

      thumbnail.style.display = 'none';
      play.style.display = 'none';
      player.style.display = 'block';

      player.src =
        video.previewUrl ||
        'https://drive.google.com/file/d/' +
        encodeURIComponent(video.fileId) +
        '/preview';
    };

    play.addEventListener('click', openPlayer);
    thumbnail.addEventListener('click', openPlayer);

    media.append(thumbnail, player, play);

    const details = document.createElement('p');

    details.textContent = video.fileName || 'Wedding video';
    details.style.padding = '12px';
    details.style.margin = '0';
    details.style.color = '#e8d3a9';
    details.style.fontSize = '13px';
    details.style.overflowWrap = 'anywhere';

    card.append(media, details);

    return card;
  }

  // -----------------------------------------------------
  // PHOTO UPLOAD - CONFIRMATION AND EXISTING APPS SCRIPT
  // -----------------------------------------------------

  if (uploadButton) {
    uploadButton.style.display = 'none';
  }

  confirmPhotosButton.addEventListener('click', async () => {
    if (!selectedPhotos.length) {
      status.textContent = 'Choose at least one photo first.';
      return;
    }

    if (!eventSelect.value) {
      status.textContent = 'Please choose a wedding function.';
      return;
    }

    if (!apiUrl) {
      status.textContent = 'Photo service is not connected yet.';
      return;
    }

    const total = selectedPhotos.length;
    const eventId = eventSelect.value;
    let uploaded = 0;
    let failed = 0;

    confirmPhotosButton.disabled = true;
    clearPhotosButton.disabled = true;
    input.disabled = true;
    eventSelect.disabled = true;
    renderPhotoPreviews();

    setPhotoProgress(0, `Starting upload: 0 of ${total} photos completed`);

    try {
      while (selectedPhotos.length) {
        const file = selectedPhotos[0];
        const mimeType = getPhotoMimeType(file);
        const allowedImageTypes = [
          'image/jpeg', 'image/png', 'image/webp',
          'image/heic', 'image/heif', 'image/gif'
        ];

        if (!allowedImageTypes.includes(mimeType)) {
          failed++;
          releasePreviewObjectUrl(file);
          selectedPhotos.shift();
          renderPhotoPreviews();
          continue;
        }

        const currentNumber = uploaded + failed + 1;
        status.textContent = `Preparing photo ${currentNumber} of ${total}: ${file.name}`;
        setPhotoProgress(0, `Photo ${currentNumber}/${total}: 0%`);

        // Ask Apps Script to create a resumable Drive upload session.
        const session = await post({
          action: 'photoUploadStart',
          eventId,
          fileName: file.name,
          mimeType,
          fileSize: file.size
        });

        if (!session.uploadUrl || !session.uploadKey) {
          throw new Error('Photo upload session was not created.');
        }

        status.textContent = `Uploading photo ${currentNumber} of ${total}: ${file.name}`;

        // Transfer the original file directly to Google Drive and report real progress.
        await uploadPhotoToDrive(session.uploadUrl, file, percent => {
          setPhotoProgress(
            percent,
            `Photo ${currentNumber}/${total}: ${percent}%`
          );
          status.textContent = `Photo ${currentNumber}/${total}: ${percent}% · ${file.name}`;
        });

        // Confirm the completed Drive upload and register it in UPLOADS.
        setPhotoProgress(
          null,
          `Photo ${currentNumber}/${total}: transfer complete · verifying with Google Drive`
        );
        status.textContent = `Verifying photo ${currentNumber} of ${total} with Google Drive...`;

        const completion = await post({
          action: 'photoUploadComplete',
          eventId,
          uploadKey: session.uploadKey
        });

        if (!completion.fileId) {
          throw new Error('Photo registration failed.');
        }

        uploaded++;
        releasePreviewObjectUrl(file);
        selectedPhotos.shift();
        renderPhotoPreviews();

        status.textContent = `Uploaded ${uploaded} of ${total} photos.`;
        setPhotoProgress(
          100,
          `Photo ${uploaded + failed}/${total}: 100% · saved`
        );
      }

      if (failed) {
        status.textContent = `${uploaded} uploaded successfully. ${failed} invalid files skipped.`;
      } else {
        status.textContent = `All ${uploaded} photos uploaded successfully. Thank you! ❤️`;
      }

      setPhotoProgress(100, `Upload complete · ${uploaded} of ${total} photos saved`);
      await loadWeddingGallery();

    } catch (error) {
      console.error('PHOTO UPLOAD ERROR:', error);
      status.textContent = `Upload stopped: ${error.message}. ${uploaded} uploaded; remaining photos are still selected.`;
      setPhotoProgress(null, `Upload paused · ${uploaded} of ${total} photos saved · ${error.message}`);

    } finally {
      confirmPhotosButton.disabled = false;
      clearPhotosButton.disabled = false;
      input.disabled = false;
      eventSelect.disabled = false;
      renderPhotoPreviews();
    }
  });

  // -----------------------------------------------------
  // DIRECT RESUMABLE PHOTO UPLOAD TO GOOGLE DRIVE
  // -----------------------------------------------------

  function uploadPhotoToDrive(uploadUrl, file, onProgress) {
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
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(percent);
        if (event.loaded >= file.size) allBytesSent = true;
      };

      xhr.upload.onload = () => { allBytesSent = true; };

      xhr.onload = () => {
        if (xhr.status === 200 || xhr.status === 201) {
          onProgress(100);
          finish(resolve, true);
        } else {
          finish(reject, new Error(`Google Drive photo upload error (${xhr.status}).`));
        }
      };

      xhr.onerror = () => {
        console.warn('Google Drive photo response could not be read:', {
          status: xhr.status,
          readyState: xhr.readyState,
          allBytesSent
        });
        if (allBytesSent) {
          // The full file may have reached Drive despite a CORS response error.
          // Let Apps Script verify the uploaded file before registering it.
          onProgress(100);
          finish(resolve, true);
        } else {
          finish(reject, new Error('Photo transfer was interrupted before all bytes were sent.'));
        }
      };

      xhr.onabort = () => {
        finish(reject, new Error('Photo upload was cancelled.'));
      };

      xhr.send(file);
    });
  }

  // -----------------------------------------------------
  // APPS SCRIPT POST REQUEST
  // -----------------------------------------------------

  function post(data) {
    return new Promise((resolve, reject) => {
      const frame =
        document.getElementById('gallery-api-frame') ||
        (() => {
          const iframe = document.createElement('iframe');

          iframe.id = 'gallery-api-frame';
          iframe.name = 'gallery-api-frame';
          iframe.hidden = true;

          document.body.appendChild(iframe);

          return iframe;
        })();

      // Match this response to this exact request. Apps Script may post
      // its message from a nested frame, so event.source is not reliable.
      const requestId =
        'photo_' +
        Date.now() +
        '_' +
        Math.random().toString(36).slice(2);

      const form = document.createElement('form');

      form.method = 'POST';
      form.action = apiUrl;
      form.target = frame.name;

      const field = document.createElement('input');

      field.type = 'hidden';
      field.name = 'payload';
      field.value = JSON.stringify({
        ...data,
        requestId
      });

      form.appendChild(field);
      document.body.appendChild(form);

      let settled = false;

      const cleanup = () => {
        clearTimeout(timer);
        window.removeEventListener('message', handler);
        form.remove();
      };

      const finish = (callback, value) => {
        if (settled) return;

        settled = true;
        cleanup();
        callback(value);
      };

      const handler = event => {
        const response = event.data;

        if (
          !response ||
          typeof response !== 'object' ||
          typeof response.ok !== 'boolean' ||
          response.requestId !== requestId
        ) return;

        if (response.ok) {
          finish(resolve, response);
        } else {
          finish(
            reject,
            new Error(response.error || 'Server request failed.')
          );
        }
      };

      const timer = setTimeout(() => {
        finish(
          reject,
          new Error('Server timeout. Please try again.')
        );
      }, 120000);

      window.addEventListener('message', handler);

      try {
        form.submit();
      } catch (error) {
        finish(reject, error);
      }
    });
  }

  // -----------------------------------------------------
  // START GALLERY - PHOTOS FIRST, VIDEOS IN BACKGROUND
  // -----------------------------------------------------

  async function loadWeddingGallery() {
    gallery.textContent = 'Loading wedding memories…';

    try {
      // First load essential event and photo data.
      const data = await loadPublicData();

      weddingEvents = Array.isArray(data.events)
        ? data.events
        : [];

      publicPhotos = Array.isArray(data.photos)
        ? data.photos
        : [];

      // Display events, navigation and photographs immediately.
      populateEventSelector();
      renderEventNavigation();
      renderGallery();

      // Load videos separately in the background.
      // A slow or failed video request will not block photographs.
      loadPublicVideos()
        .then(videos => {
          publicVideos = videos;

          // Refresh gallery to display videos when ready.
          renderGallery();
        })
        .catch(error => {
          publicVideos = [];

          console.error(
            'WEDDING VIDEO LOADING ERROR:',
            error
          );
        });

    } catch (error) {
      console.error('WEDDING GALLERY ERROR:', error);

      gallery.textContent =
        'Unable to load wedding memories. Please refresh the page.';
    }
  }

  // Allow the video uploader to refresh this gallery.
  window.loadWeddingGallery = loadWeddingGallery;

  // Start loading the gallery when the page opens.
  loadWeddingGallery();

})();
