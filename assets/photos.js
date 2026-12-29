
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
  // LOAD PUBLIC VIDEOS
  // -----------------------------------------------------
  function loadPublicVideos() {
    return post({
      action: 'videoList'
    }).then(result => {
      return Array.isArray(result.videos) ? result.videos : [];
    });
  }

  // -----------------------------------------------------
  // REFRESH BOTH GALLERIES
  // -----------------------------------------------------
  async function loadWeddingGallery() {
    gallery.textContent = 'Loading wedding memories…';

    try {
      const results = await Promise.all([
        loadPublicData(),
        loadPublicVideos()
      ]);

      const data = results[0];

      weddingEvents = Array.isArray(data.events)
        ? data.events
        : [];

      publicPhotos = Array.isArray(data.photos)
        ? data.photos
        : [];

      publicVideos = results[1];

      populateEventSelector();
      renderEventNavigation();
      renderGallery();

    } catch (error) {
      console.error('WEDDING GALLERY ERROR:', error);

      gallery.textContent =
        'Unable to load wedding memories. Please refresh the page.';
    }
  }

  // Allow the video uploader to refresh this gallery.
  window.loadWeddingGallery = loadWeddingGallery;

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
      photo.drive_url ||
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
      photo.drive_url ||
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

    const closeViewer = () => overlay.remove();

    close.addEventListener('click', closeViewer);

    overlay.addEventListener('click', event => {
      if (event.target === overlay) closeViewer();
    });

    const keyboardHandler = event => {
      if (event.key === 'Escape') {
        closeViewer();
      }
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
    media.style.aspectRatio = '16 / 9';
    media.style.overflow = 'hidden';
    media.style.background = '#252019';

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

    player.style.position = 'absolute';
    player.style.inset = '0';
    player.style.width = '100%';
    player.style.height = '100%';
    player.style.border = '0';
    player.style.display = 'none';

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
  // PHOTO UPLOAD - EXISTING APPS SCRIPT PROCESS
  // -----------------------------------------------------
  uploadButton?.addEventListener('click', async () => {
    const files = [...(input?.files || [])];

    if (!files.length) {
      status.textContent = 'Choose at least one photo first.';
      return;
    }

    if (!eventSelect.value) {
      status.textContent = 'Please choose a wedding function.';
      return;
    }

    if (!apiUrl) {
      status.textContent =
        'Photo service is not connected yet. Please try again later.';
      return;
    }

    const eventId = eventSelect.value;

    uploadButton.disabled = true;

    let uploaded = 0;
    let failed = 0;

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        if (!file.type.startsWith('image/')) {
          failed++;
          continue;
        }

        status.textContent =
          `Preparing ${i + 1} of ${files.length}: ${file.name}`;

        const base64 = await new Promise((resolve, reject) => {
          const reader = new FileReader();

          reader.onload = () =>
            resolve(String(reader.result).split(',')[1]);

          reader.onerror = () =>
            reject(new Error('Could not read ' + file.name));

          reader.readAsDataURL(file);
        });

        await post({
          action: 'photo',
          eventId,
          fileName: file.name,
          mimeType: file.type,
          base64
        });

        uploaded++;

        status.textContent =
          `Uploaded ${uploaded} of ${files.length} photos.`;
      }

      input.value = '';

      if (failed) {
        status.textContent =
          `${uploaded} uploaded successfully. ${failed} skipped.`;
      } else {
        status.textContent =
          'Your photos have been uploaded. Thank you! ❤️';
      }

      await loadWeddingGallery();

    } catch (error) {
      status.textContent =
        `Upload stopped: ${error.message}. ${uploaded} uploaded successfully.`;

    } finally {
      uploadButton.disabled = false;
    }
  });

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

      const form = document.createElement('form');

      form.method = 'POST';
      form.action = apiUrl;
      form.target = frame.name;

      const field = document.createElement('input');

      field.type = 'hidden';
      field.name = 'payload';
      field.value = JSON.stringify(data);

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
          typeof response.ok !== 'boolean'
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
  // START GALLERY
  // -----------------------------------------------------
  loadWeddingGallery();

})();
