/* CarePath AI: screens and navigation. No libraries, no server, nothing leaves the device. */
(() => {
const $app = document.getElementById('app');
const { LEVELS, RED_FLAGS, scan, assess } = Triage;

/* ---------- saved data (this device only) ---------- */
const KEY = 'carepath.v1';
const defaults = { onboarded: false, name: '', mic: true, save: true, largeText: false, reduceMotion: false, contrast: false, number: '', contactName: '', contactPhone: '', history: [] };
let store = { ...defaults };
try { store = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) {}
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

/* ---------- helpers ---------- */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } })();
const US = /^(America\/(New_York|Detroit|Chicago|Denver|Phoenix|Los_Angeles|Anchorage|Boise|Indiana|Kentucky|North_Dakota|Juneau|Menominee)|Pacific\/Honolulu|US\/)/.test(zone);
const guessNumber = () => US || /^(America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|Regina|St_Johns|Mexico_City)|Canada\/)/.test(zone) ? '911'
  : /London|Belfast/.test(zone) ? '999' : /Seoul|Tokyo/.test(zone) ? '119' : /^Australia/.test(zone) ? '000' : /Auckland/.test(zone) ? '111' : '112';
const number = () => store.number || guessNumber();
const maps = q => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
const time = d => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const day = d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const ago = d => { const a = new Date(d), b = new Date(); a.setHours(0,0,0,0); b.setHours(0,0,0,0); const n = Math.round((b - a) / 864e5); return n <= 0 ? 'Today' : n === 1 ? 'Yesterday' : n < 14 ? n + ' days ago' : n < 60 ? Math.round(n / 7) + ' weeks ago' : day(d); };
const icon = (p, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const I = {
  home: '<path d="M3 11l9-8 9 8v9a1 1 0 01-1 1h-5v-7H9v7H4a1 1 0 01-1-1z"/>', history: '<path d="M3 12a9 9 0 109-9 9 9 0 00-7 3.4L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  care: '<path d="M12 22s7-7 7-12a7 7 0 10-14 0c0 5 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/>', profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', send: '<path d="M12 19V5M6 11l6-6 6 6"/>', report: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h6"/>',
  siren: '<path d="M6 18v-5a6 6 0 0112 0v5M4 21h16v-3H4zM12 2v2M3.5 6L5 7.5M20.5 6L19 7.5"/>', phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 006 6L16 13l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z"/>', next: '<path d="M9 5l7 7-7 7"/>'
};
const badge = l => `<span class="badge ${l}"><i></i>${LEVELS[l].name}</span>`;
const capsule = (dot, face) => `<svg viewBox="0 0 128 340" class="capsule" aria-hidden="true"><rect width="128" height="340" rx="64" fill="var(--cap)"/>${face ? '<circle cx="46" cy="84" r="6" fill="#14302b"/><circle cx="82" cy="84" r="6" fill="#14302b"/><path d="M52 104q12 9 24 0" fill="none" stroke="#14302b" stroke-width="4.5" stroke-linecap="round"/>' : ''}${dot ? `<g transform="translate(${dot[0]} ${dot[1]})"><circle r="22" class="pulse"/><circle r="11" fill="#fff"/><circle r="7" fill="#cd433c"/></g>` : ''}</svg>`;

/* ---------- the current check ---------- */
let cur = null, view = null;
const fresh = () => ({ text: '', region: '', side: '', dot: null, answers: {}, q: 0, log: [], started: Date.now(), result: null });
const go = r => { if (location.hash === '#/' + r) render(); else location.hash = '#/' + r; };
const divert = text => { const s = scan(text); if (s === 'crisis') { go('crisis'); return true; } if (s) { go('emergency'); return true; } return false; };

/* ---------- pieces ---------- */
const nav = on => `<nav class="tabs" aria-label="Main">${[['home', 'Home'], ['history', 'History'], ['care', 'Care'], ['profile', 'Profile']].map(([k, t]) => `<a href="#/${k}" ${on === k ? 'aria-current="page"' : ''}><span>${icon(I[k], 22)}</span>${t}</a>`).join('')}</nav>`;
const top = (to = 'home') => `<a class="back" href="#/${to}" aria-label="Back">${icon(I.back, 24)}</a>`;
const page = (body, foot = '', cls = '') => `<div class="scroll ${cls}">${body}</div>${foot}`;
const chips = (list, sel, attr) => `<div class="chips">${list.map(t => `<button type="button" class="chip" ${attr}="${esc(t)}" aria-pressed="${sel.includes(t)}">${esc(t)}</button>`).join('')}</div>`;

/* ---------- screens ---------- */
const S = {
  splash() {
    setTimeout(() => { if (view === 'splash') go(store.onboarded ? 'home' : 'welcome'); }, store.reduceMotion ? 300 : 1300);
    return `<div class="splash"><div class="mark">${capsule([64, 210], true)}</div><h1>CarePath AI</h1><p>Understand what’s next</p></div>`;
  },
  welcome: () => page(`<div class="hero mint">${capsule([64, 210], true)}</div><h1 class="c">A calm second opinion for your symptoms</h1><p class="c">Answer a short guided interview and get a clear read on how urgent your symptoms are, before you spiral into a search engine.</p><div class="dots"><i class="on"></i><i></i><i></i></div>`, `<div class="foot"><a class="btn" href="#/disclaimer">Next</a></div>`),
  disclaimer: () => page(`<div class="hero peach"><b>!</b></div><h1 class="c">CarePath doesn’t diagnose</h1><p class="c">This is a <strong>portfolio demo</strong> for adults. It uses fixed rules, not a doctor or a real AI model, and no clinician has reviewed it. Don’t use it to decide about your health.</p><p class="c">In a life-threatening emergency, always call <strong>${esc(number())}</strong>.</p><div class="dots"><i></i><i class="on"></i><i></i></div>`, `<div class="foot"><a class="btn" href="#/${store.onboarded ? 'profile' : 'setup'}">I understand</a></div>`),
  setup: () => page(`<h1>Set up your check</h1><p>You’re always in control. Both are optional and can be changed later in Settings.</p>${toggle('mic', 'Microphone', 'Describe symptoms by voice. Your browser may send the audio to its own speech service.')}${toggle('save', 'Save my history', 'Kept only on this device')}<label class="field">What should we call you? <span>Optional</span><input id="name" maxlength="30" autocomplete="given-name" value="${esc(store.name)}"></label>`, `<div class="foot"><button class="btn" data-do="finish">Continue</button></div>`),
  home() {
    const h = new Date().getHours(), last = store.history[0];
    return page(`<p class="hello">${h < 5 ? 'Still up?' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'}</p><h1>Hi${store.name ? ', ' + esc(store.name) : ' there'}</h1>
      <section class="cta"><small>NEW ASSESSMENT</small><h2>How are you feeling today?</h2><p>Start a guided symptom check. It takes about 3 minutes.</p><button class="btn white" data-do="start">Start Symptom Check</button></section>
      <h3>Recent assessment</h3>${last ? item(last) : '<div class="card empty">Your last check will show up here.</div>'}
      <h3>Quick actions</h3><div class="quick"><a href="#/history"><span>${icon(I.history)}</span>History</a><a href="${last ? '#/report/' + last.id : '#/history'}"><span>${icon(I.report)}</span>Report</a><a href="#/care"><span>${icon(I.care)}</span>Care</a><a href="#/emergency"><span class="red">${icon(I.siren)}</span>Emergency</a></div>
      <h3>Health tips</h3><div class="tip">Write down when a symptom started. It’s one of the first things a doctor will ask.</div><div class="tip">If you notice new or persistent symptoms, don’t ignore them. Early care can make a big difference.</div>`, nav('home'));
  },
  input: () => page(`${top()}<h1>What’s bothering you?</h1><p>Describe it in your own words, or choose below.</p>
      <label class="sr" for="text">Your symptoms</label><textarea id="text" rows="2" maxlength="300" placeholder="e.g. “sharp pain in my lower back”">${esc(cur.text)}</textarea>
      ${store.mic && (window.SpeechRecognition || window.webkitSpeechRecognition) ? `<button class="mic" data-do="mic" aria-label="Speak your symptoms"><svg width="42" height="38" viewBox="0 0 42 38" fill="#fff" aria-hidden="true"><rect y="13" width="4" height="12" rx="2"/><rect x="9.5" y="6" width="4" height="26" rx="2"/><rect x="19" width="4" height="38" rx="2"/><rect x="28.5" y="8" width="4" height="22" rx="2"/><rect x="38" y="14" width="4" height="10" rx="2"/></svg></button><p class="hint" id="michint" role="status">Tap to speak your symptoms</p>` : ''}
      <h3>Suggested</h3>${chips(['Headache', 'Fever', 'Cough', 'Fatigue', 'Nausea', 'Stomach pain'], [], 'data-suggest')}`, `<div class="foot"><button class="btn" data-do="toBody" ${cur.text.trim() ? '' : 'disabled'}>Continue</button></div>`),
  body: () => page(`${top('input')}<h1>Where is it located?</h1><p>Tap the area that’s affected.</p>
      <div class="map"><span>Your<br>right</span><button type="button" id="map" aria-label="Body map. You can also use the buttons below.">${capsule(cur.dot)}</button><span>Your<br>left</span></div>
      <div class="card picked" role="status">${cur.region ? `<i></i>${esc(label())}` : 'Nothing selected yet'}</div>
      <h3>Body regions</h3>${chips(['Head', 'Chest', 'Abdomen', 'Back', 'Limbs', 'Not one spot'], [cur.region], 'data-region')}
      ${cur.region === 'Abdomen' ? `<h3>Which part?</h3>${chips(['upper', 'lower right', 'lower left', 'all over'], [cur.side], 'data-side')}` : ''}`, `<div class="foot"><button class="btn" data-do="toChat" ${cur.region && (cur.region !== 'Abdomen' || cur.side) ? '' : 'disabled'}>Continue</button></div>`),
  chat() {
    const Q = questions(), q = Q[cur.q], done = cur.q;
    return `<header class="chat-top">${top('body')}<div><b>Symptom Interview</b><small>Question ${Math.min(done + 1, Q.length)} of ${Q.length}</small></div></header>
      <div class="bar" role="progressbar" aria-label="Progress" aria-valuemin="0" aria-valuemax="${Q.length}" aria-valuenow="${done}"><i style="width:${done / Q.length * 100}%"></i></div>
      <div class="scroll log" id="log" aria-live="polite">${cur.log.map(m => `<div class="msg ${m.me ? 'me' : ''}">${esc(m.t)}</div>`).join('')}
      ${q ? `<div class="msg">${esc(q.ask)}</div>${q.multi ? `<p class="hint left">Choose all that apply</p>` : ''}${q.scale ? `<div class="scale">${[1,2,3,4,5,6,7,8,9,10].map(n => `<button type="button" data-answer="${n}">${n}</button>`).join('')}</div>` : q.multi ? chips(q.options, [], 'data-multi') + `<button class="btn small" data-do="multi" disabled>Send</button>` : chips(q.options, [], 'data-answer')}` : ''}</div>
      <form class="composer" id="composer"><label class="sr" for="msg">Type your answer</label><input id="msg" maxlength="200" autocomplete="off" placeholder="Type your answer…"><button aria-label="Send">${icon(I.send, 22)}</button></form>`;
  },
  summary() {
    const r = cur.result, a = cur.answers;
    return page(`<div class="ring"><svg viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="38"/><circle cx="44" cy="44" r="38" class="on"/></svg><div><b>9 of 9</b><small>answered</small></div></div>
      <h1 class="c">Assessment complete</h1><p class="c tight">Based on your answers, not on an examination</p>
      <h3>What stood out</h3>${r.reasons.length ? r.reasons.map(t => `<div class="why"><i></i>${esc(t)}</div>`).join('') : '<div class="why"><i></i>None of your answers matched the warning signs this demo looks for.</div>'}
      <h3>What you told us</h3><div class="chips static">${facts(cur).map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>
      <div class="info">This is not a diagnosis. It’s a demo that sorts your answers with fixed rules. If something feels wrong, trust that and get help.</div>`, `<div class="foot"><a class="btn" href="#/result">See recommendation</a></div>`);
  },
  result() {
    const r = cur.result, L = LEVELS[r.level];
    return page(`${top('summary')}<div class="hero level ${r.level}">${badge(r.level)}<h1>${esc(L.title)}</h1><p>${esc(L.text)}</p></div>
      <h3>Before you go</h3><div class="card"><b>Bring your report</b><small>It has your answers and the times, ready to share.</small></div><div class="card"><b>List your medicines</b><small>Include anything you took for this symptom.</small></div>
      <h3>Questions to ask</h3><div class="card"><b>“What could be causing this?”</b></div><div class="card"><b>“What should make me come back?”</b></div>
      <h3>When to escalate</h3><div class="alert">Trouble breathing, chest pain, fainting, confusion or sudden severe pain: call ${esc(number())} right away.</div>`,
      `<div class="foot two"><a class="btn line" href="#/report/${cur.id}">View report</a><a class="btn" href="#/care/${r.level === 'high' ? 'urgent' : 'primary'}">${r.level === 'high' ? 'Find care' : L.action}</a></div>`);
  },
  emergency: () => `<div class="scroll emergency"><span class="tag">POTENTIAL EMERGENCY</span><div class="siren">${icon(I.siren, 46)}</div><h1 class="c">This may be a medical emergency</h1><p class="c">If someone is in danger, don’t wait. Get help now.</p>
      <a class="btn call" href="tel:${esc(number())}">${icon(I.phone, 26)} Call ${esc(number())}</a><a class="btn ghost" href="${maps('emergency room near me')}" target="_blank" rel="noopener">Find the nearest ER <span>→</span></a>
      ${store.contactPhone ? `<a class="btn ghost" href="tel:${esc(store.contactPhone.replace(/[^\d+*#]/g, ''))}">Call ${esc(store.contactName || 'emergency contact')} <span>→</span></a>` : `<a class="btn ghost" href="#/settings">Add an emergency contact <span>→</span></a>`}
      <p class="c fine">CarePath AI does not replace emergency medical services. Not in this country? <a href="#/settings">Change the number</a>.</p><a class="c quiet" href="#/home">This isn’t an emergency</a></div>`,
  crisis: () => page(`<div class="hero mint">${capsule(null, true)}</div><h1>I’m really glad you said that.</h1><p>This app can’t give you the support you deserve right now, but a person can. You don’t have to be sure how you feel to reach out.</p>
      ${US ? '<a class="btn" href="tel:988">Call or text 988</a><p class="hint">Suicide &amp; Crisis Lifeline, free, 24/7</p>' : '<a class="btn" href="https://findahelpline.com" target="_blank" rel="noopener">Find a helpline near you</a><p class="hint">Free, confidential lines by country, at findahelpline.com</p>'}
      <a class="btn red" href="tel:${esc(number())}">In danger now? Call ${esc(number())}</a>${store.contactPhone ? `<a class="btn line" href="tel:${esc(store.contactPhone.replace(/[^\d+*#]/g, ''))}">Call ${esc(store.contactName || 'someone you trust')}</a>` : '<p class="c">If you can, tell someone you trust and stay near them.</p>'}<a class="quiet c dark" href="#/home">Back to home</a>`),
  care(arg) {
    const T = { urgent: ['Urgent care', 'urgent care near me', 'For things that should be checked today but aren’t life-threatening.'], primary: ['Primary care', 'doctor near me', 'For symptoms that last, come back or need follow-up.'], emergency: ['Emergency', 'emergency room near me', 'For anything that could be life-threatening. Call ' + number() + ' first.'], pharmacy: ['Pharmacy', 'pharmacy near me', 'For advice on minor symptoms and over-the-counter medicines.'] };
    const k = T[arg] ? arg : 'urgent', t = T[k];
    return page(`<h1>Find care nearby</h1><div class="chips">${Object.keys(T).map(x => `<a class="chip" href="#/care/${x}" ${x === k ? 'aria-current="true"' : ''}>${T[x][0]}</a>`).join('')}</div>
      <div class="hero mint care">${icon(I.care, 54)}<h2>${t[0]}</h2><p>${esc(t[2])}</p></div><a class="btn" href="${maps(t[1])}" target="_blank" rel="noopener">Open Google Maps</a><p class="hint">Opens real places near you in Google Maps. Check opening hours before you go.</p>
      <a class="card link" href="#/emergency"><b>Is it an emergency?</b><small>Go to emergency help</small></a>`, nav('care'));
  },
  history: () => page(`<h1>Medical history</h1><p>${store.save ? 'Saved only on this device.' : 'Saving is off. Turn it on in Settings.'}</p>${store.history.length ? store.history.map(item).join('') : `<div class="card empty">No checks yet.</div><button class="btn" data-do="start">Start Symptom Check</button>`}`, nav('history')),
  report(id) {
    const r = store.history.find(x => x.id === id) || (cur && cur.id === id ? record() : null);
    if (!r) return S.history();
    return page(`<div class="noprint">${top('history')}</div><section class="cta report"><small>ASSESSMENT REPORT</small><h2>${esc(r.title)}, ${day(r.date)}</h2><p>Ready to share with your clinician</p></section>
      <h3>Risk level</h3>${badge(r.level)} <span class="lt">${esc(LEVELS[r.level].title)}</span>
      <h3>Timeline</h3><div class="moment"><small>${time(r.started)}</small><b>Symptom check started</b></div><div class="moment"><small>${time(r.date)}</small><b>${r.level === 'emergency' ? 'Emergency warning shown after ' + (r.qa.length - 1) + ' of 9 questions' : 'Interview completed, 9 questions'}</b></div>
      <h3>In their own words</h3><div class="card">${esc(r.text)}</div>
      <h3>Answers</h3><dl>${r.qa.map(x => `<dt>${esc(x[0])}</dt><dd>${esc(x[1])}</dd>`).join('')}</dl>
      ${r.reasons.length ? `<h3>Why this level</h3>${r.reasons.map(t => `<div class="why"><i></i>${esc(t)}</div>`).join('')}` : ''}
      <div class="info">Made with a portfolio demo that uses fixed rules. Not a diagnosis and not reviewed by a clinician.</div>
      <button class="quiet c red noprint" data-del="${esc(r.id)}">Delete this report</button>`, `<div class="foot two noprint"><button class="btn line" data-do="pdf">Download PDF</button><button class="btn" data-share="${esc(r.id)}">Share</button></div>`);
  },
  profile: () => page(`<div class="avatar">${esc((store.name || 'C')[0].toUpperCase())}</div><h1 class="c">${esc(store.name || 'Your profile')}</h1><label class="field">Name<input data-set="name" maxlength="30" value="${esc(store.name)}"></label>
      <a class="row" href="#/settings">Settings and emergency contact ${icon(I.next, 20)}</a><a class="row" href="#/history">Medical history ${icon(I.next, 20)}</a><a class="row" href="#/disclaimer">About this demo ${icon(I.next, 20)}</a>`, nav('profile')),
  settings: () => page(`${top('profile')}<h1>Settings</h1><h4>EMERGENCY</h4><label class="field">Emergency number<select data-set="number">${[['', 'Automatic (' + guessNumber() + ')'], ['911', '911'], ['112', '112'], ['999', '999'], ['119', '119'], ['000', '000'], ['111', '111 (New Zealand)']].map(([v, t]) => `<option value="${v}" ${store.number === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="field">Emergency contact name<input data-set="contactName" maxlength="40" value="${esc(store.contactName)}"></label><label class="field">Emergency contact phone<input data-set="contactPhone" type="tel" maxlength="24" value="${esc(store.contactPhone)}"></label>
      <h4>ACCESSIBILITY</h4>${toggle('largeText', 'Larger text')}${toggle('reduceMotion', 'Reduce motion')}${toggle('contrast', 'High contrast')}
      <h4>PRIVACY</h4>${toggle('mic', 'Microphone', 'Your browser may send audio to its own speech service')}${toggle('save', 'Save my history', 'Kept only on this device')}<button class="row red" data-do="wipe">Delete all my data</button>`)
};
function toggle(k, t, s) { return `<label class="toggle"><span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span><input type="checkbox" role="switch" data-toggle="${k}" ${store[k] ? 'checked' : ''}></label>`; }
function item(r) { return `<a class="card link item" href="#/report/${r.id}"><span><b>${esc(r.title)}</b><small>${ago(r.date)}</small></span>${badge(r.level)}</a>`; }
function label() { return cur.region === 'Abdomen' && cur.side ? (cur.side === 'all over' ? 'Whole abdomen' : cur.side[0].toUpperCase() + cur.side.slice(1) + ' abdomen') + ' selected' : cur.region === 'Not one spot' ? 'Not one spot' : cur.region + ' selected'; }

/* ---------- interview ---------- */
function questions() {
  return [
    { id: 'flags', multi: true, ask: 'First, the important one. Do you have any of these right now?', options: [...RED_FLAGS, 'None of these'], none: 'None of these' },
    { id: 'start', ask: 'When did it start?', options: ['Today', '2–3 days ago', 'About a week ago', 'Over a week ago'] },
    { id: 'onset', ask: 'Did it come on suddenly or build up slowly?', options: ['Suddenly', 'Gradually'] },
    { id: 'severity', scale: true, ask: 'On a scale of 1–10, how bad is it right now?' },
    { id: 'type', ask: 'Is it sharp and sudden, or dull and constant?', options: ['Sharp', 'Dull', 'Comes and goes', 'It isn’t pain'] },
    { id: 'trend', ask: 'Is it changing?', options: ['Getting better', 'About the same', 'Getting worse'] },
    { id: 'along', multi: true, ask: 'Do you have any fever, nausea or vomiting along with this?', options: ['Fever', 'Nausea', 'Vomiting', 'None'], none: 'None' },
    { id: 'history', multi: true, ask: 'Is there anything a doctor should know about you?', options: ['I take medication', 'I have a condition', 'I’m pregnant', 'None'], none: 'None' },
    { id: 'more', free: true, ask: 'Last one. Anything else you want to add? You can type it below.', options: ['Nothing else'] }
  ];
}
function reply(val) {
  const Q = questions(), q = Q[cur.q]; if (!q) return;
  const text = Array.isArray(val) ? val.join(', ') : String(val);
  cur.log.push({ t: q.ask }, { me: 1, t: text });
  if (q.id === 'history') { cur.answers.pregnant = val.includes('I’m pregnant'); cur.answers.history = val.filter(v => v !== 'None' && v !== 'I’m pregnant'); }
  else cur.answers[q.id] = q.multi ? val.filter(v => v !== q.none) : val;
  cur.qa = cur.qa || []; cur.qa.push([q.ask.replace(/^(First, the important one|Last one)\. /, ''), text]);
  cur.q++;
  const partial = assess({ ...cur.answers, region: cur.region, side: cur.side });
  if (partial.level === 'emergency') { cur.emergency = true; finish(partial); return go('emergency'); }
  if (cur.q >= Q.length) { finish(partial); return go('summary'); }
  render();
}
function finish(result) {
  cur.result = result; cur.id = cur.id || String(Date.now()); cur.date = Date.now();
  if (store.save) { store.history = [record(), ...store.history.filter(h => h.id !== cur.id)].slice(0, 50); persist(); }
}
function record() { const t = cur.text.trim(); return { id: cur.id, date: cur.date, started: cur.started, title: t[0].toUpperCase() + (t.length > 34 ? t.slice(1, 32).trim() + '…' : t.slice(1)), text: t, level: cur.result.level, reasons: cur.result.reasons, qa: [['Where is it?', label().replace(' selected', '')], ...(cur.qa || [])] }; }
function facts(c) { const a = c.answers; return [label().replace(' selected', ''), 'Severity: ' + a.severity + '/10', a.start, a.onset, a.trend, ...(a.along || []), a.pregnant ? 'Pregnant' : ''].filter(Boolean); }
function typed(text) {
  const q = questions()[cur.q]; if (!q || !text.trim() || divert(text)) return;
  const t = text.trim().toLowerCase();
  if (q.free) return reply(text.trim());
  if (q.scale) { const n = (t.match(/\d+/) || [])[0]; if (n >= 1 && n <= 10) return reply(Number(n)); }
  else if (q.id !== 'flags') {
    const hit = q.options.filter(o => t.includes(o.toLowerCase().replace(/^(i take |i have a |i’m |getting |about the )/, '')) || o.toLowerCase() === t);
    if (hit.length && !/\b(no|not|isn'?t|don'?t)\b/.test(t)) return reply(q.multi ? hit : hit[0]);
  }
  toast(q.scale ? 'Please pick a number from 1 to 10.' : 'Please pick from the options, so I don’t misread you.');
}

/* ---------- render ---------- */
function render() {
  let [v, arg] = (location.hash.replace(/^#\//, '') || 'splash').split('/');
  if (!S[v]) v = 'home';
  if (['input', 'body', 'chat'].includes(v) && !cur) cur = fresh();
  if (v === 'body' && !cur.text.trim()) v = 'input';
  if (v === 'chat' && !cur.region) v = 'input';
  if (v === 'chat' && cur.result) v = cur.emergency ? 'emergency' : 'summary';
  if (['summary', 'result'].includes(v) && !(cur && cur.result && !cur.emergency)) v = 'home';
  const same = view === v, y = same ? $app.querySelector('.scroll')?.scrollTop || 0 : 0; view = v;
  document.documentElement.className = [store.largeText && 'large', store.contrast && 'contrast', (store.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches) && 'still'].filter(Boolean).join(' ');
  document.getElementById('phone').className = 'phone v-' + v; $app.innerHTML = S[v](arg);
  if (!same) $app.focus({ preventScroll: true });
  const log = document.getElementById('log'), box = $app.querySelector('.scroll');
  if (log) { const ask = [...log.querySelectorAll('.msg:not(.me)')].pop(); log.scrollTop = Math.min(log.scrollHeight, ask ? ask.offsetTop - log.offsetTop - 70 : 0); if (log.scrollHeight - log.scrollTop - log.clientHeight < 60) log.scrollTop = log.scrollHeight; }
  else if (box && same) box.scrollTop = v === 'body' && cur.region === 'Abdomen' && !cur.side ? box.scrollHeight : y;
}
let tt; function toast(m) { document.querySelector('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = m; $app.append(d); clearTimeout(tt); tt = setTimeout(() => d.remove(), 3200); }

/* ---------- events ---------- */
let rec = null;
const act = {
  finish() { store.name = document.getElementById('name').value.trim(); store.onboarded = true; persist(); go('home'); },
  start() { cur = fresh(); go('input'); },
  toBody() { if (!divert(cur.text)) go('body'); },
  toChat() { cur.answers = {}; cur.log = []; cur.qa = []; cur.q = 0; cur.result = null; cur.emergency = false; cur.id = null; go('chat'); },
  multi() { const v = [...document.querySelectorAll('[data-multi][aria-pressed=true]')].map(b => b.dataset.multi); if (v.length) reply(v); },
  pdf() { window.print(); },
  wipe() { if (confirm('Delete your name, contact, settings and all saved checks from this device?')) { try { localStorage.removeItem(KEY); } catch (e) {} store = { ...defaults, history: [] }; cur = null; go('welcome'); } },
  mic(b) {
    if (rec) return rec.stop();
    const R = window.SpeechRecognition || window.webkitSpeechRecognition, hint = document.getElementById('michint');
    rec = new R(); rec.lang = 'en-US'; rec.interimResults = true; b.classList.add('on'); hint.textContent = 'Listening… tap to stop';
    const before = cur.text ? cur.text.trim() + ' ' : '';
    rec.onresult = e => { cur.text = (before + [...e.results].map(r => r[0].transcript).join('')).slice(0, 300); const t = document.getElementById('text'); if (t) { t.value = cur.text; document.querySelector('[data-do=toBody]').disabled = false; } };
    rec.onerror = () => { hint.textContent = 'I couldn’t hear you. You can type instead.'; };
    rec.onend = () => { rec = null; b.classList.remove('on'); if (/Listening/.test(hint.textContent)) hint.textContent = 'Tap to speak your symptoms'; };
    rec.start();
  }
};
$app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.do) return act[d.do](b);
  if (d.suggest) { cur.text = d.suggest; if (d.suggest === 'Stomach pain') { cur.region = 'Abdomen'; } if (d.suggest === 'Headache') { cur.region = 'Head'; cur.dot = [64, 40]; } return render(); }
  if (d.region) { cur.region = d.region; cur.side = ''; cur.dot = { Head: [64, 40], Chest: [64, 105], Abdomen: [64, 180], Limbs: [64, 290] }[d.region] || null; return render(); }
  if (d.side) { cur.side = d.side; cur.dot = { upper: [64, 155], 'lower right': [38, 205], 'lower left': [90, 205], 'all over': [64, 180] }[d.side]; return render(); }
  if (d.answer) return reply(b.closest('.scale') ? Number(d.answer) : d.answer);
  if (d.multi) {
    const none = questions()[cur.q].none, on = b.getAttribute('aria-pressed') !== 'true';
    document.querySelectorAll('[data-multi]').forEach(x => { if (on && (d.multi === none || x.dataset.multi === none)) x.setAttribute('aria-pressed', 'false'); });
    b.setAttribute('aria-pressed', String(on)); document.querySelector('[data-do=multi]').disabled = !document.querySelector('[data-multi][aria-pressed=true]'); return;
  }
  if (d.del) { if (confirm('Delete this report?')) { store.history = store.history.filter(h => h.id !== d.del); persist(); if (cur && cur.id === d.del) cur = null; go('history'); } return; }
  if (d.share) {
    const r = store.history.find(x => x.id === d.share) || record();
    const text = `CarePath AI report, ${day(r.date)}\n${r.title}\nRisk level: ${LEVELS[r.level].name} (${LEVELS[r.level].title})\n\n${r.qa.map(x => x[0] + ' ' + x[1]).join('\n')}\n\nPortfolio demo with fixed rules. Not a diagnosis.`;
    if (navigator.share) navigator.share({ title: 'CarePath AI report', text }).catch(() => {});
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast('Report copied'), () => toast('Couldn’t copy the report'));
    else toast('Sharing isn’t available in this browser');
    return;
  }
  if (b.id === 'map') {
    if (!e.detail) return; // keyboard users have the buttons below
    const s = b.querySelector('svg').getBoundingClientRect(), x = (e.clientX - s.left) / s.width * 128, y = (e.clientY - s.top) / s.height * 340;
    cur.dot = [Math.max(20, Math.min(108, x)), Math.max(24, Math.min(316, y))];
    cur.region = y < 72 ? 'Head' : y < 135 ? 'Chest' : y < 235 ? 'Abdomen' : 'Limbs';
    cur.side = cur.region !== 'Abdomen' ? '' : y < 172 ? 'upper' : x < 64 ? 'lower right' : 'lower left'; render();
  }
});
$app.addEventListener('input', e => { const t = e.target; if (t.id === 'text') { cur.text = t.value; document.querySelector('[data-do=toBody]').disabled = !t.value.trim(); } if (t.dataset.set && t.tagName !== 'SELECT') { store[t.dataset.set] = t.value.trim(); persist(); } });
$app.addEventListener('change', e => { const d = e.target.dataset; if (d.toggle) { store[d.toggle] = e.target.checked; persist(); if (['largeText', 'reduceMotion', 'contrast'].includes(d.toggle)) document.documentElement.classList.toggle({ largeText: 'large', reduceMotion: 'still', contrast: 'contrast' }[d.toggle], e.target.checked); } if (d.set === 'number') { store.number = e.target.value; persist(); } });
$app.addEventListener('submit', e => { e.preventDefault(); const i = document.getElementById('msg'), v = i.value; i.value = ''; typed(v); });
const tick = () => { document.getElementById('clock').textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M/i, ''); };
tick(); setInterval(tick, 10000);
window.addEventListener('hashchange', render);
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
