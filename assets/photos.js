
const cfg = window.WEDDING_CONFIG || {};

const eventId =
  new URLSearchParams(location.search).get('event') || 'WEDDING';

const title =
  eventId.charAt(0) + eventId.slice(1).toLowerCase();

document.getElementById('album-title').innerHTML =
  `${title}<br><em>Photo Corner</em>`;

const input = document.getElementById('photo-files');
const status = document.getElementById('upload-status');

document.getElementById('upload').addEventListener('click', async () => {
  const files = [...input.files];

  if (!files.length) {
    status.textContent = 'Choose at least one photo first.';
    return;
  }

  if (!cfg.apiUrl) {
    status.textContent =
      'Photo service is not connected yet. Please try again later.';
    return;
  }

  const uploadButton = document.getElementById('upload');
  uploadButton.disabled = true;

  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      if (!file.type.startsWith('image/')) {
        status.textContent = `Skipped ${file.name}: not an image.`;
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

      status.textContent =
        `Uploaded ${i + 1} of ${files.length} original photos.`;
    }

    status.textContent =
      'Your photos have been uploaded. Thank you! ❤️';

    input.value = '';

  } catch (error) {
    status.textContent = `Upload stopped: ${error.message}`;

  } finally {
    uploadButton.disabled = false;
  }
});


function post(data) {
  const frame = document.getElementById('api-frame') ||
    (() => {
      const iframe = document.createElement('iframe');
      iframe.id = 'api-frame';
      iframe.name = 'api-frame';
      iframe.hidden = true;
      document.body.appendChild(iframe);
      return iframe;
    })();

  const form = document.createElement('form');
  form.method = 'POST';
  form.action = cfg.apiUrl;
  form.target = 'api-frame';

  const field = document.createElement('input');
  field.type = 'hidden';
  field.name = 'payload';
  field.value = JSON.stringify(data);

  form.appendChild(field);
  document.body.appendChild(form);

  return new Promise((resolve, reject) => {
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

    const handler = (event) => {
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
          new Error(response.error || 'Upload failed.')
        );
      }
    };

    const timer = setTimeout(() => {
      finish(
        reject,
        new Error(
          'Server timeout. Check the UPLOADS sheet before retrying.'
        )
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
