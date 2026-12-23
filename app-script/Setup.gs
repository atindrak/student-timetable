// ================= Setup.gs =================
// First-time setup, the automatic trigger, and a tool to look at saved data.

// Run this ONCE after copying the project. Safe to run again.
function firstTimeSetup() {
  // 1. API key and email log
  setup();

  // 2. Gmail labels: use them if they exist, create them if not
  GmailApp.getUserLabelByName(LABEL_NAME) || GmailApp.createLabel(LABEL_NAME);
  GmailApp.getUserLabelByName(DONE_LABEL_NAME) || GmailApp.createLabel(DONE_LABEL_NAME);

  // 3. Automatic sync every 15 minutes
  createTriggers();

  // 4. Tell the user what to do next
  const key = PropertiesService.getScriptProperties().getProperty('API_KEY');
  Logger.log('Setup done.');
  Logger.log('Your key is: ' + key);
  Logger.log('Next: deploy as a web app (see guide step 5), then paste the URL and this key into the dashboard Settings.');
  Logger.log('Also make sure a Gmail filter adds the "' + LABEL_NAME + '" label to your college emails (guide step 3).');
}




function setup() {
  const props = PropertiesService.getScriptProperties();

  if(props.getProperty('API_KEY')===null){
    props.setProperty('API_KEY',Utilities.getUuid());
  }  

  if(props.getProperty('emailLog')===null){
    props.setProperty('emailLog',JSON.stringify([]));
  }

  Logger.log('API_KEY: '+props.getProperty('API_KEY'));
}

// this will show data stored in json format in the scriptProperties.
// that is the key, events and the email log  
function showData(){
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();

  const names = Object.keys(all);

  if(names.length===0){
    Logger.log('No properties saved yet');
    return;
  }
  for(const name of names){
    Logger.log(name+'='+all[name]);
  }
}

// this will delete the sync that we have with the dashBoard (should be used before editing the file)
function removeTriggers(){
  const triggers = ScriptApp.getProjectTriggers();
  let removed = 0;

  for (const trigger of triggers) {
    if (trigger.getHandlerFunction() === 'syncForReal') {
      ScriptApp.deleteTrigger(trigger);
      removed++;
    }
  }

  Logger.log('Removed '+removed+' triggers(s)');
}


// craetes the sync
function createTriggers(){
  removeTriggers();

  ScriptApp.newTrigger('syncForReal')
           .timeBased()
           .everyMinutes(15)
           .create();

  Logger.log('Trigger Installed');
}









