// Calendar dates and times are UK wall-clock values. UTC arithmetic keeps dates stable across DST.
const addDays=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const monthOf=date=>date.slice(0,7);
const shiftMonth=(month,n)=>{
  const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7);
};
const lastDay=month=>addDays(shiftMonth(month,1)+'-01',-1);
const hourText=h=>String(Math.floor(h)).padStart(2,'0')+':'+String(Math.round(h%1*60)).padStart(2,'0');
const order=(a,b)=>a.date.localeCompare(b.date)||a.hour-b.hour;
const key=v=>v.date+'|'+v.hour;

// A strip of days, the free times of one day, and (for several lessons) a weekly repeat.
export function mountCalendar(container,{lang='en',today,kind,pupilCount,minutes,mode,api,onChange,initialRepeatCount=null}) {
  const t=lang==='pl'?{
    day:'Dzień',time:'Godzina',more:'Dalej →',repeat:'Powtarzaj co tydzień',once:'Bez powtarzania',weeks:'tygodni',
    chosen:'Wybrane lekcje',several:'Dotknij kilku godzin, aby dodać więcej lekcji.',remove:'Usuń',loading:'Ładowanie…',
    noDays:'Brak wolnych terminów.',failed:'Nie udało się pobrać terminów.',retry:'Spróbuj ponownie',
    limit:'Można wybrać do 48 lekcji w ciągu roku.',need:'Wybierz dzień i godzinę.',multiple:'Wybierz co najmniej dwie lekcje.',
    busy:'Zajęte',skip:'Pomiń te daty',quarters:'Pokaż też kwadranse'
  }:{
    day:'Day',time:'Time',more:'Later →',repeat:'Repeat weekly',once:'No repeat',weeks:'weeks',
    chosen:'Your lessons',several:'Tap more times to add more lessons.',remove:'Remove',loading:'Loading…',
    noDays:'No free times.',failed:'Could not load the times.',retry:'Try again',
    limit:'Choose up to 48 lessons within one year.',need:'Choose a day and time.',multiple:'Choose at least two lessons.',
    busy:'Taken',skip:'Skip these dates',quarters:'Show quarter hours'
  };
  const fmt=(date,options)=>new Intl.DateTimeFormat(lang==='pl'?'pl-PL':'en-GB',{...options,timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
  const dayText=d=>fmt(d,{weekday:'short',day:'numeric',month:'short'});
  const end=addDays(today,365);
  let options={kind,pupilCount,minutes}, picks=[], skipped=new Set(), active=null, message='';
  let weeks=initialRepeatCount>=2 ? initialRepeatCount : 1, through=monthOf(today);
  let quarterHours=false, days={}, invalid=new Set(), pending=true, failed=false, generation=0, alive=true, cache=new Map();
  const length=()=>options.minutes*options.pupilCount/60;
  const overlaps=(a,b)=>a.date===b.date && a.hour<b.hour+length() && b.hour<a.hour+length();
  const visits=()=>picks.flatMap(p=>Array.from({length:mode==='bundle'?weeks:1},(_,w)=>({date:addDays(p.date,w*7),hour:p.hour})))
    .filter(v=>!skipped.has(key(v))).sort(order);
  const fetchMonth=m=>{
    if(cache.has(m)) return cache.get(m);
    const promise=api('availability',{from:m+'-01',to:lastDay(m),...options}).then(r=>r.days);
    cache.set(m,promise);
    promise.catch(()=>{if(cache.get(m)===promise) cache.delete(m);});
    return promise;
  };
  const notify=()=>onChange?.(visits());
  const render=()=>{
    if(!alive) return;
    const scroll=container.querySelector('.days')?.scrollLeft || 0;
    const strip=Object.keys(days).sort().map(d=>
      '<button type="button" data-date="'+d+'" aria-pressed="'+(active===d)+'" aria-label="'+dayText(d)+'"'+
      (picks.some(p=>p.date===d)?' class="chosen"':'')+'><small>'+fmt(d,{weekday:'short'})+'</small><b>'+fmt(d,{day:'numeric'})+
      '</b><small>'+fmt(d,{month:'short'})+'</small></button>').join('');
    // Half hours keep the grid short; quarter hours are one tap away, and always shown when that is all there is.
    const all=days[active] || [], halves=all.filter(h=>Number.isInteger(h*2));
    const shown=quarterHours || !halves.length ? all : all.filter(h=>halves.includes(h) || picks.some(p=>p.date===active && p.hour===h));
    const extra=!quarterHours && shown.length<all.length ? '<button type="button" class="link" data-quarters="1">'+t.quarters+'</button>' : '';
    const times=shown.map(h=>{
      const slot={date:active,hour:h}, on=picks.some(p=>key(p)===key(slot));
      const clash=!on && mode==='bundle' && picks.some(p=>overlaps(p,slot));
      return '<button type="button" data-hour="'+h+'" aria-pressed="'+on+'"'+(clash?' disabled':'')+'>'+hourText(h)+'</button>';
    }).join('');
    const clashes=visits().filter(v=>invalid.has(key(v)));
    const chips=mode!=='bundle' || !picks.length ? '' :
      '<h3>'+t.chosen+' · '+visits().length+'</h3><ul class="chips">'+picks.map((p,i)=>
        '<li><button type="button" data-remove="'+i+'" aria-label="'+t.remove+' '+dayText(p.date)+' '+hourText(p.hour)+'">'+
        dayText(p.date)+' · '+hourText(p.hour)+(weeks>1?' · '+weeks+' '+t.weeks:'')+' <span aria-hidden="true">×</span></button></li>').join('')+'</ul>';
    const repeat=mode==='bundle' ? '<label class="inline">'+t.repeat+'<select id="calendar-repeat-count">'+
      Array.from({length:48},(_,i)=>'<option value="'+(i+1)+'"'+(weeks===i+1?' selected':'')+'>'+(i?(i+1)+' '+t.weeks:t.once)+'</option>').join('')+
      '</select></label>' : '';
    container.innerHTML='<h3>'+t.day+'</h3><div class="days">'+strip+
      (through<monthOf(end)?'<button type="button" class="more" data-more="1">'+t.more+'</button>':'')+'</div>'+
      (pending?'<p class="muted" role="status">'+t.loading+'</p>':'')+
      (!pending && !failed && !strip?'<p class="muted">'+t.noDays+'</p>':'')+
      (failed?'<p role="alert">'+t.failed+' <button type="button" data-retry="1">'+t.retry+'</button></p>':'')+
      (active && times?'<h3>'+t.time+' · '+dayText(active)+'</h3><div class="times">'+times+'</div>'+extra:'')+
      (mode==='bundle'?'<p class="muted">'+t.several+'</p>'+repeat+chips:'')+
      (clashes.length?'<p class="error" role="alert">'+t.busy+': '+clashes.map(v=>dayText(v.date)+' '+hourText(v.hour)).join(', ')+
        ' <button type="button" data-skip="1">'+t.skip+'</button></p>':'')+
      (message?'<p class="error" role="alert">'+message+'</p>':'');
    const list=container.querySelector('.days');if(list) list.scrollLeft=scroll;
  };
  const refresh=async()=>{
    const stamp=++generation;
    pending=true;failed=false;render();
    try {
      const strip={};
      // Skip forward past months with nothing free, so the strip is never empty for no reason.
      for(let m=monthOf(today);m<=through;m=shiftMonth(m,1)) {
        Object.assign(strip,await fetchMonth(m));
        if(m===through && !Object.keys(strip).length && through<monthOf(end) && through<shiftMonth(monthOf(today),3)) through=shiftMonth(through,1);
      }
      const bad=new Set(), seen=[];
      for(const v of visits()) {
        const free=v.date<=end ? await fetchMonth(monthOf(v.date)) : {};
        if(!free[v.date]?.includes(v.hour) || seen.some(s=>overlaps(s,v))) bad.add(key(v));
        seen.push(v);
      }
      if(!alive || stamp!==generation) return;
      days=strip;invalid=bad;pending=false;
      if(active && !days[active]) active=null;
      render();notify();
    } catch {
      if(!alive || stamp!==generation) return;
      pending=false;failed=true;render();
    }
  };
  const changed=()=>{message='';skipped=new Set();notify();return refresh();};
  const click=e=>{
    const b=e.target.closest('button');if(!b || b.disabled) return;
    const d=b.dataset;message='';
    if(d.quarters) {quarterHours=true;render();return;}
    if(d.date) {active=d.date;render();return;}
    if(d.more) {through=shiftMonth(through,1);refresh();return;}
    if(d.retry) {cache.clear();refresh();return;}
    if(d.remove!=null) {picks.splice(Number(d.remove),1);changed();return;}
    if(d.skip) {for(const k of invalid) skipped.add(k);invalid=new Set();notify();render();return;}
    if(d.hour!=null && active) {
      const slot={date:active,hour:Number(d.hour)}, at=picks.findIndex(p=>key(p)===key(slot));
      if(mode!=='bundle') picks=[slot];
      else if(at>=0) picks.splice(at,1);
      else if((picks.length+1)*weeks>48) {message=t.limit;render();return;}
      else picks.push(slot);
      changed();
    }
  };
  const change=e=>{
    if(e.target.id!=='calendar-repeat-count') return;
    const next=Number(e.target.value);
    if(picks.length*next>48) {message=t.limit;render();return;}
    weeks=next;changed();
  };
  container.addEventListener('click',click);container.addEventListener('change',change);
  refresh();
  return {
    getVisits:()=>visits(),
    isValid:()=>visits().length>0 && visits().length<=48 && !pending && !failed && invalid.size===0,
    explain:()=>{message=failed?t.failed:invalid.size?'':visits().length?t.multiple:t.need;render();},
    refreshAvailability:()=>{cache.clear();refresh();},
    setOptions:next=>{
      const {mode:nextMode,...rest}=next;
      if(nextMode && nextMode!==mode) {mode=nextMode;if(mode!=='bundle') {picks=picks.slice(0,1);weeks=1;}skipped=new Set();notify();}
      options={...options,...rest};cache.clear();message='';refresh();
    },
    destroy:()=>{alive=false;generation++;container.removeEventListener('click',click);container.removeEventListener('change',change);}
  };
}
