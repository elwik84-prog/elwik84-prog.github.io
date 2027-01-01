// Calendar dates and times are UK wall-clock values. UTC arithmetic keeps dates stable across DST.
const addDays=(date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const monthOf=date=>date.slice(0,7);
const shiftMonth=(month,n)=>{
  const d=new Date(month+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,7);
};
const lastDay=month=>addDays(shiftMonth(month,1)+'-01',-1);
const hourText=h=>String(Math.floor(h)).padStart(2,'0')+':'+String(Math.round(h%1*60)).padStart(2,'0');
const order=(a,b)=>a.date.localeCompare(b.date)||a.hour-b.hour;

export function mountCalendar(container,{lang='en',today,kind,pupilCount,minutes,mode,api,onChange,initialRepeatCount=null}) {
  const t=lang==='pl'?{
    legend:'Zielony · dostępne, granatowy · wybrane',month:'Miesiąc',prev:'Poprzedni miesiąc',next:'Następny miesiąc',date:'Wybierz dzień',times:'Dostępne godziny',
    repeat:'Powtarzaj co tydzień',repeatCount:'Liczba tygodni',selected:'Wybrane lekcje',empty:'Wybierz dzień i godzinę.',
    add:'Dodaj',edit:'Zmień',remove:'Usuń',cancel:'Anuluj zmianę',loading:'Ładowanie dostępności…',
    noTimes:'Brak dostępnych godzin.',unavailable:'Termin niedostępny lub nakłada się na inną lekcję.',
    failed:'Nie udało się pobrać terminów.',retry:'Spróbuj ponownie',limit:'Można wybrać do 48 lekcji w ciągu roku.',
    need:'Wybierz co najmniej jedną dostępną lekcję.',multiple:'Wybierz co najmniej dwie lekcje.',uk:'Godziny według czasu UK',days:['Pn','Wt','Śr','Cz','Pt','So','Nd']
  }:{
    legend:'Green · available, navy · selected',month:'Month',prev:'Previous month',next:'Next month',date:'Choose a date',times:'Available times',
    repeat:'Repeat weekly',repeatCount:'Number of weeks',selected:'Selected lessons',empty:'Choose a date and time.',
    add:'Add',edit:'Edit',remove:'Remove',cancel:'Cancel editing',loading:'Loading availability…',
    noTimes:'No available times.',unavailable:'This time is unavailable or overlaps another lesson.',
    failed:'Could not load availability.',retry:'Try again',limit:'Choose up to 48 lessons within one year.',
    need:'Choose at least one available lesson.',multiple:'Choose at least two lessons.',uk:'UK local time',days:['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
  };
  const locale=lang==='pl'?'pl-PL':'en-GB';
  const fmt=(date,options)=>new Intl.DateTimeFormat(locale,{...options,timeZone:'UTC'}).format(new Date(date+'T00:00:00Z'));
  const dateText=d=>fmt(d,{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  const end=addDays(today,365);
  let month=monthOf(today), active=null, selected=[], editing=-1, repeat=mode==='bundle' && initialRepeatCount>=2, repeatCount=initialRepeatCount || 4;
  let options={kind,pupilCount,minutes}, cache=new Map(), generation=0, alive=true, message='', pending=false;
  const fetchMonth=m=>{
    if(cache.has(m)) return cache.get(m);
    const promise=api('availability',{from:m+'-01',to:lastDay(m),...options}).then(r=>r.days);
    cache.set(m,promise);
    promise.catch(()=>{if(cache.get(m)===promise) cache.delete(m);});
    return promise;
  };
  const overlaps=(a,b)=>a.date===b.date && a.hour<b.hour+(options.minutes*options.pupilCount)/60 &&
    b.hour<a.hour+(options.minutes*options.pupilCount)/60;
  const collision=(s,i=-1,values=selected)=>values.some((v,j)=>j!==i && overlaps(s,v));
  const status=(s,i,days)=>!days?.[s.date]?.includes(s.hour) || collision(s,i);
  const allowedMonth=m=>m>=monthOf(today) && m<=monthOf(end);
  let currentDays=null, invalid=new Set(), failed=false;
  const notify=()=>onChange?.(selected.map(v=>({...v})));
  const render=()=>{
    if(!alive) return;
    const first=month+'-01', offset=(new Date(first+'T00:00:00Z').getUTCDay()+6)%7;
    const num=Number(lastDay(month).slice(-2));
    const cells=Array.from({length:offset},()=>'<span aria-hidden="true"></span>');
    for(let n=1;n<=num;n++) {
      const date=addDays(first,n-1), has=!!currentDays?.[date]?.length, chosen=selected.some(v=>v.date===date);
      cells.push('<button type="button" class="calendar-day'+(chosen?' chosen':'')+(active===date?' active':'')+
        '" data-date="'+date+'" aria-label="'+dateText(date)+'" aria-pressed="'+(active===date)+'"'+
        (!has && !chosen?' disabled':'')+'>'+n+'</button>');
    }
    const times=active ? currentDays?.[active] || [] : [];
    const repeatUi=mode==='bundle' && editing<0 ?
      '<label class="calendar-check"><input type="checkbox" id="calendar-repeat"'+(repeat?' checked':'')+'> '+t.repeat+'</label>'+
      (repeat?'<label>'+t.repeatCount+'<input id="calendar-repeat-count" type="number" min="2" max="48" value="'+repeatCount+'"></label>':''):'';
    const selectedHtml=selected.map((v,i)=>'<li'+(invalid.has(i)?' class="calendar-invalid"':'')+'><span>'+dateText(v.date)+' · '+hourText(v.hour)+
      (invalid.has(i)?'<small>'+t.unavailable+'</small>':'')+'</span><span class="calendar-actions">'+
      '<button type="button" data-edit="'+i+'">'+t.edit+'</button><button type="button" data-remove="'+i+'">'+t.remove+'</button></span></li>').join('');
    container.innerHTML='<div class="lesson-calendar"><div class="calendar-nav">'+
      '<button type="button" data-nav="-1" aria-label="'+t.prev+'"'+(!allowedMonth(shiftMonth(month,-1))?' disabled':'')+'>‹</button>'+
      '<strong aria-live="polite">'+fmt(first,{month:'long',year:'numeric'})+'</strong>'+
      '<button type="button" data-nav="1" aria-label="'+t.next+'"'+(!allowedMonth(shiftMonth(month,1))?' disabled':'')+'>›</button></div>'+
      '<p class="muted calendar-legend">'+t.legend+'</p><div class="calendar-grid">'+t.days.map(d=>'<span class="calendar-weekday">'+d+'</span>').join('')+cells.join('')+'</div>'+
      (pending?'<p role="status">'+t.loading+'</p>':failed?'<p role="alert">'+t.failed+' <button type="button" data-retry="1">'+t.retry+'</button></p>':'')+
      '<div class="calendar-times"><h3>'+t.times+'</h3><p class="muted">'+t.uk+(active?' · '+dateText(active):'')+'</p>'+repeatUi+
      (editing>=0?'<button type="button" data-cancel="1">'+t.cancel+'</button>':'')+
      (active && !pending ? (times.length?'<div class="calendar-time-grid">'+times.map(h=>{
        const slot={date:active,hour:h}, chosen=selected.some(v=>v.date===active && v.hour===h);
        const blocked=editing<0 && mode!=='single' && mode!=='redeem' && collision(slot);
        return '<button type="button" data-hour="'+h+'" aria-pressed="'+chosen+'"'+(blocked?' disabled':'')+'>'+hourText(h)+'</button>';
      }).join('')+'</div>':'<p>'+t.noTimes+'</p>'):'<p>'+t.date+'</p>')+'</div>'+
      '<h3>'+t.selected+' · '+selected.length+'</h3>'+
      (selectedHtml?'<ul class="calendar-selection">'+selectedHtml+'</ul>':'<p class="muted">'+t.empty+'</p>')+
      (message?'<p class="error" role="alert" id="calendar-message"></p>':'')+'</div>';
    if(message) container.querySelector('#calendar-message').textContent=message;
  };
  const refresh=async()=>{
    const stamp=++generation;
    pending=true;failed=false;currentDays=null;invalid=new Set();render();
    try {
      const months=[...new Set([month,...selected.map(v=>monthOf(v.date))])];
      const loaded=await Promise.all(months.map(async m=>[m,await fetchMonth(m)]));
      if(!alive || stamp!==generation) return;
      const byMonth=new Map(loaded);currentDays=byMonth.get(month);
      selected.forEach((v,i)=>{if(status(v,i,byMonth.get(monthOf(v.date)))) invalid.add(i);});
      if(!active || monthOf(active)!==month) active=null;
      pending=false;render();
    } catch {
      if(!alive || stamp!==generation) return;
      pending=false;failed=true;render();
    }
  };
  const changed=()=>{message='';selected.sort(order);notify();refresh();};
  const click=e=>{
    const b=e.target.closest('button');if(!b || b.disabled) return;
    const d=b.dataset;message='';
    if(d.nav) {month=shiftMonth(month,Number(d.nav));active=null;refresh();return;}
    if(d.retry) {cache.clear();refresh();return;}
    if(d.date) {active=d.date;render();return;}
    if(d.cancel) {editing=-1;render();return;}
    if(d.remove!=null) {selected.splice(Number(d.remove),1);editing=-1;changed();return;}
    if(d.edit!=null) {
      editing=Number(d.edit);active=selected[editing].date;month=monthOf(active);repeat=false;refresh();return;
    }
    if(d.hour!=null && active) {
      const slot={date:active,hour:Number(d.hour)};
      const base=editing>=0 ? selected.filter((_,i)=>i!==editing) :
        (mode==='single'||mode==='redeem'?[]:selected);
      const n=repeat && editing<0 && mode==='bundle'?repeatCount:1;
      const additions=Array.from({length:n},(_,i)=>({date:addDays(slot.date,i*7),hour:slot.hour}));
      if(base.length+additions.length>48 || additions.some(v=>v.date>end)) {message=t.limit;render();return;}
      if(additions.some(v=>base.some(s=>overlaps(v,s)))) {message=t.unavailable;render();return;}
      selected=[...base,...additions];editing=-1;changed();
    }
  };
  const change=e=>{
    if(e.target.id==='calendar-repeat') {repeat=e.target.checked;render();}
    if(e.target.id==='calendar-repeat-count') {
      repeatCount=Math.max(2,Math.min(48,Math.trunc(Number(e.target.value)||2)));render();
    }
  };
  container.addEventListener('click',click);container.addEventListener('change',change);
  refresh();
  return {
    getVisits:()=>selected.map(v=>({...v})),
    isValid:()=>selected.length>0 && !pending && !failed && invalid.size===0 && editing<0,
    explain:()=>{message=failed?t.failed:invalid.size?t.unavailable:mode==='bundle' && selected.length===1?t.multiple:t.need;render();},
    refreshAvailability:()=>{cache.clear();refresh();},
    setOptions:next=>{options={...options,...next};cache.clear();message='';refresh();},
    destroy:()=>{alive=false;generation++;container.removeEventListener('click',click);container.removeEventListener('change',change);}
  };
}
