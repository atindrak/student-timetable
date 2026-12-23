// ================= Storage.gs =================
// The only code that reads or writes saved data (Script Properties).
// Events are saved one month per property: events_2026-12, events_2027-01, ...

// Turns "2026-12-15" into "events_2026-12"
function monthKey(dateString) {
  return 'events_' + dateString.slice(0, 7);
}

function loadMonth(key) {
  const props = PropertiesService.getScriptProperties();
  const text = props.getProperty(key);
  if (text === null) {
    return [];
  }
  return JSON.parse(text);
}

function saveMonth(key, events) {
  const text = JSON.stringify(events);
  if (text.length > 8000) {
    throw new Error('Month too full: ' + key);
  }
  PropertiesService.getScriptProperties().setProperty(key, text);
}

function saveEvent(event) {
  if (!isValidDate(event.date)) {
    throw new Error('Invalid date: ' + event.date);
  }
  const key = monthKey(event.date);
  const events = loadMonth(key);

  if(event.emailId && events.some(e => e.emailId === event.emailId)){
    return false;
  }
  if (!event.id) {
    event.id = Utilities.getUuid();
  }
  events.push(event);
  saveMonth(key, events);
  return true;
}

//overwrite the contents if the emialID is same!!
function logEmail(entry) {
  const props = PropertiesService.getScriptProperties();
  const text = props.getProperty('emailLog');
  let log = (text === null) ? [] : JSON.parse(text);

  const index = log.findIndex(e => e.emailId === entry.emailId);

  if(index!==-1){
    log[index] = entry;
  }
  else{
    log.push(entry); // array of emailLogs.
  }
  log = log.slice(-50); // only (end --> as works in scripts properities) 50 new emailLogs will be the one we get. 
  props.setProperty('emailLog', JSON.stringify(log));
}

function isLogged(emailId) {
  const text = PropertiesService.getScriptProperties().getProperty('emailLog');
  if (text === null) return false;
  const log = JSON.parse(text);
  return log.some(e => e.emailId === emailId);
}

function dismissLog(emailIds){
  const props = PropertiesService.getScriptProperties();
  const text = props.getProperty('emailLog');
  if(text===null)return 0;

  const log = JSON.parse(text);
  let changed = 0;
  for(const entry of log){
    if(emailIds.includes(entry.emailId) && entry.dismissed !== true){
      entry.dismissed = true;
      changed++;
    }
  }

  if(changed>0){
    props.setProperty('emailLog',JSON.stringify(log));
  }
  return changed;
}

function isValidDate(dateString) {
  if (typeof dateString !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
    return false;
  }
  const [y, m, d] = dateString.split('-').map(Number);   
  const date = new Date(y, m - 1, d);                    
  return date.getFullYear() === y &&
         date.getMonth() === m - 1 &&
         date.getDate() === d;                           
}

//api keys
// all the keys that have months name in it are going to get stored..
function allMonthKeys(){
  const props = PropertiesService.getScriptProperties().getProperties();
  return Object.keys(props).filter(key => key.startsWith('events_'));
}

function loadAllEvents(){
  let all = [];
  for(const key of allMonthKeys()){
    all = all.concat(loadMonth(key));
  }

  all.sort((a,b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start)); // sorted the evnets acc to date and then time
  return all;
}

function findEvent(id){
  for(const key of allMonthKeys()){
    const events = loadMonth(key);
    const index = events.findIndex(e => e.id===id);
    if(index !== -1){
      return {key,events,index};
    }    
  }
  return null;
}

function deleteEvent(id){
  const found = findEvent(id);
  if(found === null)return false;

  found.events.splice(found.index,1);
  saveMonth(found.key,found.events);
  return true;
} 


function markSeen(ids) {
  let changed = 0;
  for (const key of allMonthKeys()) {
    const events = loadMonth(key);
    let monthChanged = false;
    for (const e of events) {
      if (ids.includes(e.id) && e.seen !== true) {
        e.seen = true;
        changed++;
        monthChanged = true;
      }
    }
    if (monthChanged) {
      saveMonth(key, events);
    }
  }
  return changed;
}


function updateEvent(id, changes) {
  const found = findEvent(id);
  if (found === null) return null;

  const old = found.events[found.index];
  const updated = { ...old, ...changes, id: old.id };

  if (!isValidDate(updated.date)) {
    throw new Error('Invalid date: ' + updated.date);
  }
  if (updated.end <= updated.start) {
    throw new Error('End must be after start');
  }

  const newKey = monthKey(updated.date);

  if (newKey === found.key) {
    found.events[found.index] = updated;
    saveMonth(found.key, found.events);
  } else {
    const newMonth = loadMonth(newKey);
    newMonth.push(updated);
    saveMonth(newKey, newMonth);

    found.events.splice(found.index, 1);
    saveMonth(found.key, found.events);
  }
  return updated;
}

