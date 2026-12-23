// ================= Parser.gs =================
// Turns one email (subject + body) into one timetable event.
// Main function: parseEmail(subject, body, receivedDate, emailId)
// Tests for everything here are in Tests.gs.

const NUMERIC_DATE = /\b(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?\b/g;
const MONTHS = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
const MONTH_WORD =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|' +
  'aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const DAY_MONTH = new RegExp(
  '\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*(' + MONTH_WORD + ')\\b(?:,?\\s+(\\d{4}))?', 'gi');
const MONTH_DAY = new RegExp(
  '\\b(' + MONTH_WORD + ')\\s*(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?', 'gi');
const RELATIVE_WORDS = [
  {pattern:/\bday after tomorrow\b/i, days:2,},
  {pattern:/\b(tomorrow|tmrw|tmr)\b/i, days:1,},
  {pattern:/\b(today|tonight)\b/i, days:0,}
];
const WEEKDAY_PATTERN = new RegExp(
  // full names, and short forms that aren't ordinary English words
  '\\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday|mon|tues|tue|thurs|thur|thu|fri)\\b' +
  // sat / sun / wed are also normal words, so only accept them after a date word
  '|\\b(?:on|this|next|coming|by|till|until)\\s+(sat|sun|wed)\\b',
  'i');
const WEEKDAYS = ['sun','mon','tue','wed','thu','fri','sat'];


const PREFIX = /^\s*(?:(?:re|fwd?)\s*:|\[[^\]]*\])\s*/i;
const PLACES = [
  'core lab complex',
  'main hall',
  'seminar hall',
  'auditorium',
  'library',
  'nescafe',
  'nescafé',
  'SAC',
  'PHC',
  'online',
  'zoom',
  'google meet',
  'LHTC',
  'DSA' // problem to consider if proff mentions DSA as subject then it would work like location??
];
const PLACE_PATTERN = new RegExp(
  '\\b(?:' + PLACES.map(p => p.replace(/ /g, '\\s+')).join('|') + ')(?![\\w])',
  'i'
);
const ROOM_PATTERNS = [
  // CR102, CR-102, NB 12, LT-2, LH3  (two-letter codes: a space is fine)
  /\b(?:CR|NB|LT|LH)\s*-?\s*\d{1,4}[a-z]?\b/i,

  // L102, L-102, B204  (one letter: capital only, no space, 2-4 digits, so "batch B 2027" doesn't match)
  /\b[LB]-?\d{2,4}[a-z]?\b/,

  // "first floor of CC", "2nd floor CC"
  /\b(?:ground|first|second|third|1st|2nd|3rd)\s+floor\s+(?:of\s+)?(?:the\s+)?CC\b(?!:)/i,

  // "CC", "CC first floor", "CC - 2nd floor"   (no i flag, see below)
  /\bCC\b(?!:)(?:\s*[-,]?\s*(?:ground|first|second|third|1st|2nd|3rd)\s+floor)?/,

  // "OAT", "behind OAT", "in front of OAT", "near the OAT", "OAT front"
  /\b(?:(?:behind|near|in\s+front\s+of)\s+(?:the\s+)?)?OAT\b(?:\s+(?:front|back|behind))?/i,

  // Room 104, Lab 4, Rm. 12B, Room No. 5
  /\b(?:room|rm|lab|hall)\.?\s*(?:no\.?\s*)?-?\s*[a-z]?\d{1,4}[a-z]?\b/i,

  // "main gate", "Gate 2", "Gate no. 3", "at the gate", "near the gate"
  /\b(?:main\s+gate|gate\s*(?:no\.?\s*)?\d{1,2}\b|(?:at|near|outside)\s+(?:the\s+)?(?:gate\s*(?:no\.?\s*)?\d{1,2}\b|gate\b))/i,

  // Everything in PLACES
  PLACE_PATTERN
];

const CANCELLED = /\b(?:cancell?ed|postponed)\b/i;


function parseEmail(subject, body, received ,emailId){
  let title = cleanTitle(subject);
  const text = title+'\n'+cleanBody(body);
  const date = findDate(text,received);
  if(date===null)return null;

  const category = findCategory(text);
  const time = findTime(text);
  const room = findRoom(text);

  const filled = applyDefaults(time,category,room);

  if(CANCELLED.test(text)){
    title = 'CANCELLED: '+title;
  }

  return {
    title,
    date,
    start: filled.start,
    end: filled.end,
    category,
    note: filled.note,
    source: 'email',
    emailId,
    seen: false
  }
}



//for defaults as time section needs start and end time and also mentions the note of the event we add in it 
function addMinutes(time, n) {
  const parts = time.split(':');                      
  let total = Number(parts[0]) * 60 + Number(parts[1]) + n;
  total = Math.min(total, 23 * 60 + 59); // never past 23:59
  const h = Math.floor(total / 60);
  const m = total % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

function applyDefaults(time, category, room) {
  let start, end;
  const noteParts = [room];

  if (time !== null && time.end !== null) {          
    start = time.start;
    end = time.end;
  } else if (time !== null) {                        
    start = time.start;
    end = addMinutes(time.start, 60);
  } else if (category === 'assignment') {            
    start = '23:00';
    end = '23:59';
  } else {
    start = '09:00';
    end = '10:00';
    noteParts.push('time not mentioned');
}

  // Drop empty parts, so there's no stray " · " when there's no room
  const note = noteParts.filter(p => p !== '').join(' · ');

  return { start: start, end: end, note: note };
}




//orderd like this cause i believe that in this order only there should be priorities
const CATEGORY_RULES = [
  { category: 'exam',       pattern: /\b(?:quiz(?:zes)?|exams?|tests?|viva|mid[\s-]?sem|end[\s-]?sem|mid[\s-]?terms?)\b/i },
  { category: 'assignment', pattern: /\b(?:assignments?|submit|submission|deadline|due(?!\s+to\b))\b/i },
  { category: 'class',      pattern: /\b(?:extra\s+class|class(?:es)?|lectures?|labs?|tutorials?)\b/i },
  { category: 'other',      pattern: /\b(?:clubs?|fest|events?|workshops?|seminars?|meetings?|meetup)\b/i }
];

//find category
function findCategory(text){
  for(const rule of CATEGORY_RULES){
    if(rule.pattern.test(text)){
      return rule.category;
    }
  }
  return 'other';
}

//find room
function findRoom(text){
  for(const pattern of ROOM_PATTERNS){
    const m = text.match(pattern);
    if(m!==null)return m[0];
  }
  return '';
}

//cleaning the body
// "On <date>, <name> wrote:" starts the quoted old email.
// Gmail sometimes splits that line in two, so allow at most ONE line break, never more.
const REPLY_HEADER = /^On [^\n]*(?:\n[^\n]*)?wrote:\s*$/m;

function cleanBody(body){
  const original = body || '';
  let text = original;                         // let: it gets new values below

  const cut = text.search(REPLY_HEADER);
  if (cut !== -1) {
    text = text.slice(0, cut);                 // keep only what's above the quoted email
  }

  text = text
    .split('\n')
    .filter(line => !line.trim().startsWith('>'))   // drop quoted lines
    .join('\n')
    .trim();

  if (text !== '') return text;

  // The email was ONLY quoted text (e.g. a forward): use that, without the header and > marks
  return original
    .replace(REPLY_HEADER, '')
    .split('\n')
    .map(line => line.replace(/^\s*>\s?/, ''))
    .join('\n')
    .trim();
}

//cleaning the tile to remove the re,fwd,[]
function cleanTitle(subject){
  let title = subject || '';
  let before;

  do{
    before=title;
    title = title.replace(PREFIX,'');
  }while(before!==title);

  title = title.replace(/\s+/g,' ').trim();

  if(title === '')return 'Email event';
  return title.slice(0,80);
}

//single time
const T = '(\\d{1,2})(?:([:.])(\\d{2}))?(?!\\d)\\s*(?:([ap])\\.?m\\b\\.?)?'; //hh:mm am/pm 
const SINGLE_TIME = new RegExp('\\b' + T, 'gi');//hh:mm am/pm 

//ranges
const RANGE = new RegExp('\\b' + T + '\\s*(?:to|till|until|-|–|—)\\s*' + T, 'gi');// start(hh:mm am/pm) -,to,until, end(hh:mm am/pm);

function to24(hour,minutes,ap){
  let h = Number(hour);
  const min = (minutes===undefined)?0:Number(minutes);

  if(ap!==undefined){
    ap = ap.toLowerCase();
    if(h<1 || h>12){
      return null;
    } 
    if(ap==='p' && h<12) h+=12;
    if(ap==='a' && h===12) h=0;
  }
  else{
    if(h>23)return null;
  }
  if(min>59)return null;

  return String(h).padStart(2,'0')+':'+String(min).padStart(2,'0');
}

function looksLikeTime(sep,ap){
  return ap!==undefined || sep===':';
}

function findRangeTime(text){
  for (const m of text.matchAll(RANGE)) {
    if (!looksLikeTime(m[2], m[4]) && !looksLikeTime(m[6], m[8])) continue;

    let ap1 = m[4];
    const ap2 = m[8];
    const borrowed = (ap1 === undefined && ap2 !== undefined);
    if (borrowed) ap1 = ap2;              

    let start = to24(m[1], m[3], ap1);
    const end = to24(m[5], m[7], ap2);
    if (start === null || end === null) continue;

    if (borrowed && start > end) {
      const opposite = (ap1.toLowerCase() === 'p') ? 'a' : 'p';
      start = to24(m[1], m[3], opposite);
      if (start === null) continue;
    }

    return { start, end };
  }
  return null;
}

function findSingleTime(text){
  for (const m of text.matchAll(SINGLE_TIME)){
    if (!looksLikeTime(m[2], m[4])) continue;   
    const start = to24(m[1], m[3], m[4]);
    if (start !== null) return { start: start, end: null };
  }
  return null;
}

function findTime(text){
  const range = findRangeTime(text);
  if(range!==null)return range;
  return findSingleTime(text);
}


function findWeekdayDate(text,received){

  const m = text.match(WEEKDAY_PATTERN);
  if(m===null)return null;

  const dayWord = m[1] || m[2];
  const target = WEEKDAYS.indexOf(dayWord.slice(0,3).toLowerCase());

  let daysAhead = (target-received.getDay()+7)%7;

  //daysAhead tell me kitna din age hoga and if same day jis din mail aya hai wo din ho the daysAhead=0 so wo next week ka day hoga
  if(daysAhead===0){
    daysAhead = 7;
  }

  // so aaj monday hai then it says ki (next friday) i will consider ki (nearest friday) ki baat ho rhi hai!!
  return dateToText(addDays(received,daysAhead));
}

function findRelativeDate(text, received){
  for(const rule of RELATIVE_WORDS){
    if(rule.pattern.test(text)){
      return dateToText(addDays(received,rule.days));
    }
  }
  return null;
}



function findDate(text,received) {
  const name = findMonthNameDate(text,received);
  if(name!==null){
    return name;
  }
  const numeric = findNumericDate(text,received);
  if(numeric!==null){
    return numeric;
  }

  const rel =  findRelativeDate(text,received);
  if(rel !== null)return rel;

  return findWeekdayDate(text,received);
}

function monthNumber(word){
  return MONTHS.indexOf(word.slice(0,3).toLowerCase())+1;
}

// "may" is also an ordinary word ("Group 2 may present"),
// so only treat it as the month when something shows it's a date
function isRealMonthWord(word, m, text) {
  if (word.toLowerCase() !== 'may') return true;           // every other month word is fine
  if (word[0] === 'M') return true;                         // written "May" with a capital
  if (/\d(?:st|nd|rd|th)/i.test(m[0])) return true;         // "3rd may"
  if (m[3] !== undefined) return true;                      // "2 may 2027" (has a year)
  const before = text.slice(0, m.index);
  return /\b(?:on|by|to|till|until|before|from)\s*$/i.test(before);   // "by 22 may"
}

function findMonthNameDate(text,received){
  // day then month
  for(const m of text.matchAll(DAY_MONTH)){
    if (!isRealMonthWord(m[2], m, text)) continue;
    const day = Number(m[1]);
    const month = monthNumber(m[2]);
    const year = resolveYear(m[3], month, day, received);
    const result = (year === null) ? null : makeDate(year, month, day);
    if (result !== null) return result;
  }

  //month then day
  for(const m of text.matchAll(MONTH_DAY)){
    if (!isRealMonthWord(m[1], m, text)) continue;
    const month = monthNumber(m[1]);
    const day = Number(m[2]);
    const year = resolveYear(m[3], month, day, received);
    const result = (year === null) ? null : makeDate(year, month, day);
    if (result !== null) return result;
  }

  return null;
}

function resolveYear(yearText,month,day,received){
  if(yearText === undefined){
    let year = received.getFullYear();

    // need to add the possibility of next year
    const candidate = new Date(year, month - 1, day);
    const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
    if (received - candidate > THIRTY_DAYS) {
      year = year + 1;
    }
    
    return year;
  }
  else if(yearText.length === 4){
    return Number(yearText);
  }
  else if(yearText.length === 2){
    return 2000+Number(yearText);
  }
  return null;
}

function findNumericDate(text, received){
  for(const m of text.matchAll(NUMERIC_DATE)){
    // skipping the 10.30 or 9.30 am and pm 
    const after = text.slice(m.index + m[0].length);
    if (/^\s*[ap]\.?m\b/i.test(after)) {
      continue;
    }

    const day = Number(m[1]);
    const month = Number(m[2]);
    let year = resolveYear(m[3],month,day,received);
    const result = makeDate(year,month,day);
    if (result !== null) {
      return result;
    }
  }
  return null;
}

function addDays(date,n){
  return new Date(date.getFullYear(),date.getMonth(),date.getDate() + n); 
}

function dateToText(date){
  return makeDate(date.getFullYear(),date.getMonth()+1,date.getDate());
}

function makeDate(y,m,d){
  const text = y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
  if(!isValidDate(text)){
    return null;
  }
  return text;
}
