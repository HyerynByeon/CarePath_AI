/* CarePath AI: the rules behind the urgency level.
   This is a fixed set of rules, not an AI model, and it has not been reviewed by a clinician.
   When in doubt a rule picks the more urgent level. Sources are listed in README.md. */
(function (root) {
  const LEVELS = {
    low: { name: 'Low', title: 'Keep an eye on it', text: 'Nothing you told us matched the warning signs in this demo. See a doctor if it gets worse, doesn’t go away or worries you.', action: 'See care options' },
    medium: { name: 'Medium', title: 'Book a visit', text: 'Arrange to see a doctor in the next few days. Go sooner if anything gets worse.', action: 'Find a doctor' },
    high: { name: 'High', title: 'Get care today', text: 'Your symptoms should be checked by a professional today.', action: 'Find urgent care near me' },
    emergency: { name: 'Emergency', title: 'This may be an emergency', text: 'Please get help immediately.', action: 'Call' }
  };

  const RED_FLAGS = ['Trouble breathing', 'Chest pain or pressure', 'Fainting or confusion',
    'Sudden weakness, or trouble speaking or seeing', 'Bleeding that won’t stop',
    'Blood in vomit, or black stools', 'Fever with a stiff neck', 'Serious injury'];

  const EMERGENCY_WORDS = [
    /chest (pain|pressure|tight)|pain in (my |the )?chest|heart attack/i,
    /(can'?t|cannot|can not|trouble|hard to|difficulty|struggling to) breath|short(ness)? of breath|choking/i,
    /stroke|face (is )?droop|slurr|can'?t (speak|talk|see|move)|numb (on )?one side/i,
    /passed out|faint(ed|ing)|unconscious|seizure|convuls/i,
    /overdos|poison|swallowed (bleach|batter)/i,
    /(vomit|throw|cough)\w* (up )?blood|blood in (my )?vomit|won'?t stop bleeding|bleeding (a lot|heavily)/i,
    /worst headache|anaphyla|throat (is )?(closing|swelling)/i
  ];
  const CRISIS_WORDS = /suicid|kill (myself|me)|end (my|it) (life|all)|want to die|don'?t want to (live|be alive)|hurt(ing)? myself|self.?harm|cut(ting)? myself|better off dead/i;

  const norm = t => String(t || '').replace(/[’‘]/g, "'");
  function scan(text) {
    const t = norm(text);
    if (CRISIS_WORDS.test(t)) return 'crisis';
    return EMERGENCY_WORDS.some(r => r.test(t)) ? 'emergency' : null;
  }

  /* a = { region, side, flags[], start, onset, severity, trend, along[], pregnant, history[] } */
  function assess(a) {
    const why = [], sev = Number(a.severity) || 0, along = a.along || [];
    const has = x => along.includes(x);
    const order = ['low', 'medium', 'high', 'emergency'];
    let level = 'low';
    const raise = (to, reason) => { if (order.indexOf(to) > order.indexOf(level)) level = to; why.push({ level: to, reason }); };

    (a.flags || []).forEach(f => raise('emergency', f + ' is a warning sign that needs help right away.'));
    if (a.region === 'Chest') {
      if (a.onset === 'Suddenly' || sev >= 4 || has('Nausea') || has('Vomiting')) raise('emergency', 'Chest pain that is sudden, strong or comes with nausea can be serious.');
      else raise('high', 'Anything new in the chest should be checked, even when it is mild.');
    }
    if (a.onset === 'Suddenly' && sev >= 8) raise('emergency', 'Severe pain that starts suddenly needs help right away.');
    if (a.region === 'Abdomen') {
      if (sev >= 8 || (a.onset === 'Suddenly' && sev >= 5)) raise('emergency', 'Severe or very sudden pain in the abdomen needs help right away.');
      if (a.side === 'lower right') raise('high', 'Pain in the lower right of the abdomen can be a sign of appendicitis, so it should be checked today.');
      if (has('Vomiting') || has('Fever')) raise('high', 'Pain in the abdomen together with ' + (has('Fever') ? 'fever' : 'vomiting') + ' should be checked today.');
    }
    if (a.pregnant) raise('high', 'Being pregnant means symptoms should be checked sooner.');
    if (sev >= 7) raise('high', 'You rated it ' + sev + ' out of 10.');
    if (a.trend === 'Getting worse' && has('Fever')) raise('high', 'It is getting worse and you have a fever.');
    if (a.trend === 'Getting worse') raise('medium', 'It is getting worse.');
    if (sev >= 4 && sev < 7) raise('medium', 'You rated it ' + sev + ' out of 10.');
    if (a.start === 'Over a week ago') raise('medium', 'It has lasted for more than a week.');
    if (has('Fever')) raise('medium', 'You have a fever.');
    if (has('Vomiting')) raise('medium', 'You have been vomiting.');
    if ((a.history || []).length) raise('medium', 'You mentioned a medication or condition that a doctor should know about.');

    const rank = l => order.indexOf(l);
    why.sort((x, y) => rank(y.level) - rank(x.level));
    const seen = new Set();
    const reasons = why.map(w => w.reason).filter(r => !seen.has(r) && seen.add(r)).slice(0, 4);
    return { level, reasons };
  }
  const api = { LEVELS, RED_FLAGS, scan, assess };
  if (typeof module !== 'undefined') module.exports = api; else root.Triage = api;
})(this);
