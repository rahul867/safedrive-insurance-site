import { setupGarageAnalytics } from './garage-analytics.js';

const list = document.getElementById('garage-list');
const cards = Array.from(list.querySelectorAll('.garage-card'));
const count = document.getElementById('garage-count');
const empty = document.getElementById('garage-empty');
const near = document.getElementById('near-me');
const locationChoice = document.getElementById('near-location-choice');
const allowLocation = document.getElementById('near-location-allow');
const status = document.getElementById('near-status');
const filters = {
  vehicle: document.getElementById('f-vehicle'),
  insurer: document.getElementById('f-insurer'),
  make: document.getElementById('f-make'),
  area: document.getElementById('f-area'),
  q: document.getElementById('f-q'),
};
const coverageByCard = new Map(cards.map((card) => [card, JSON.parse(card.dataset.coverage)]));
const chips = document.querySelectorAll('[data-chip]');
const params = new URLSearchParams(location.search);
const agent = (params.get('agent') || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 12);
const vehicle = () => list.dataset.vehicle || filters.vehicle?.value || 'all';
let attempt;
let visibleCards = cards;
const track = setupGarageAnalytics(document.getElementById('garage-analytics-choice'), () => {
  if (attempt) attempt.tracked = false;
});

// Keep the reference in WhatsApp messages for existing agent link attribution.
if (agent) {
  document.querySelectorAll('a[href^="https://wa.me/"]').forEach((link) => {
    link.href += encodeURIComponent('\n(Ref: ' + agent + ')');
  });
}

for (const [filter, parameter] of [['vehicle', 'vehicle'], ['area', 'locality'], ['make', 'make']]) {
  const select = filters[filter];
  const value = (params.get(parameter) || '').toLowerCase();
  if (select && Array.from(select.options).some((option) => option.value === value)) {
    select.value = value;
  }
}

function distanceStatus() {
  const mapped = visibleCards.filter((card) => card.hasAttribute('data-lat')).length;
  if (!mapped) return 'In filters mein distance ke liye garage locations available nahi hain. Area filter use karein.';
  if (mapped < visibleCards.length) {
    return mapped + ' listings approx. distance se sorted hain. Baaki neeche hain.';
  }
  return 'Sabse paas ke garages upar hain. Doori approx. hai.';
}

function applyFilters() {
  const selectedVehicle = vehicle();
  const insurer = filters.insurer?.value || '';
  const area = filters.area.value;
  const query = filters.q.value.trim().toLowerCase();
  for (const option of filters.make.options) {
    option.disabled = Boolean(selectedVehicle !== 'all' && option.value
      && !option.dataset.vehicles.split(' ').includes(selectedVehicle));
    option.hidden = option.disabled;
  }
  if (filters.make.selectedOptions[0]?.disabled) filters.make.value = '';
  const make = filters.make.value;
  visibleCards = cards.filter((card) => {
    const matchesCoverage = coverageByCard.get(card).some(([company, makes]) =>
      (!insurer || company === insurer) && (!make || makes.includes(make) || makes.includes('all')));
    const visible = (selectedVehicle === 'all' || card.dataset.vehicle === selectedVehicle)
      && matchesCoverage && (!area || card.dataset.locality === area)
      && (!query || card.dataset.search.includes(query));
    card.style.display = visible ? '' : 'none';
    return visible;
  });
  count.textContent = visibleCards.length;
  empty.hidden = visibleCards.length > 0;
  if (attempt?.distances) status.textContent = distanceStatus();
  for (const chip of chips) {
    const active = area === chip.dataset.chip;
    chip.classList.toggle('bg-teal-dark', active);
    chip.classList.toggle('text-white', active);
  }
}

for (const chip of chips) {
  chip.addEventListener('click', () => {
    filters.area.value = chip.dataset.chip;
    applyFilters();
  });
}
for (const [name, filter] of Object.entries(filters)) {
  filter?.addEventListener(name === 'q' ? 'input' : 'change', applyFilters);
}
applyFilters();

function km(a, b, c, d) {
  const radians = Math.PI / 180;
  const x = Math.sin((c - a) * radians / 2);
  const y = Math.sin((d - b) * radians / 2);
  const arc = x * x + Math.cos(a * radians) * Math.cos(c * radians) * y * y;
  return 12742 * Math.asin(Math.sqrt(Math.min(arc, 1)));
}

function completeAttempt(outcome, message) {
  attempt.outcome = outcome;
  status.textContent = message;
  near.disabled = false;
  if (attempt.tracked) track('garage_near_me_result', {
    vehicle_type: attempt.vehicle,
    location_outcome: outcome,
  });
}

near.addEventListener('click', () => {
  if (near.disabled || !locationChoice.hidden) return;
  if (attempt?.distances) {
    list.append(...cards);
    cards.forEach((card) => card.querySelector('.dist').classList.add('hidden'));
  }
  const selectedVehicle = vehicle();
  attempt = {
    vehicle: selectedVehicle,
    outcome: 'pending',
    tracked: track('garage_near_me_click', { vehicle_type: selectedVehicle }),
  };
  status.textContent = '';
  locationChoice.hidden = false;
  near.setAttribute('aria-expanded', 'true');
  allowLocation.focus();
});

function closeLocationChoice() {
  locationChoice.hidden = true;
  near.setAttribute('aria-expanded', 'false');
}

document.getElementById('near-location-skip').addEventListener('click', () => {
  if (locationChoice.hidden) return;
  track('garage_location_skip', { vehicle_type: attempt.vehicle });
  closeLocationChoice();
  completeAttempt('skipped', 'Area filter se garage dhoondhein.');
  near.focus();
});

allowLocation.addEventListener('click', () => {
  if (locationChoice.hidden) return;
  track('garage_location_allow', { vehicle_type: attempt.vehicle });
  closeLocationChoice();
  near.disabled = true;
  const requestedCards = visibleCards;
  status.textContent = 'Location le rahe hain...';
  const locationHelp = 'Location nahi mili. Area filter use karein.';
  if (!navigator.geolocation) {
    completeAttempt('unavailable', locationHelp);
    return;
  }
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    const distances = new Map();
    for (const card of cards) {
      if (!card.hasAttribute('data-lat')) continue;
      const distance = km(coords.latitude, coords.longitude, +card.dataset.lat, +card.dataset.lng);
      distances.set(card, distance);
      const badge = card.querySelector('.dist');
      badge.textContent = '~' + distance.toFixed(1) + ' km';
      badge.classList.remove('hidden');
    }
    const sorted = [...cards].sort((a, b) => (distances.get(a) ?? Infinity) - (distances.get(b) ?? Infinity));
    list.append(...sorted);
    attempt.distances = true;
    const hasMatches = requestedCards.some((card) => distances.has(card));
    completeAttempt(hasMatches ? 'sorted' : 'no_mapped_matches', distanceStatus());
  }, ({ code }) => {
    const outcome = code === 1 ? 'denied' : code === 3 ? 'timeout' : 'unavailable';
    completeAttempt(outcome, locationHelp);
  }, { timeout: 10000 });
});

document.addEventListener('click', (event) => {
  const link = event.target.closest?.('[data-ev]');
  if (!link) return;
  const card = link.closest('.garage-card');
  const actionVehicle = card?.dataset.vehicle || vehicle();
  const sameVehicle = attempt?.vehicle === 'all' || attempt?.vehicle === actionVehicle;
  track(link.dataset.ev, {
    vehicle_type: actionVehicle,
    after_near_me: attempt?.tracked && sameVehicle ? 'yes' : 'no',
    location_outcome: attempt?.tracked && sameVehicle ? attempt.outcome : 'not_used',
    action_scope: card ? 'listing' : 'page',
    ...(card ? { garage_id: card.dataset.garageId } : {}),
  });
});
