/**
 * Cashless garage pages generator.
 *
 * Reads verified insurer listings from data/garages.csv and writes static,
 * crawlable HTML into meerut/cashless-garages/:
 *   - index.html            hub with filters + "near me" sort
 *   - car/ and bike/        vehicle-specific directories
 *   - <insurer>/index.html  one page per insurer with verified listings
 *
 * Generated output is gitignored and rebuilt on every build. To refresh the
 * list, replace data/garages.csv (same columns) and rebuild.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_FILE = path.join(root, 'data', 'garages.csv');
const OUT_DIR = path.join(root, 'meerut', 'cashless-garages');
const SITE = 'https://safedriveinsurance.in';
const BASE = '/meerut/cashless-garages';
const GA_ID = 'G-YXPP4HCLMC';
const CHAT_WIDGET_ID = 'b4f6e232-c325-4a6e-80ff-fe46ca0e34a2';
const WHATSAPP = 'https://wa.me/919899054206';
const MEERUT_PINS = new Set(['250001', '250002', '250003', '250004', '250005', '250103', '250110', '250221']);
const VEHICLE_LABELS = { car: 'Car', bike: 'Bike' };
const RETIRED_ROUTES = ['bajaj-allianz', 'liberty', 'united-india'];
const YEAR = new Date().getFullYear();

/* ------------------------------------------------------------------ utils */

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v !== '')) rows.push(row);
  const [head, ...body] = rows;
  const keys = head.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] || '').trim()])));
}

function slugify(s) {
  return s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function titleCase(s) {
  const letters = s.replace(/[^A-Za-z]/g, '');
  if (!letters || letters.replace(/[^A-Z]/g, '').length / letters.length < 0.6) return s;
  return s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase())
    .replace(/\b(Pvt|Ltd|Llp|Mfc|Mfcsl|Tvs|Sjs|Gs|Tr|Ais|Jp|Nh|Rto|Pac)\b/gi, (m) => m.toUpperCase());
}

function cleanAddress(s) {
  let a = s.replace(/\s+/g, ' ').replace(/\s*,\s*(,\s*)+/g, ', ').replace(/^[\s,-]+|[\s,-]+$/g, '');
  // Locator exports often repeat the address twice back to back.
  const half = Math.floor(a.length / 2);
  for (let n = half; n > 15; n--) {
    const first = a.slice(0, n).trim();
    if (a.slice(n).trim().startsWith(first.slice(0, 20)) && first.length > 20) { a = first; break; }
  }
  return titleCase(a);
}

const CHAIN_PREFIX = /^\s*(vehicle\s*care|mytvs|bosch|gomechanic|automovill|smart garage|myraasta)\s*[-–:]?\s*/i;
const CHAIN_SUFFIX = /\s*\b(mytvs|tasc|\d{3,})\b\s*$/i;

function stripChain(s) {
  return s.replace(/â€“|â€”|�/g, ' ').replace(/^\s*M\s*[\/ ]\s*S\.?\s+/i, '').replace(/\(.*?\)/g, ' ').replace(/[()]/g, ' ')
    .replace(CHAIN_PREFIX, '').replace(CHAIN_PREFIX, '').replace(CHAIN_SUFFIX, '').trim();
}

/** Display name: drop company suffixes and locator noise. */
function displayName(s) {
  return titleCase(
    stripChain(s)
      .replace(/^\s*M\s*[\/ ]\s*S\.?\s+/i, '')
      .replace(/\s*-\s*(MFCSL|MULTI BRAND|\d+)\b.*$/i, '')
      .replace(/\s*-\s*Meerut$/i, '')
      .replace(/^MS\s+/i, '')
      .replace(/\b(private|pvt\.?)\s*(limited|ltd\.?)|\bp\.?\s*ltd\.?|\b(limited|ltd\.?|llp)\s*$/gi, '')
      .replace(/\s+(mahindra|arena|nexa)\s*$/, '')
      .replace(/[\s,.-]*\bmeerut\b[\s,.-]*$/i, '')
      .replace(/[\s,.-]+$/, '')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/** Key used to merge the same workshop across insurers. */
function nameKey(s) {
  return stripChain(s).toLowerCase()
    .replace(/\s*-\s*.*$/, '')
    .replace(/\bshri\b/g, 'shree').replace(/uttranchal/g, 'uttaranchal').replace(/autombiles/g, 'automobiles').replace(/auto mobiles/g, 'automobiles').replace(/ltmited/g, 'limited')
    .replace(/\b(automobiles|services|scanners|cars|motors)\b/g, (m) => m.slice(0, -1))
    .replace(/\bjaikumar\b/g, 'jai kumar').replace(/\bshivshakti\b/g, 'shiv shakti')
    .replace(/\b(m\/?s|pvt|private|p|ltd|limited|llp|co|the|meerut|merrut|vehicle care|mahindra|arena)\b/g, ' ')
    .replace(/\bscanners\b/g, 'scanner')
    .replace(/[^a-z0-9]+/g, '');
}

function phoneKey(s) {
  const d = s.split(/[;,/]/)[0].replace(/\D/g, '');
  return d.match(/^(?:0|91)?(\d{10})$/)?.[1] || '';
}

/** Corridor/locality used for filtering. First match wins. */
const LOCALITIES = [
  ['Partapur / Delhi Road', /partapur|paratpur|tartapur|rithani|kunda|mohkampur|mohakampur|shatabdi|shatrabdi|baral|delhi road|delhi-dehradun|delhi dehradun|hafizabad|mewla|3 mile/i],
  ['Modipuram / Roorkee Road', /modipuram|roorkee|rorkee|roorki|roshanpur|roshnpur|dorli|dorly|doli|pallavpuram|dev mandir|ekta nagar/i],
  ['Kankarkhera / Bypass', /kankar|kanker|sardhana|shradhapuri|shardha ?puri|sharadha ?puri|jatouli|nh-?\s?58|bye? ?pass|ikhlasnagar|dabka/i],
  ['Garh Road / Shastri Nagar', /garh road|kamalpur|shastri nagar|radha govind|shanti kunj|gokul dham/i],
  ['Cantt / Begum Bridge / Abu Lane', /cantt|hill street|abu ?lane|abulane|abu nala|abunala|begum bridge|bank street|chippi tank|phool bagh|suraj ?kund|dayal bagh|boundry|boundary/i],
  ['Hapur Road', /hapur/i],
  ['Baghpat Road', /baghpat|madhuban/i],
  ['Mawana Road', /mawana|khirwa/i],
  ['Railway Road / City', /railway road|prem puri|anaj mandi/i],
];

function localityOf(address) {
  for (const [name, re] of LOCALITIES) if (re.test(address)) return name;
  return 'Other Meerut';
}

const CAR_MAKES = {
  'Maruti Suzuki': /maruti|nexa|suzuki/i, Hyundai: /\bhyundai\b/i, Tata: /\btata\b/i,
  Mahindra: /\bmahindra\b/i, Honda: /\bhonda\b/i, Kia: /\bkia\b/i, Toyota: /\btoyota\b/i,
  Ford: /\bford\b/i, Renault: /\brenault\b/i, Nissan: /\bnissan\b/i, MG: /\bmg\b|morris garage/i,
  Skoda: /\bskoda\b/i, Volkswagen: /\bvolkswagen\b/i, Chevrolet: /\bchevrolet\b/i,
  Jeep: /\bjeep\b/i, Citroen: /\bcitro[eë]n\b/i,
};
const BIKE_MAKES = {
  Bajaj: /\bbajaj\b|\bchetak\b/i, Hero: /\bhero\b/i, Honda: /\bhonda\b/i, Jawa: /\bjawa\b/i,
  'Ola Electric': /\bola\b/i, 'Royal Enfield': /\broyal enfield\b/i, Suzuki: /\bsuzuki\b/i,
  TVS: /\btvs\b/i, Yamaha: /\byamaha\b/i,
};

function parseMakes(raw, vehicle) {
  if (/\ball (?:makes|brands|manufacturers?)\b/i.test(raw)) return ['All makes'];
  return Object.entries(vehicle === 'bike' ? BIKE_MAKES : CAR_MAKES)
    .filter(([, pattern]) => pattern.test(raw))
    .map(([make]) => make);
}

// Keep the published insurer paths when the audited CSV uses a full company name.
const INSURERS = {
  'Cholamandalam MS General Insurance': ['Cholamandalam', 'cholamandalam'],
  'Go Digit General Insurance': ['Digit', 'digit'],
  'HDFC ERGO General Insurance': ['HDFC ERGO', 'hdfc-ergo'],
  'ICICI Lombard General Insurance': ['ICICI Lombard', 'icici-lombard'],
  'IFFCO Tokio General Insurance': ['IFFCO Tokio', 'iffco-tokio'],
  'IndusInd General Insurance': ['IndusInd General', 'reliance-general'],
  'Magma General Insurance': ['Magma General', 'magma-hdi'],
  'National Insurance': ['National Insurance', 'national-insurance'],
  'New India Assurance': ['New India Assurance', 'new-india'],
  'Oriental Insurance': ['Oriental Insurance', 'oriental'],
  'Royal Sundaram General Insurance': ['Royal Sundaram', 'royal-sundaram'],
  'SBI General Insurance': ['SBI General', 'sbi-general'],
  'Shriram General Insurance': ['Shriram General', 'shriram-general'],
  'Tata AIG General Insurance': ['Tata AIG', 'tata-aig'],
  'Universal Sompo General Insurance': ['Universal Sompo', 'universal-sompo'],
  'Zuno General Insurance': ['Zuno', 'zuno'],
  'Zurich Kotak General Insurance': ['Zurich Kotak', 'zurich-kotak'],
};
const insurerName = (n) => INSURERS[n]?.[0] || n;
const insurerSlug = (n) => INSURERS[n]?.[1] || slugify(n);

function workshopKind(raw) {
  if (/glass|windshield/i.test(raw)) return 'Auto glass only';
  if (/dealer/i.test(raw)) return 'Authorised dealer';
  if (/multi[- ]?brand|multi agency|multi car/i.test(raw)) return 'Multi-brand workshop';
  return 'Workshop';
}

/* ----------------------------------------------------------------- data */

function loadGarages() {
  const rows = parseCsv(fs.readFileSync(DATA_FILE, 'utf8'));
  const groups = new Map();
  const dates = new Set();
  for (const [i, r] of rows.entries()) {
    if (r.source !== 'official' || !Object.hasOwn(VEHICLE_LABELS, r.vehicle)
        || !r.insurer || !r.garage || !r.address || !MEERUT_PINS.has(r.pin)
        || !/^\d{4}-\d{2}-\d{2}$/.test(r.verified_date)) {
      throw new Error('Invalid verified garage row at data/garages.csv line ' + (i + 2));
    }
    dates.add(r.verified_date);
    const kind = workshopKind(r.kind);
    const street = cleanAddress(r.address).toLowerCase().replace(/[^a-z0-9]/g, '');
    // Share a card only when the vehicle, branch and service scope match.
    const key = [r.vehicle, nameKey(r.garage) || slugify(r.garage), r.pin, street, kind === 'Auto glass only'].join('|');
    const makeList = parseMakes(r.makes, r.vehicle);
    const lat = parseFloat(r.lat);
    const lng = parseFloat(r.lng);
    const hasCoordinates = Number.isFinite(lat) && Number.isFinite(lng);
    let garage = groups.get(key);
    if (!garage) {
      garage = {
        id: createHash('sha256').update(key).digest('hex').slice(0, 16),
        name: displayName(r.garage) || r.garage,
        address: cleanAddress(r.address),
        pin: r.pin,
        phone: phoneKey(r.phone),
        kind,
        vehicle: r.vehicle,
        locality: localityOf(r.address),
        lat: hasCoordinates ? lat : null,
        lng: hasCoordinates ? lng : null,
        exact: hasCoordinates,
        coverage: new Map(),
      };
      groups.set(key, garage);
    }
    if (!garage.phone) garage.phone = phoneKey(r.phone);
    if (!garage.exact && hasCoordinates) {
      garage.lat = lat;
      garage.lng = lng;
      garage.exact = true;
    }
    const makes = garage.coverage.get(r.insurer) || [];
    garage.coverage.set(r.insurer, [...new Set([...makes, ...makeList])]);
  }

  if (dates.size !== 1) throw new Error('Expected one verification date in data/garages.csv');
  const updated = new Intl.DateTimeFormat('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata',
  }).format(new Date([...dates][0] + 'T00:00:00+05:30'));
  const garages = [...groups.values()].map((g) => ({
    ...g,
    insurers: [...g.coverage.keys()].sort(),
    makes: [...new Set([...g.coverage.values()].flat())],
  }));
  garages.sort((a, b) => b.insurers.length - a.insurers.length || a.name.localeCompare(b.name));
  return { garages, updated };
}

/* -------------------------------------------------------------- templates */

const headerHtml = `
  <header class="sticky top-0 z-50 h-[72px] bg-white/90 backdrop-blur-xl border-b border-teal/15">
    <div class="max-w-[1100px] mx-auto h-full flex items-center justify-between px-4 md:px-6">
      <a href="/" class="flex items-center gap-2.5">
        <img src="/safedrive-logo.png" alt="SafeDrive Insurance" class="w-9 h-9 object-contain rounded-lg" width="36" height="36" />
        <span class="flex flex-col">
          <span class="font-montserrat font-bold text-lg text-teal-dark leading-tight">SafeDrive</span>
          <span class="font-opensans text-[11px] text-slate-400 leading-tight">Ride ho jaaye sure!</span>
        </span>
      </a>
      <nav class="flex items-center gap-5">
        <a href="/meerut" class="font-montserrat font-semibold text-sm text-teal hover:underline">Meerut</a>
        <a href="/blog" class="font-montserrat font-semibold text-sm text-teal hover:underline">Blog</a>
        <a href="/" class="font-montserrat font-semibold text-sm text-teal hover:underline">Home</a>
      </nav>
    </div>
  </header>`;

const footerHtml = `
  <footer class="bg-teal-dark pt-14 pb-9 mt-16">
    <div class="max-w-[1100px] mx-auto px-4 md:px-6">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8">
        <div>
          <div class="flex items-center gap-2.5 mb-3">
            <img src="/safedrive-logo.png" alt="SafeDrive Insurance Logo" class="w-10 h-10 object-contain rounded-lg bg-white p-0.5" width="40" height="40" />
            <span class="font-montserrat font-bold text-lg text-white">SafeDrive</span>
          </div>
          <p class="font-opensans text-sm text-white/70 mb-4">Ride ho jaaye sure!</p>
          <p class="font-opensans text-[13px] text-white/60 max-w-[280px] leading-relaxed">
            Gurgaon, Delhi-NCR &amp; Meerut mein trusted bike and car insurance. Authorized agent with Policybazaar.
          </p>
        </div>
        <div>
          <h2 class="font-montserrat font-semibold text-sm text-white uppercase tracking-wider mb-4">Quick Links</h2>
          <ul class="space-y-3">
            <li><a href="/" class="font-opensans text-sm text-white/70 hover:text-white">Home</a></li>
            <li><a href="/blog" class="font-opensans text-sm text-white/70 hover:text-white">Blog</a></li>
            <li><a href="/careers" class="font-opensans text-sm text-white/70 hover:text-white">Careers</a></li>
            <li><a href="/privacy" class="font-opensans text-sm text-white/70 hover:text-white">Privacy Policy</a></li>
          </ul>
        </div>
        <div>
          <h2 class="font-montserrat font-semibold text-sm text-white uppercase tracking-wider mb-4">Contact</h2>
          <ul class="space-y-3">
            <li><a href="${WHATSAPP}" target="_blank" rel="noopener noreferrer" class="font-opensans text-sm text-white/70 hover:text-white">WhatsApp / Call: +91 98990 54206</a></li>
            <li><a href="mailto:contact@safedriveinsurance.in" class="font-opensans text-sm text-white/70 hover:text-white">contact@safedriveinsurance.in</a></li>
            <li class="font-opensans text-sm text-white/70">Gurgaon &bull; Delhi-NCR &bull; Meerut</li>
          </ul>
        </div>
      </div>
      <div class="border-t border-white/15 mt-12 pt-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <p class="font-opensans text-[13px] text-white/50">SafeDrive Insurance. All rights reserved.</p>
        <p class="font-opensans text-[13px] text-white/50">Authorized Insurance Agent with Policybazaar</p>
      </div>
    </div>
  </footer>`;

function waLink(text) {
  return `${WHATSAPP}?text=${encodeURIComponent(text)}`;
}

function mapsLink(g) {
  const q = g.exact && g.lat !== null ? `${g.lat},${g.lng}` : `${g.name}, ${g.address}, Meerut`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

function garageCard(g, { highlight } = {}) {
  const insurerChips = g.insurers
    .map((i) => `<span class="inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full ${i === highlight ? 'bg-teal text-white' : 'bg-mint text-teal-dark border border-teal/15'}">${escapeHtml(insurerName(i))}</span>`)
    .join(' ');
  const coverage = highlight ? [[highlight, g.coverage.get(highlight)]] : [...g.coverage];
  const scopedMakes = [...new Set(coverage.flatMap(([, makes]) => makes))];
  const kindLabel = [
    VEHICLE_LABELS[g.vehicle], g.kind,
    scopedMakes.includes('All makes') ? 'All makes' : scopedMakes.join(', '),
  ].filter(Boolean).map(escapeHtml).join(' &bull; ');
  const matches = coverage.map(([insurer, makes]) => [
    insurerSlug(insurer), makes.map((m) => m === 'All makes' ? 'all' : slugify(m)),
  ]);
  const data = [
    'data-garage-id="' + g.id + '"',
    'data-vehicle="' + g.vehicle + '"',
    'data-coverage="' + escapeHtml(JSON.stringify(matches)) + '"',
    'data-locality="' + escapeHtml(slugify(g.locality)) + '"',
    'data-search="' + escapeHtml((g.name + ' ' + g.address + ' ' + g.locality).toLowerCase()) + '"',
    g.lat !== null ? 'data-lat="' + g.lat + '" data-lng="' + g.lng + '"' : '',
  ].join(' ');
  return `
      <article style="content-visibility:auto;contain-intrinsic-size:auto 260px" class="garage-card p-5 rounded-2xl border border-teal/15 bg-white hover:border-teal/40 transition-all flex flex-col" ${data}>
        <div class="flex items-start justify-between gap-3">
          <h3 class="font-montserrat font-bold text-[17px] text-teal-dark leading-snug">${escapeHtml(g.name)}</h3>
          <span class="dist hidden shrink-0 text-[11px] font-bold text-coral-hover bg-coral/10 px-2 py-1 rounded-full"></span>
        </div>
        <p class="font-opensans text-xs font-semibold text-teal mt-1">${kindLabel}</p>
        <p class="font-opensans text-[11px] text-slate-500 mt-1">&#128205; ${escapeHtml(g.locality)}</p>
        <p class="font-opensans text-[13px] text-slate-600 mt-2 leading-relaxed">${escapeHtml(g.address)}${g.pin && !/\b\d{6}\b/.test(g.address) ? ` - ${g.pin}` : ''}</p>
        <p class="font-opensans text-[11px] uppercase tracking-wider text-slate-400 mt-3 mb-1.5">Cashless with ${g.insurers.length} insurer${g.insurers.length > 1 ? 's' : ''}</p>
        <div class="flex flex-wrap gap-1.5">${insurerChips}</div>
        <div class="flex flex-wrap gap-2 mt-auto pt-4">
          ${g.phone ? `<a href="tel:+91${g.phone}" data-ev="garage_call" class="font-montserrat font-semibold text-xs text-teal-dark border border-teal/30 px-3.5 py-2 rounded-full hover:bg-mint">Call</a>` : ''}
          <a href="${escapeHtml(mapsLink(g))}" target="_blank" rel="noopener noreferrer" data-ev="garage_directions" class="font-montserrat font-semibold text-xs text-teal-dark border border-teal/30 px-3.5 py-2 rounded-full hover:bg-mint">Directions</a>
          <a href="${escapeHtml(waLink(`Hi SafeDrive! Mujhe aisi ${g.vehicle} policy chahiye jo ${g.name} (Meerut) par cashless ho. Gaadi number: `))}" target="_blank" rel="noopener noreferrer" data-ev="garage_whatsapp_quote" class="font-montserrat font-semibold text-xs text-white bg-coral px-3.5 py-2 rounded-full hover:bg-coral-hover">WhatsApp pe quote</a>
        </div>
      </article>`;
}

const steps = [
  ['Claim intimate karein', 'Accident ke baad gaadi repair se pehle insurer ki helpline ya app par claim register karein aur claim number lein. SafeDrive customers seedha humein WhatsApp karein.'],
  ['Network garage chunein', 'Is list se aisa garage chunein jo aapki insurance company ka cashless network garage ho. Visit se pehle garage ko call karke tie-up confirm kar lein.'],
  ['Survey aur approval', 'Insurer ka surveyor damage inspect karta hai aur repair estimate approve karta hai. Is dauraan RC, DL, policy copy aur claim form ready rakhein.'],
  ['Sirf apna hissa bharein', 'Repair ka bill insurer seedha garage ko pay karta hai. Aap sirf compulsory deductible aur jo cheezein policy mein cover nahi hain, wahi bharte hain.'],
];

const docs = ['Policy copy (digital bhi chalegi)', 'RC (Registration Certificate)', 'Driver ka valid Driving License', 'Claim form (garage ya insurer se milega)', 'Bade accident ya third-party nuksaan mein FIR copy', 'Aadhaar / PAN (KYC ke liye, agar maange)'];

function stepsHtml() {
  return `
    <section class="mt-14">
      <h2 class="font-montserrat font-bold text-2xl text-teal-dark">Cashless claim kaise milta hai? (4 steps)</h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
        ${steps.map(([t, d], i) => `
        <div class="p-5 rounded-2xl bg-mint/40 border border-teal/10">
          <span class="font-montserrat font-bold text-coral-hover text-sm">Step ${i + 1}</span>
          <h3 class="font-montserrat font-bold text-base text-teal-dark mt-1">${t}</h3>
          <p class="font-opensans text-[14px] text-slate-600 mt-1.5 leading-relaxed">${d}</p>
        </div>`).join('')}
      </div>
      <h3 class="font-montserrat font-bold text-lg text-teal-dark mt-8">Garage jaate waqt ye documents saath rakhein</h3>
      <ul class="list-disc pl-5 mt-3 space-y-1 font-opensans text-[14px] text-slate-600">
        ${docs.map((d) => `<li>${d}</li>`).join('')}
      </ul>
    </section>`;
}

function faqHtml(faqs) {
  return `
    <section class="mt-14">
      <h2 class="font-montserrat font-bold text-2xl text-teal-dark">Aksar pooche jaane wale sawaal</h2>
      <div class="mt-5 divide-y divide-teal/10 border-y border-teal/10">
        ${faqs.map((f) => `
        <details class="py-4 group">
          <summary class="font-montserrat font-semibold text-[15px] text-teal-dark cursor-pointer list-none flex justify-between gap-4">${escapeHtml(f.q)}<span class="text-teal group-open:rotate-45 transition-transform">+</span></summary>
          <p class="font-opensans text-[14px] text-slate-600 mt-2 leading-relaxed">${escapeHtml(f.a)}</p>
        </details>`).join('')}
      </div>
    </section>`;
}

function ctaHtml(text) {
  return `
    <aside class="bg-teal-dark rounded-2xl p-6 md:p-8 mt-14 text-white">
      <h2 class="font-montserrat font-bold text-xl md:text-2xl">Apne pasand ke garage par cashless chahiye?</h2>
      <p class="font-opensans text-[15px] text-white/80 mt-2 leading-relaxed max-w-2xl">
        Hum alag-alag companies ke quotes compare karke wahi policy suggest karte hain jo aapke nazdeeki garage par cashless ho. Claim ke waqt bhi Meerut mein local help milti hai. Koi charge nahi.
      </p>
      <a href="${escapeHtml(waLink(text))}" target="_blank" rel="noopener noreferrer" data-ev="garage_whatsapp_quote"
         class="inline-block mt-5 font-montserrat font-semibold text-[15px] text-white bg-coral px-7 py-3 rounded-full hover:bg-coral-hover transition-all">
        WhatsApp Pe Quote Lein
      </a>
    </aside>`;
}

function disclaimerHtml(updated) {
  return `
    <p class="font-opensans text-xs text-slate-400 mt-10 leading-relaxed">
      Garage listings insurers ke official locators aur workshop lists se verify ki gayi hain (${updated}). Network garages badalte rehte hain, aur cashless approval policy terms ke hisaab se insurer deta hai. Garage jaane se pehle unhe call karke apni insurance company ka tie-up confirm kar lein. Insurer names sirf jaankari ke liye hain; SafeDrive kisi garage ka owner ya partner nahi hai.
    </p>`;
}

function breadcrumbHtml(items) {
  return `
    <nav aria-label="Breadcrumb" class="font-opensans text-xs text-slate-400 mb-4">
      ${items.map(([name, href], i) => (i < items.length - 1 ? `<a href="${href}" class="hover:text-teal">${escapeHtml(name)}</a> <span>/</span> ` : `<span class="text-slate-500">${escapeHtml(name)}</span>`)).join('')}
    </nav>`;
}

function schema({ url, name, description, crumbs, garages, faqs }) {
  const graph = [
    { '@type': 'WebPage', '@id': `${url}#page`, url, name, description, inLanguage: 'en-IN',
      isPartOf: { '@type': 'WebSite', name: 'SafeDrive Insurance', url: `${SITE}/` } },
    { '@type': 'BreadcrumbList', '@id': `${url}#breadcrumb`,
      itemListElement: crumbs.map(([n, href], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: `${SITE}${href}` })) },
    { '@type': 'ItemList', '@id': `${url}#garages`, name, numberOfItems: garages.length,
      itemListElement: garages.map((g, i) => ({
        '@type': 'ListItem', position: i + 1,
        item: {
          '@type': 'AutoRepair', name: g.name,
          address: { '@type': 'PostalAddress', streetAddress: g.address, addressLocality: 'Meerut', addressRegion: 'Uttar Pradesh', ...(g.pin ? { postalCode: g.pin } : {}), addressCountry: 'IN' },
          ...(g.phone ? { telephone: `+91${g.phone}` } : {}),
          ...(g.exact ? { geo: { '@type': 'GeoCoordinates', latitude: g.lat, longitude: g.lng } } : {}),
        },
      })) },
    { '@type': 'FAQPage', '@id': `${url}#faq`,
      mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ];
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replace(/</g, '\\u003c');
}

function pageShell({ title, description, canonical, jsonLd, body }) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(description)}" />
    <link rel="canonical" href="${escapeHtml(canonical)}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <meta name="theme-color" content="#0F766E" />
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <link rel="apple-touch-icon" href="/favicon.svg" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="SafeDrive Insurance Meerut" />
    <meta property="og:url" content="${escapeHtml(canonical)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(description)}" />
    <meta property="og:image" content="${SITE}/claim-support.jpg" />
    <meta property="og:locale" content="en_IN" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(description)}" />
    <meta name="twitter:image" content="${SITE}/claim-support.jpg" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700&family=Open+Sans:wght@400;600&display=swap" rel="stylesheet" media="print" onload="this.media='all'" />
    <noscript><link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700&family=Open+Sans:wght@400;600&display=swap" rel="stylesheet" /></noscript>
    <script type="application/ld+json">
${jsonLd}
    </script>
  </head>
  <body class="bg-white">
${headerHtml}
${body}
${footerHtml}
    <script type="module" src="/src/garage-directory.js"></script>
    <script type="module" src="/src/blog.ts"></script>
    <script>
      window.addEventListener('load', function () {
        setTimeout(function () {
          var s = document.createElement('script');
          s.src = 'https://console.authkey.io/js/main.js';
          s.id = 'authkey-chat-widget';
          s.setAttribute('widget-id', '${CHAT_WIDGET_ID}');
          document.body.appendChild(s);
        }, 4000);
      });
    </script>
  </body>
</html>
`;
}

function filterBar({ insurers = [], garages, areas, highlight, vehicle }) {
  const sel = 'font-opensans text-sm border border-teal/25 rounded-xl px-3 py-2.5 bg-white text-ink w-full';
  const makeVehicles = new Map();
  for (const garage of garages) {
    const makes = highlight ? garage.coverage.get(highlight) : garage.makes;
    for (const make of makes) {
      if (make === 'All makes') continue;
      if (!makeVehicles.has(make)) makeVehicles.set(make, new Set());
      makeVehicles.get(make).add(garage.vehicle);
    }
  }
  const brandOptions = [...makeVehicles].sort(([a], [b]) => a.localeCompare(b));
  return `
    <div class="md:sticky md:top-[72px] z-40 bg-white/95 backdrop-blur py-4 border-b border-teal/10 mt-8">
      <div class="grid grid-cols-2 md:grid-cols-3 gap-2.5">
        ${vehicle ? '' : `<select id="f-vehicle" class="${sel}" aria-label="Vehicle type"><option value="">Sabhi vehicles</option><option value="car">Car</option><option value="bike">Bike</option></select>`}
        ${insurers.length ? `<select id="f-insurer" class="${sel}" aria-label="Insurance company"><option value="">Sabhi insurance companies</option>${insurers.map(([n]) => `<option value="${insurerSlug(n)}">${escapeHtml(insurerName(n))}</option>`).join('')}</select>` : ''}
        <select id="f-make" class="${sel}" aria-label="Vehicle brand"><option value="">Sabhi brands</option>${brandOptions.map(([m, v]) => `<option value="${slugify(m)}" data-vehicles="${[...v].join(' ')}">${escapeHtml(m)}</option>`).join('')}</select>
        <select id="f-area" class="${sel}" aria-label="Area"><option value="">Poora Meerut</option>${areas.map(([a]) => `<option value="${slugify(a)}">${escapeHtml(a)}</option>`).join('')}</select>
        <input id="f-q" type="search" placeholder="Garage ya area ka naam" class="${sel}" aria-label="Search" />
        <button id="near-me" type="button" aria-controls="near-location-choice" aria-expanded="false" class="font-montserrat font-semibold text-sm text-white bg-teal-dark rounded-xl px-3 py-2.5 hover:bg-teal-hover disabled:opacity-60">Mere paas ke garage</button>
      </div>
      <p class="font-opensans text-xs text-slate-500 mt-2.5" role="status"><strong id="garage-count">${garages.length}</strong> listings dikh rahi hain. <span id="near-status"></span></p>
      <div id="near-location-choice" role="group" aria-labelledby="near-location-help" hidden class="mt-2 rounded-xl border border-teal/25 bg-mint/50 p-3 font-opensans text-xs text-slate-700">
        <p id="near-location-help">Nazdeeki garages dikhane ke liye location allow karein. Location browser mein hi rehti hai.</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <button id="near-location-allow" type="button" class="rounded-lg bg-teal-dark px-3 py-2 font-semibold text-white hover:bg-teal-hover">Allow location</button>
          <button id="near-location-skip" type="button" class="rounded-lg border border-teal/25 bg-white px-3 py-2 font-semibold text-teal-dark">Skip</button>
        </div>
      </div>
      <button id="garage-analytics-settings" type="button" aria-controls="garage-analytics-choice" class="mt-1 font-opensans text-xs text-teal-dark underline">Garage analytics settings</button>
      <div id="garage-analytics-choice" data-tag-id="${GA_ID}" hidden class="mt-2 rounded-xl border border-teal/25 bg-mint/50 p-3 font-opensans text-xs text-slate-700">
        <p>Meta Pixel ads ke liye chalta hai. Google Analytics aur Microsoft Clarity (screen activity recording) sirf Allow karne par. Skip karne par teeno band. Aapki location distance dikhane ke liye browser mein use hoti hai.</p>
        <div class="mt-2 flex flex-wrap gap-2">
          <button type="button" data-analytics-choice="granted" class="rounded-lg border border-teal/25 bg-white px-3 py-2 font-semibold text-teal-dark">Allow analytics</button>
          <button type="button" data-analytics-choice="denied" class="rounded-lg border border-teal/25 bg-white px-3 py-2 font-semibold text-teal-dark">Skip analytics</button>
        </div>
      </div>
    </div>`;
}

function counts(arr) {
  const m = new Map();
  for (const x of arr) m.set(x, (m.get(x) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/* ---------------------------------------------------------------- pages */

function hubPage(garages, insurerPages, updated) {
  const url = `${SITE}${BASE}`;
  const insurers = counts(garages.flatMap((g) => g.insurers));
  const areas = counts(garages.map((g) => g.locality));
  const carCount = garages.filter((g) => g.vehicle === 'car').length;
  const bikeCount = garages.length - carCount;
  const multi = garages.filter((g) => g.insurers.length >= 3).length;
  const title = `Cashless Garages in Meerut (${YEAR}) | ${garages.length}-Garage List`;
  const description = 'Meerut cashless garage list for cars and bikes. Filter insurer-verified workshops by brand or area and find addresses, phone numbers and directions.';
  const crumbs = [['Home', '/'], ['Meerut', '/meerut'], ['Cashless Garages', BASE]];
  const faqs = [
    { q: 'Meerut mein cashless garage kaise dhoondein?', a: `Car ya bike select karein, phir apni insurance company ya brand chunein. "Mere paas ke garage" se distance ke hisaab se listings dekhein.` },
    { q: 'Cashless garage aur reimbursement claim mein kya fark hai?', a: 'Cashless garage mein repair ka bill insurer seedha garage ko pay karta hai, aapko sirf deductible aur non-covered items bharne padte hain. Non-network garage mein pehle poora bill khud bharna padta hai, phir documents dekar insurer se paisa wapas (reimbursement) milta hai, jisme 7-15 din lag sakte hain.' },
    { q: 'Kya har garage har insurance company ka cashless leta hai?', a: `Nahi. Har garage ka alag-alag companies se tie-up hota hai. ${multi} listings mein 3 ya zyada insurers ka cashless network match hai. Policy lene se pehle check karein ki aapka pasandida garage us company ke network mein hai.` },
    { q: 'Third party policy par cashless claim milta hai?', a: 'Nahi. Third party policy sirf doosre vyakti ya unki gaadi ke nuksaan ko cover karti hai. Apni gaadi ki cashless repair ke liye Comprehensive ya Own Damage policy chahiye. Zero Dep add-on ho to parts par depreciation katauti bhi nahi hoti.' },
    { q: 'Garage ne cashless mana kar diya to kya karein?', a: 'Pehle insurer ki helpline par confirm karein ki garage abhi bhi network mein hai. Kai baar policy terms, pending survey ya documents ki wajah se cashless ruk jaata hai. SafeDrive customers seedha humein WhatsApp karein, hum insurer aur garage dono se baat karte hain.' },
  ];

  const insurerGrid = insurers.map(([n, c]) => {
    const page = insurerPages.has(n);
    return page
      ? `<a href="${BASE}/${insurerSlug(n)}" class="p-3 rounded-xl border border-teal/15 hover:border-teal/50 bg-white"><span class="font-montserrat font-semibold text-sm text-teal-dark block">${escapeHtml(insurerName(n))}</span><span class="font-opensans text-xs text-slate-500">${c} listings &rarr;</span></a>`
      : `<div class="p-3 rounded-xl border border-teal/10 bg-mint/20"><span class="font-montserrat font-semibold text-sm text-teal-dark block">${escapeHtml(insurerName(n))}</span><span class="font-opensans text-xs text-slate-500">${c} garage${c > 1 ? 's' : ''}</span></div>`;
  }).join('');

  const body = `
  <main class="max-w-[1100px] mx-auto px-4 md:px-6 pt-8 pb-4">
    ${breadcrumbHtml(crumbs)}
    <span class="font-montserrat font-semibold text-xs uppercase tracking-[0.12em] text-teal">Meerut (UP-15) &bull; Car &amp; Bike Cashless Network</span>
    <h1 class="font-montserrat font-bold text-3xl md:text-[42px] text-teal-dark leading-tight mt-2">Cashless Garages in Meerut</h1>
    <p class="font-opensans text-[15px] md:text-base text-slate-600 mt-4 leading-relaxed max-w-3xl">
      Meerut mein car ya bike ke liye verified cashless garage dhoondein. Apni insurance company, vehicle brand aur area chunein. Garage jaane se pehle apni policy ka cashless tie-up confirm kar lein.
    </p>
    <div class="grid grid-cols-3 gap-3 mt-6 max-w-xl">
      <a href="${BASE}/car" class="p-4 rounded-2xl bg-mint/50 hover:bg-mint text-center"><span class="font-montserrat font-bold text-2xl text-teal-dark block">${carCount}</span><span class="font-opensans text-xs text-teal-dark underline">Cashless car garages</span></a>
      <div class="p-4 rounded-2xl bg-mint/50 text-center"><span class="font-montserrat font-bold text-2xl text-teal-dark block">${insurers.length}</span><span class="font-opensans text-xs text-slate-500">Insurers</span></div>
      <a href="${BASE}/bike" class="p-4 rounded-2xl bg-mint/50 hover:bg-mint text-center"><span class="font-montserrat font-bold text-2xl text-teal-dark block">${bikeCount}</span><span class="font-opensans text-xs text-teal-dark underline">Cashless bike garages</span></a>
    </div>
    ${filterBar({ insurers, garages, areas })}
    <p id="garage-empty" hidden class="mt-6 font-opensans text-sm text-slate-600">In filters mein koi verified garage nahi mila.</p>
    <h2 class="font-montserrat font-bold text-xl text-teal-dark mt-8">Meerut cashless garage list</h2>
    <section id="garage-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
      ${garages.map((g) => garageCard(g)).join('')}
    </section>
    ${ctaHtml('Hi SafeDrive! Mujhe Meerut mein aisi policy chahiye jo mere nazdeeki garage par cashless ho. Gaadi number: ')}
    <section class="mt-14">
      <h2 class="font-montserrat font-bold text-2xl text-teal-dark">Insurance company ke hisaab se garages</h2>
      <p class="font-opensans text-[14px] text-slate-600 mt-2">Apni company par click karke sirf uske Meerut network garages dekhein.</p>
      <div class="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5">${insurerGrid}</div>
    </section>
    ${stepsHtml()}
    ${faqHtml(faqs)}
    <section class="mt-14">
      <h2 class="font-montserrat font-bold text-xl text-teal-dark">Meerut ke aur guides</h2>
      <ul class="mt-3 space-y-2 font-opensans text-[14px]">
        <li><a class="text-teal hover:underline" href="/meerut/car-insurance">Car insurance in Meerut: rate chart aur zero dep</a></li>
        <li><a class="text-teal hover:underline" href="/meerut/expired-insurance-renewal">Expired insurance renewal in Meerut</a></li>
        <li><a class="text-teal hover:underline" href="/meerut/zero-dep-third-party-rates">Zero dep aur third party rates</a></li>
      </ul>
    </section>
    ${disclaimerHtml(updated)}
  </main>`;

  return pageShell({ title, description, canonical: url, body,
    jsonLd: schema({ url, name: 'Cashless Garages in Meerut', description, crumbs, garages, faqs }) });
}

const vehicleCopy = {
  car: {
    description: 'Find insurer-verified cashless car garages in Meerut. Filter by car brand, insurer or area and see directions to network workshops.',
    intro: 'Meerut mein apni car ke liye cashless workshop dhoondein. Insurer, car brand aur area select karein. Windscreen repair ke liye Auto glass only label dekhein.',
    faqs: [
      { q: 'Meerut mein meri car ke liye cashless workshop kaise chunein?', a: 'Apna insurer aur car brand select karein. Garage ko call karke apne model, policy aur repair type ka cashless tie-up confirm karein. Brand mention na ho to garage se seedha poochein.' },
      { q: 'Windscreen glass repair ke liye kaunsa garage dekhein?', a: 'Auto glass only label wale workshops glass repair ke liye listed hain. Bumper ya body damage ke liye workshop se repair scope aur insurer se cashless approval confirm karein.' },
    ],
  },
  bike: {
    description: 'Find insurer-verified cashless bike and scooter garages in Meerut. Filter by two-wheeler brand, insurer or area and see directions.',
    intro: 'Meerut mein bike ya scooter ke liye cashless workshop dhoondein. Apna two-wheeler brand, insurer aur area chunein. Visit se pehle exact model aur repair ka cashless tie-up confirm karein.',
    faqs: [
      { q: 'Kya is list mein scooters ke liye bhi garages hain?', a: 'Ye two-wheeler listings hain. Apna scooter brand select karein aur workshop ko call karke model aur policy ka cashless tie-up confirm karein.' },
      { q: 'Electric scooter ya bike ke liye workshop kaise confirm karein?', a: 'Jaane se pehle workshop ko exact model aur damage bata dein. Unse EV repair capability aur apne insurer se cashless approval ki process pooch lein.' },
    ],
  },
};

function vehiclePage(vehicle, garages, updated) {
  const label = VEHICLE_LABELS[vehicle];
  const otherVehicle = vehicle === 'car' ? 'bike' : 'car';
  const name = `Cashless ${label} Garages in Meerut`;
  const href = `${BASE}/${vehicle}`;
  const url = `${SITE}${href}`;
  const { description, intro, faqs } = vehicleCopy[vehicle];
  const insurers = counts(garages.flatMap((garage) => garage.insurers));
  const areas = counts(garages.map((garage) => garage.locality));
  const crumbs = [['Home', '/'], ['Meerut', '/meerut'], ['Cashless Garages', BASE], [label, href]];
  const body = `
  <main class="max-w-[1100px] mx-auto px-4 md:px-6 pt-8 pb-4">
    ${breadcrumbHtml(crumbs)}
    <h1 class="font-montserrat font-bold text-3xl md:text-[42px] text-teal-dark leading-tight">${name}</h1>
    <p class="font-opensans text-[15px] md:text-base text-slate-600 mt-4 leading-relaxed max-w-3xl">${intro}</p>
    <p class="font-opensans text-sm mt-3"><a class="text-teal-dark underline" href="${BASE}/${otherVehicle}">Cashless ${otherVehicle} garages in Meerut</a></p>
    ${filterBar({ insurers, garages, areas, vehicle })}
    <p id="garage-empty" hidden class="mt-6 font-opensans text-sm text-slate-600">In filters mein koi verified garage nahi mila.</p>
    <section id="garage-list" data-vehicle="${vehicle}" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-6" aria-label="${name}">
      ${garages.map((garage) => garageCard(garage)).join('')}
    </section>
    ${faqHtml(faqs)}
    ${disclaimerHtml(updated)}
  </main>`;
  return pageShell({ title: `${name} | SafeDrive`, description, canonical: url, body,
    jsonLd: schema({ url, name, description, crumbs, garages, faqs }) });
}

function insurerPage(name, all, garages, otherPages, updated) {
  const slug = insurerSlug(name);
  const href = `${BASE}/${slug}`;
  const url = `${SITE}${href}`;
  const short = insurerName(name);
  const areas = counts(garages.map((g) => g.locality));
  const title = `${short} Cashless Garages in Meerut (${YEAR}) | ${garages.length} Network Garage List`;
  const description = `${short} cashless garage list in Meerut with ${garages.length} verified listings, addresses and directions. Filter by vehicle and area.`;
  const crumbs = [['Home', '/'], ['Meerut', '/meerut'], ['Cashless Garages', BASE], [short, href]];
  const topAreas = areas.slice(0, 3).map(([a]) => a).join(', ');
  const faqs = [
    { q: `Meerut mein ${short} ke kitne cashless garages hain?`, a: `Hamari latest list mein ${short} ke Meerut mein ${garages.length} verified cashless workshop listings hain, zyaadatar ${topAreas} mein. Network badalta rehta hai, isliye visit se pehle garage ko call karke confirm karein.` },
    { q: `${short} cashless claim ke liye kya karna hota hai?`, a: `Accident ke baad pehle ${short} ki helpline ya app par claim register karke claim number lein. Phir gaadi network garage par le jaayein, surveyor inspection ke baad repair approve hota hai aur bill ${short} seedha garage ko pay karta hai.` },
    { q: `Kya ${short} policy third party par cashless repair deti hai?`, a: 'Nahi. Apni gaadi ki cashless repair sirf Comprehensive ya Own Damage policy mein milti hai. Third party policy doosron ke nuksaan ke liye hoti hai.' },
    { q: `Mera garage ${short} ki list mein nahi hai, to kya karein?`, a: 'Aap non-network garage mein repair karwa ke reimbursement claim kar sakte hain, ya renewal par aisi company chun sakte hain jiska aapke garage se tie-up ho. SafeDrive aapke pasandida garage ke hisaab se policy compare kar deta hai.' },
  ];
  const others = otherPages.filter((n) => n !== name)
    .map((n) => `<a href="${BASE}/${insurerSlug(n)}" class="font-opensans text-[13px] text-teal border border-teal/20 rounded-full px-3 py-1.5 hover:bg-mint">${escapeHtml(insurerName(n))}</a>`).join(' ');

  const body = `
  <main class="max-w-[1100px] mx-auto px-4 md:px-6 pt-8 pb-4">
    ${breadcrumbHtml(crumbs)}
    <span class="font-montserrat font-semibold text-xs uppercase tracking-[0.12em] text-teal">Meerut (UP-15) &bull; ${escapeHtml(short)} Network</span>
    <h1 class="font-montserrat font-bold text-[26px] md:text-[40px] text-teal-dark leading-tight mt-2">${garages.length} ${escapeHtml(short)} Cashless Garages in Meerut</h1>
    <p class="font-opensans text-[14px] md:text-base text-slate-600 mt-2 leading-relaxed max-w-3xl">
      Apni car ya bike aur area chunein. Garage jaane se pehle apni policy ka cashless tie-up confirm kar lein. <span class="text-slate-400">List updated ${updated}.</span>
    </p>
    <div class="flex flex-wrap gap-2 mt-4">
      <a href="${escapeHtml(waLink(`Hi SafeDrive! Mujhe ${short} ka policy / cashless garage ke baare mein baat karni hai. Gaadi number: `))}" target="_blank" rel="noopener noreferrer" data-ev="garage_whatsapp_quote" class="font-montserrat font-semibold text-sm text-white bg-coral px-5 py-2.5 rounded-full hover:bg-coral-hover">WhatsApp pe poochein</a>
      <a href="tel:+919899054206" data-ev="garage_agent_call" class="font-montserrat font-semibold text-sm text-teal-dark border border-teal/30 px-5 py-2.5 rounded-full hover:bg-mint">Call SafeDrive</a>
    </div>
    <div class="flex gap-2 overflow-x-auto mt-4 pb-1" role="group" aria-label="Area chips">
      ${areas.map(([a, c]) => `<button type="button" data-chip="${slugify(a)}" class="shrink-0 font-opensans text-xs border border-teal/25 rounded-full px-3 py-1.5 text-teal-dark">${escapeHtml(a)} (${c})</button>`).join('')}
    </div>
    ${filterBar({ garages, areas, highlight: name })}
    <p id="garage-empty" hidden class="mt-6 font-opensans text-sm text-slate-600">In filters mein koi verified garage nahi mila.</p>
    <h2 class="font-montserrat font-bold text-xl text-teal-dark mt-8">${escapeHtml(short)} network garages in Meerut</h2>
    <section id="garage-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
      ${garages.map((g) => garageCard(g, { highlight: name })).join('')}
    </section>
    <p class="font-opensans text-[14px] text-slate-600 mt-8">Doosri companies ke garages bhi dekhne hain? <a href="${BASE}" class="text-teal font-semibold hover:underline">Meerut ke sabhi ${all.length} cashless garages dekhein &rarr;</a></p>
    ${ctaHtml(`Hi SafeDrive! Meri ${short} policy hai / lena chahta hoon. Meerut mein cashless garage aur renewal quote chahiye. Gaadi number: `)}
    ${stepsHtml()}
    ${faqHtml(faqs)}
    <section class="mt-14">
      <h2 class="font-montserrat font-bold text-xl text-teal-dark">Doosri insurance companies ke Meerut garages</h2>
      <div class="flex flex-wrap gap-2 mt-4">${others}</div>
    </section>
    ${disclaimerHtml(updated)}
  </main>`;

  return pageShell({ title, description, canonical: url, body,
    jsonLd: schema({ url, name: `${short} Cashless Garages in Meerut`, description, crumbs, garages, faqs }) });
}

/* ------------------------------------------------------------------ build */

export function garagePageUrls() {
  if (!fs.existsSync(DATA_FILE)) return [];
  const { garages } = loadGarages();
  const pages = counts(garages.flatMap((g) => g.insurers)).map(([n]) => n);
  const vehicles = Object.keys(VEHICLE_LABELS).filter((vehicle) => garages.some((g) => g.vehicle === vehicle));
  return [BASE, ...vehicles.map((vehicle) => `${BASE}/${vehicle}`), ...pages.map((n) => `${BASE}/${insurerSlug(n)}`)];
}

function main() {
  if (!fs.existsSync(DATA_FILE)) {
    console.warn('[garages] data/garages.csv missing - skipped');
    return;
  }
  const { garages, updated } = loadGarages();
  const pages = counts(garages.flatMap((g) => g.insurers)).map(([n]) => n);

  // Replace only the generator's own output directory under this checkout.
  if (path.relative(root, OUT_DIR) !== path.join('meerut', 'cashless-garages')
      || fs.realpathSync(path.dirname(OUT_DIR)) !== path.join(fs.realpathSync(root), 'meerut')
      || (fs.existsSync(OUT_DIR) && fs.lstatSync(OUT_DIR).isSymbolicLink())) {
    throw new Error('Unexpected garage output directory');
  }
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, 'index.html'), hubPage(garages, new Set(pages), updated), 'utf8');

  for (const vehicle of Object.keys(VEHICLE_LABELS)) {
    const list = garages.filter((g) => g.vehicle === vehicle);
    if (!list.length) continue;
    const dir = path.join(OUT_DIR, vehicle);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), vehiclePage(vehicle, list, updated), 'utf8');
  }

  for (const name of pages) {
    const dir = path.join(OUT_DIR, insurerSlug(name));
    fs.mkdirSync(dir, { recursive: true });
    const list = garages.filter((g) => g.insurers.includes(name));
    fs.writeFileSync(path.join(dir, 'index.html'), insurerPage(name, garages, list, pages, updated), 'utf8');
  }

  for (const slug of RETIRED_ROUTES) {
    if (pages.some((name) => insurerSlug(name) === slug)) continue;
    const dir = path.join(OUT_DIR, slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, follow"><title>Meerut Cashless Garages | SafeDrive</title></head>
<body><main><h1>Meerut Cashless Garages</h1>
<p>Is insurer ke liye abhi koi verified workshop listing available nahi hai.</p>
<a href="${BASE}">Verified car aur bike garages dekhein</a></main></body></html>`, 'utf8');
  }

  console.log(`[garages] ${garages.length} listings across the hub, vehicle and ${pages.length} insurer pages`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
