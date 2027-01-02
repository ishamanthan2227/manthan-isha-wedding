const cfg = window.WEDDING_CONFIG || {};
const qs = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const inviteCode = (qs.get('g') || qs.get('guest') || '').trim();

document.querySelector('.menu-toggle')?.addEventListener('click', () => {
  document.querySelector('.topbar nav')?.classList.toggle('open');
});
document.querySelectorAll('.topbar nav a').forEach(a => a.addEventListener('click', () => {
  document.querySelector('.topbar nav')?.classList.remove('open');
}));

function safe(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
}
function sceneFor(id) {
  const scenes = {
    HALDI:'<div class="event-scene scene-haldi"><i></i><i></i><i></i><span>✿</span></div>',
    GARBA:'<div class="event-scene scene-garba"><i></i><i></i><i></i><span>✦</span></div>',
    SATAK:'<div class="event-scene scene-satak"><span>❋</span><i></i><i></i></div>',
    BARAAT:'<div class="event-scene scene-baraat"><span class="procession">✦　✦　✦　✦</span><i></i></div>',
    WEDDING:'<div class="event-scene scene-wedding"><span class="hand hand-left"></span><span class="hand hand-right"></span><i>✧</i></div>'
  };
  return scenes[String(id || '').toUpperCase()] || '<div class="event-scene scene-default">✧</div>';
}


function renderEvent(event, index, personal) {
  const id = String(event.event_id || '').toUpperCase();
  const title = safe(event.event_name || id);
  const date = safe(event.event_date || 'A celebration with our families.');
  const time = event.event_time ? ' · ' + safe(event.event_time) : '';

  const venue = event.venue
    ? '<p class="event-venue">' + safe(event.venue) + '</p>'
    : '';

  const descriptions = {
    GANESH_STHAPANA: 'Beginning our celebrations with blessings.',
    HALDI: 'A little sunshine, a little laughter.',
    MANDAP_MUHURAT: 'Preparing the sacred space for our union.',
    GARBA: 'Music, lights and dancing hearts.',
    GRAH_SHANTI: 'Seeking blessings for our new beginning.',
    SWA_RUCHI_BHOJAN: 'A meal shared with family and loved ones.',
    BARAAT: 'Let the wedding procession begin.',
    WEDDING: 'The beginning of our forever together.'
  };

  const images = {
    GANESH_STHAPANA: 'ganesh-sthapana.png',
    HALDI: 'haldi.png',
    MANDAP_MUHURAT: 'mandap-muhurat.png',
    GARBA: 'raas-garba.png',
    GRAH_SHANTI: 'grah-shanti.png',
    SWA_RUCHI_BHOJAN: 'swa-ruchi-bhojan.png',
    BARAAT: 'jaan-prasthan.png',
    WEDDING: 'hasta-melap.png'
  };

  const description = descriptions[id] || '';
  const image = images[id]
    ? '<div class="event-art"><img src="assets/events/' +
      images[id] + '" alt="' + title + '" loading="lazy"></div>'
    : '';

  return '<article class="event-card reveal-on-scroll is-visible">' +
    image +
    '<h3>' + title + '</h3>' +
    '<p class="event-description">' + description + '</p>' +
    '<p>' + date + time + '</p>' +
    venue +
    '</article>';
}


async function loadPersonalInvitation() {
  if (!inviteCode) return;
  document.body.classList.add('guest-view');
  if (!cfg.apiUrl) { showInvitationError('The invitation service is temporarily unavailable. Please contact the hosts.'); return; }
  try {
    const data = await apiGet('guest', { code: inviteCode });
    if (!data.guest) throw new Error('We could not find this invitation. Please contact the hosts.');
    const guest = data.guest;
    const events = data.events || [];
    const family = guest.family_name || guest.contact_name || 'dear family';
    const greeting = $('hero-greeting');
    if (greeting) {
      greeting.hidden = false;
      greeting.textContent = 'A warm welcome to the ' + family + ' family — we are delighted to celebrate with you.';
      greeting.classList.add('personal-greeting');
    }
    const welcome = $('guest-welcome');
    if (welcome) welcome.textContent = 'Dear ' + family + ' Family, you are warmly invited';
    const intro = $('rsvp-intro');
    if (intro) intro.hidden = true;
    const eventList = $('event-list');
    if (eventList) {
      eventList.innerHTML = events.length
        ? events.map((event, i) => renderEvent(event, i, true)).join('')
        : '<p class="empty-invitation">No functions have been assigned to this invitation yet. Please contact the hosts.</p>';
      eventList.hidden = false;
    }
    const note = document.querySelector('.section-note');
    if (note) note.textContent = 'These are the celebrations reserved for your family. We cannot wait to welcome you.';
    const rsvpArea = $('invite-area');
    if (rsvpArea) rsvpArea.hidden = false;
    const rsvpEvents = $('rsvp-events');
    if (rsvpEvents) {
      rsvpEvents.innerHTML = events.map(event =>
        '<div class="invite-event"><label><input type="checkbox" data-event="' + safe(event.event_id) + '"> ' +
        safe(event.event_name) + '</label><label class="count-label">People attending <input type="number" min="1" max="99" value="1" data-count="' +
        safe(event.event_id) + '" aria-label="Number attending for ' + safe(event.event_name) + '"></label></div>'
      ).join('');
      if (!events.length) rsvpEvents.textContent = 'There are no assigned functions to RSVP for yet.';
    }
    const photoEvents = $('photo-events');
    if (photoEvents) photoEvents.innerHTML = events.map(event =>
      '<a href="photos.html?event=' + encodeURIComponent(event.event_id) + '">' +
      safe(event.event_name).toUpperCase() + ' <span>↗</span></a>'
    ).join('');
    document.title = family + ' Family — Manthan & Isha Wedding';
  } catch (error) {
    showInvitationError(error.message || 'Unable to load your invitation. Please try again later.');
  }
}
function showInvitationError(message) {
  const greeting = $('hero-greeting');
  if (greeting) { greeting.hidden = false; greeting.textContent = message; }
}
$('send-rsvp')?.addEventListener('click', async () => {
  if (!inviteCode) { $('rsvp-status').textContent = 'Please open the personal invitation link shared by the hosts.'; return; }
  const responses = [...document.querySelectorAll('[data-event]')].map(input => ({
    eventId: input.dataset.event,
    attending: input.checked,
    guestCount: input.checked ? Math.max(1, Number(document.querySelector('[data-count="' + CSS.escape(input.dataset.event) + '"]').value) || 1) : 0
  }));
  if (!responses.some(item => item.attending)) { $('rsvp-status').textContent = 'Please select at least one function you will attend.'; return; }
  const button = $('send-rsvp');
  button.disabled = true;
  button.textContent = 'SENDING…';
  try {
    await apiPost({ action:'rsvp', guestCode:inviteCode, responses, notes:$('rsvp-note').value });
    $('rsvp-status').textContent = 'Thank you! Your RSVP has been received. We look forward to celebrating with you.';
  } catch (error) {
    $('rsvp-status').textContent = error.message || 'We could not confirm your RSVP. Please try again.';
  } finally {
    button.disabled = false;
    button.textContent = 'SEND RSVP';
  }
});
async function apiGet(action, data = {}) {
  const url = new URL(cfg.apiUrl);
  url.searchParams.set('action', action);
  const callback = 'weddingCallback_' + Math.random().toString(36).slice(2);
  url.searchParams.set('callback', callback);
  Object.entries(data).forEach(([key, value]) => url.searchParams.set(key, value));
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const cleanup = () => {
      try { delete window[callback]; } catch (_) { window[callback] = undefined; }
      script.remove();
      clearTimeout(timer);
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Your invitation took too long to load. Please refresh the page or contact the hosts.'));
    }, 15000);
    window[callback] = result => {
      cleanup();
      result?.ok ? resolve(result) : reject(new Error(result?.error || 'Unable to load invitation.'));
    };
    script.onerror = () => {
      cleanup();
      reject(new Error('We could not connect to the invitation service. Please contact the hosts.'));
    };
    script.src = url.toString();
    document.body.appendChild(script);
  });
}
async function apiPost(payload) {
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = cfg.apiUrl;
  form.target = 'api-frame';
  const field = document.createElement('input');
  field.type = 'hidden';
  field.name = 'payload';
  field.value = JSON.stringify(payload);
  form.appendChild(field);
  let frame = document.getElementById('api-frame');
  if (!frame) {
    frame = document.createElement('iframe');
    frame.name = 'api-frame';
    frame.id = 'api-frame';
    frame.hidden = true;
    document.body.appendChild(frame);
  }
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      window.removeEventListener('message', handler);
      form.remove();
      reject(new Error('The server did not confirm the request. Please try again.'));
    }, 20000);
    function handler(event) {
      // Apps Script may deliver its HtmlService response through a nested
      // googleusercontent frame rather than the original form iframe.
      const trustedOrigin =
        event.origin === 'https://script.google.com' ||
        event.origin.endsWith('.googleusercontent.com');
      if (!trustedOrigin) return;
      if (!event.data || typeof event.data !== 'object' ||
          typeof event.data.ok !== 'boolean') return;
      clearTimeout(timeout);
      window.removeEventListener('message', handler);
      form.remove();
      event.data.ok ? resolve(event.data) : reject(new Error(event.data.error || 'Request failed.'));
    }
    window.addEventListener('message', handler);
    document.body.appendChild(form);
    form.submit();
  });
}
function updateWeddingCountdown() {
  const target = new Date(2027, 1, 2, 0, 0, 0).getTime();
  const remaining = Math.max(0, target - Date.now());
  const values = {
    'count-days': Math.floor(remaining / 86400000),
    'count-hours': Math.floor((remaining % 86400000) / 3600000),
    'count-minutes': Math.floor((remaining % 3600000) / 60000),
    'count-seconds': Math.floor((remaining % 60000) / 1000)
  };
  Object.entries(values).forEach(([id, value]) => {
    const node = $(id);
    if (node) node.textContent = String(value).padStart(2, '0');
  });
}
updateWeddingCountdown();
setInterval(updateWeddingCountdown, 1000);

function initRevealAnimations() {
  const elements = document.querySelectorAll('.section-pad, .event-card, .rsvp-panel, .memory-links a');
  elements.forEach(element => element.classList.add('reveal-on-scroll'));
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    elements.forEach(element => element.classList.add('is-visible'));
    return;
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    });
  }, { threshold:0.14, rootMargin:'0px 0px -45px 0px' });
  elements.forEach(element => observer.observe(element));
}
initRevealAnimations();
if (inviteCode) loadPersonalInvitation();


// -----------------------------------------------------
// -----------------------------------------------------
// FLOATING LIVE WEDDING ANNOUNCEMENT
// -----------------------------------------------------
let liveAnnouncementIdentity = null;
let dismissedAnnouncementIdentity = null;
let liveAnnouncementMinimized = false;

function getAnnouncementIdentity(item) {
  const announcementId = String(item.announcement_id || item.id || '').trim();
  const revision = String(item.updated_at || item.started_at || '').trim();
  if (announcementId) return announcementId + '|' + revision;
  return [
    item.event_id || '',
    item.event_name || '',
    item.started_at || '',
    item.updated_at || '',
    item.message || ''
  ].map(value => String(value).trim()).join('|');
}

function renderLiveAnnouncement(announcements) {
  const banner = $('live-announcement');
  const messageNode = $('live-announcement-message');
  const minimizeButton = $('live-announcement-minimize');
  if (!banner || !messageNode) return;

  const current = Array.isArray(announcements)
    ? announcements.find(item => String(item.status || '').toUpperCase() === 'STARTED')
    : null;

  if (!current) {
    banner.hidden = true;
    banner.classList.remove('is-minimized');
    liveAnnouncementIdentity = null;
    liveAnnouncementMinimized = false;
    return;
  }

  const identity = getAnnouncementIdentity(current);
  if (identity !== liveAnnouncementIdentity) {
    liveAnnouncementIdentity = identity;
    liveAnnouncementMinimized = false;
    banner.classList.remove('is-minimized');
  }

  if (dismissedAnnouncementIdentity === identity) {
    banner.hidden = true;
    return;
  }

  const eventName = String(current.event_name || 'Wedding celebration').trim();
  const message = String(current.message || (eventName + ' has started')).trim();
  messageNode.textContent = message;
  banner.hidden = false;

  if (minimizeButton) {
    minimizeButton.setAttribute('aria-expanded', liveAnnouncementMinimized ? 'false' : 'true');
    minimizeButton.setAttribute('aria-label', liveAnnouncementMinimized ? 'Expand announcement' : 'Minimize announcement');
    minimizeButton.textContent = liveAnnouncementMinimized ? '+' : '−';
  }
  banner.classList.toggle('is-minimized', liveAnnouncementMinimized);
}

$('live-announcement-minimize')?.addEventListener('click', () => {
  const banner = $('live-announcement');
  if (!banner || banner.hidden) return;
  liveAnnouncementMinimized = !liveAnnouncementMinimized;
  renderLiveAnnouncement(window.__latestWeddingAnnouncements || []);
});

$('live-announcement-close')?.addEventListener('click', () => {
  const banner = $('live-announcement');
  if (!banner) return;
  dismissedAnnouncementIdentity = liveAnnouncementIdentity;
  banner.hidden = true;
});

async function loadLiveAnnouncement() {
  try {
    const data = await apiGet('public');
    if (data && data.ok) {
      window.__latestWeddingAnnouncements = data.announcements || [];
      renderLiveAnnouncement(window.__latestWeddingAnnouncements);
    }
  } catch (error) {
    // Keep the last successfully displayed announcement during temporary network errors.
    console.warn('Live announcement could not be refreshed:', error);
  }
}

loadLiveAnnouncement();
setInterval(loadLiveAnnouncement, 15000);
