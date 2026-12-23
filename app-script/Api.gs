// ================= Api.gs =================
// The web app: doGet (read events) and doPost (add / edit / delete / seen / dismissLog).
// Every request must include the API key.

const ALLOWED_FIELDS = ['title', 'date', 'start', 'end', 'category', 'note'];
const TIME_FORMAT = /^([01]\d|2[0-3]):[0-5]\d$/;   // 00:00 to 23:59
const ACTIONS = {
  add: apiAdd,
  edit: apiEdit,
  delete: apiDelete,
  seen: apiSeen,
  dismissLog: apiDismissLog,
};

// if there is any change from the dashboard then te post will happen
function pickAllowed(source){
  const clean = {};
  for(const field of ALLOWED_FIELDS){
    if(source[field]!==undefined){
      clean[field] = source[field];
    }
  }
  return clean;
}


// to add the apiRequest from the user
function apiAdd(req) {
  if (!req.event) return { ok: false, error: 'Missing event' };

  const input = pickAllowed(req.event);
  if (typeof input.title !== 'string' || input.title.trim() === '') {
    return { ok: false, error: 'Title is required' };
  }

  // Build a brand-new object: we decide every field
  const event = {
    title: input.title.trim(),
    date: input.date,
    start: input.start,
    end: input.end,
    category: input.category || 'other',
    note: input.note || '',
    source: 'manual',
    emailId: '',
    seen: true
  };

  if (!TIME_FORMAT.test(event.start) || !TIME_FORMAT.test(event.end)) {
    return { ok: false, error: 'Times must look like HH:MM' };
  }
  if (event.end <= event.start) {
    return { ok: false, error: 'End must be after start' };
  }

  if (!saveEvent(event)) {          // also checks the date (throws if bad)
    return { ok: false, error: 'Duplicate event' };
  }
  return { ok: true, event: event };   // event.id is filled in now
}


// edit any api
function apiEdit(req) {
  if (!req.id || !req.changes) return { ok: false, error: 'Missing id or changes' };

  const changes = pickAllowed(req.changes);

  if (changes.title !== undefined) {
    if (typeof changes.title !== 'string' || changes.title.trim() === '') {
      return { ok: false, error: 'Title is required' };
    }
    changes.title = changes.title.trim();
  }
  if ((changes.start !== undefined && !TIME_FORMAT.test(changes.start)) ||
      (changes.end !== undefined && !TIME_FORMAT.test(changes.end))) {
    return { ok: false, error: 'Times must look like HH:MM' };
  }

  const updated = updateEvent(req.id, changes);   // checks date + end > start
  if (updated === null) return { ok: false, error: 'Event not found' };
  return { ok: true, event: updated };
}


//delete the event from the request of the user
function apiDelete(req) {
  if (!req.id) return { ok: false, error: 'Missing id' };
  if (!deleteEvent(req.id)) return { ok: false, error: 'Event not found' };
  return { ok: true };
}

// markseen true from the user(api)
function apiSeen(req) {
  if (!Array.isArray(req.ids)) return { ok: false, error: 'ids must be a list' };
  return { ok: true, changed: markSeen(req.ids) };
}

function apiDismissLog(req){
  if(!Array.isArray(req.ids)) return {ok:false,error:'Ids must be a list'};
  return {ok:true, changed:dismissLog(req.ids)};
}


function jsonReply(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function loadEmailLog() {
  const text = PropertiesService.getScriptProperties().getProperty('emailLog');
  return (text === null) ? [] : JSON.parse(text);
}

function isRightKey(key){
  if(typeof key !== 'string'){
    return false;
  }

  const apiKey = PropertiesService.getScriptProperties().getProperty('API_KEY');
  if(!apiKey)return false;

  return key.trim() === apiKey;
}

function withLock(fn){
  const lock = LockService.getScriptLock();
  if(!lock.tryLock(10000)){
    return {ok:false,error:'Busy, please try again'}
  }
  try{
    return fn();
  }finally{
    lock.releaseLock();
  }
}

function doPost(e){
  try{
    let req;
    try{
      req = JSON.parse(e.postData.contents);
    }catch(parseErr){
      return jsonReply({ ok: false, error: 'Request is not valid JSON' });
    }
    if(req===null || typeof req !== 'object'){
      return jsonReply({ ok: false, error: 'Request is not valid JSON' });
    }

    if(!isRightKey(req.key)){
      return jsonReply({ ok: false, error: 'Wrong key' });
    }

    const handler = Object.prototype.hasOwnProperty.call(ACTIONS, req.action)
      ? ACTIONS[req.action]
      : undefined;
    if (!handler) {
      return jsonReply({ ok: false, error: 'Unknown action: ' + req.action });
    }

    const result = withLock(()=>handler(req));
    if(result.ok){
      result.events = loadAllEvents();
      result.emailLog = loadEmailLog();
    }
    return jsonReply(result);
  }catch(err){
    return jsonReply({ ok: false, error: err.message });
  }
}


function doGet(e){
  try{
    if(!isRightKey(e.parameter.key)){
      return jsonReply({ ok: false, error: 'Wrong key' });
    }
    return jsonReply({
      ok: true,
      events: loadAllEvents(),
      emailLog: loadEmailLog()
    });
  }catch(err){
    return jsonReply({ ok: false, error: err.message });
  }
}
