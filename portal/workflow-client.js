import {placePicker,travelReady} from './place-picker.mjs';
import { mountCalendar } from './calendar.mjs';
import { pricing, quoteLessons, reviewPriceRows, money, formatHour, calculatorSelection, calculatorParams } from './pricing.mjs';
const app = document.getElementById('app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
const page = document.body.dataset.page;
const lang = new URLSearchParams(location.search).get('lang') === 'pl' ? 'pl' : 'en';
const words = {
  en: {
    title:'Request piano lessons',
    home:'Lesson portal', book:'Book a lesson', owner:'Owner workspace', sample:'Try a sample signature',
    intro:'Choose your lesson dates and times. They are held for you, and Elwira will confirm them or suggest another time.',
    contact:'Parent or guardian name', email:'Contact email', area:'Town or postcode', kind:'Visit type',
    individual:'Individual', siblings:'Siblings', length:'Minutes per pupil', count:'Number of visits', tierLabel:'Recurring lesson discounts', visitUnit:'visits', base:'Base lesson price per visit', siblingSaving:'Sibling saving per visit', recurring:'Recurring saving per visit', perVisit:'Lesson price per visit',
    pupil:'Pupil first name', start:'First week beginning (Monday)', weeks:'Number of weeks', frequency:'Visits per week',
    slot:'Weekly time', choose:'Choose a time', estimate:'Estimated lesson total', visits:'visits',
    travel:'Travel is extra at 50p per mile per visit, up to 30 miles. Elwira confirms the billable distance.',
    consent:'I am the parent or guardian and agree to submit this request.', submit:'Send request',
    sent:'Your time is held', pending:'Elwira will confirm it, decline it or suggest another time. Keep this private link to check and reply.',
    login:'Owner sign-in', key:'Private owner access key', signin:'Sign in', signout:'Sign out',
    requests:'Booking requests', none:'No records yet.', status:'Status', confirm:'Confirm booking and create invitation',
    decline:'Decline request', cancel:'Cancel booking', replace:'Replace unsigned invitation',
    tutor:'Tutor or business name', businessAddress:'Business address', businessEmail:'Business email',
    location:'Agreed lesson location', miles:'Billable miles per visit', payment:'Payment terms',
    cancellation:'Cancellation arrangements', supervision:'Supervision and handover', total:'Agreed total',
    invite:'Private invitation — copy and share manually', copy:'Copy link', copied:'Copied',
    agreement:'Agreement', download:'Download copy', review:'Review your agreement', details:'Lesson details',
    schedule:'Schedule (UK time)', fee:'Lesson fee per visit', travelFee:'Travel per visit', first:'First lesson',
    customer:'Customer', terms:'Terms', sign:'Electronic signature', fullname:'Type your full name',
    accept:'I intend to sign and accept this agreement.', authority:'I am the parent or guardian and have authority to agree.',
    early:'I expressly request an early start and understand the cancellation consequences described in the terms.',
    signed:'Agreement signed', at:'Signed at (UTC)', signButton:'Sign agreement',
    teaching:'Teaching summary', hours:'teaching hours', week:'This week', month:'This month', family:'By family',
    record:'Record a completed visit', select:'Select a signed visit', minutes:'Minutes taught', progress:'Progress and next steps',
    save:'Save visit', history:'Visit history', legacy:'Earlier agreements and records', back:'Back',
    confirmCheck:'I have checked travel, availability and the safeguarding arrangements.',
    noSlots:'No available times', error:'Something went wrong. Check the details or try again.',
    conflict:'A selected time is no longer available. Choose another time.',
    invalid:'Please check all required details and try again.', confirmAction:'Confirm this action?',
    language:'Polski'
  },
  pl: {
    title:'Zapytaj o lekcje fortepianu',
    home:'Portal lekcji', book:'Zarezerwuj lekcję', owner:'Panel nauczyciela', sample:'Wypróbuj podpis',
    intro:'Wybierz daty i godziny lekcji. Zarezerwujemy je dla Ciebie, a Elwira je potwierdzi lub zaproponuje inny termin.',
    contact:'Imię i nazwisko rodzica lub opiekuna', email:'Adres e-mail', area:'Miejscowość lub kod pocztowy',
    kind:'Rodzaj wizyty', individual:'Indywidualna', siblings:'Rodzeństwo', length:'Minuty na ucznia', count:'Liczba wizyt', tierLabel:'Rabaty za cykl lekcji', visitUnit:'wizyt', base:'Cena podstawowa za wizytę', siblingSaving:'Rabat dla rodzeństwa za wizytę', recurring:'Rabat za cykl za wizytę', perVisit:'Cena lekcji za wizytę',
    pupil:'Imię ucznia', start:'Pierwszy tydzień od poniedziałku', weeks:'Liczba tygodni', frequency:'Wizyty w tygodniu',
    slot:'Termin tygodniowy', choose:'Wybierz termin', estimate:'Szacowana cena lekcji', visits:'wizyt',
    travel:'Dojazd dodatkowo 50 pensów za milę na wizytę, do 30 mil. Elwira potwierdzi odległość.',
    consent:'Jestem rodzicem lub opiekunem i zgadzam się wysłać zapytanie.', submit:'Wyślij zapytanie',
    sent:'Termin jest dla Ciebie zarezerwowany', pending:'Elwira go potwierdzi, odrzuci lub zaproponuje inny. Zachowaj ten prywatny link, aby sprawdzić odpowiedź.',
    login:'Logowanie nauczyciela', key:'Prywatny klucz dostępu', signin:'Zaloguj się', signout:'Wyloguj się',
    requests:'Zapytania o lekcje', none:'Brak zapisów.', status:'Status', confirm:'Potwierdź i utwórz zaproszenie',
    decline:'Odrzuć zapytanie', cancel:'Anuluj rezerwację', replace:'Zastąp niepodpisane zaproszenie',
    tutor:'Nauczyciel lub firma', businessAddress:'Adres firmy', businessEmail:'E-mail firmy',
    location:'Uzgodnione miejsce lekcji', miles:'Mile dojazdu na wizytę', payment:'Warunki płatności',
    cancellation:'Zasady odwołania', supervision:'Nadzór i przekazanie dziecka', total:'Uzgodniona kwota',
    invite:'Prywatny link — skopiuj i przekaż samodzielnie', copy:'Kopiuj link', copied:'Skopiowano',
    agreement:'Umowa', download:'Pobierz kopię', review:'Sprawdź umowę', details:'Szczegóły lekcji',
    schedule:'Terminy (czas UK)', fee:'Cena lekcji za wizytę', travelFee:'Dojazd za wizytę', first:'Pierwsza lekcja',
    customer:'Klient', terms:'Warunki', sign:'Podpis elektroniczny', fullname:'Wpisz imię i nazwisko',
    accept:'Chcę podpisać i akceptuję tę umowę.', authority:'Jestem rodzicem lub opiekunem i mam uprawnienia do zawarcia umowy.',
    early:'Wyraźnie proszę o wcześniejsze rozpoczęcie i rozumiem skutki odstąpienia opisane w warunkach.',
    signed:'Umowa podpisana', at:'Podpisano (UTC)', signButton:'Podpisz umowę',
    teaching:'Podsumowanie nauczania', hours:'godzin nauczania', week:'Ten tydzień', month:'Ten miesiąc', family:'Według rodziny',
    record:'Zapisz odbytą wizytę', select:'Wybierz podpisaną wizytę', minutes:'Minuty nauki', progress:'Postępy i dalsze kroki',
    save:'Zapisz wizytę', history:'Historia wizyt', legacy:'Wcześniejsze umowy i zapisy', back:'Wróć',
    confirmCheck:'Sprawdzono dojazd, dostępność i zasady bezpieczeństwa.',
    noSlots:'Brak wolnych terminów', error:'Wystąpił błąd. Sprawdź dane lub spróbuj ponownie.',
    conflict:'Wybrany termin jest już niedostępny. Wybierz inny.',
    invalid:'Sprawdź wymagane dane i spróbuj ponownie.', confirmAction:'Potwierdzić tę czynność?',
    language:'English'
  }
};
let w = words[lang];
const api = async (action, data={}) => {
  const r = await fetch('/portal/api/' + action, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data), credentials:'same-origin' });
  const result = await r.json();
  if (!r.ok) throw Object.assign(new Error(result.error), { status:r.status });
  return result;
};
const url = p => '/portal/' + p + '?lang=' + lang;
// Back and breadcrumbs lead out to the website, so nobody is stuck inside the portal.
const siteHome = () => lang === 'pl' ? '/pl/' : '/';
const nav = title => '<nav class="portal-nav"><button type="button" class="plain" id="portal-back">← ' + (lang === 'pl' ? 'Wstecz' : 'Back') + '</button><a class="brand" href="' + siteHome() + '">Elwira Kitala</a><a href="' +
  location.pathname + '?lang=' + (lang === 'en' ? 'pl' : 'en') +
  (page==='book' && location.search.includes('plan=') ? '&amp;' + calculatorParams(calculatorSelection(new URLSearchParams(location.search))) : '') +
  '">' + w.language + '</a></nav><nav class="crumbs" aria-label="' + (lang === 'pl' ? 'Okruszki' : 'Breadcrumb') + '"><ol><li><a href="' + siteHome() + '">' +
  (lang === 'pl' ? 'Strona główna' : 'Home') + '</a></li>' +
  (['book', 'request', 'home'].includes(page) ? '' : '<li><a href="/portal/?lang=' + lang + '">' + w.home + '</a></li>') +
  '<li aria-current="page">' + title + '</li></ol></nav>';
const start = title => {
  document.documentElement.lang = lang;
  document.getElementById('portal-header').innerHTML = nav(title);
  // Goes back within the site; from an email link there is nothing to go back to, so it goes home.
  document.getElementById('portal-back').onclick = () => {
    if (history.length > 1 && document.referrer.startsWith(location.origin + '/')) history.back();
    else location.assign(siteHome());
  };
  app.innerHTML = '<h1>' + title + '</h1>';
};
const error = e => {
  let p = document.getElementById('portal-error');
  if (!p) { p = document.createElement('p'); p.id='portal-error'; p.className='error'; p.setAttribute('role','alert'); app.append(p); }
  p.textContent = e.status === 409 ? w.conflict : lang === 'en' ? (e.message || w.error) : w.invalid;
  p.scrollIntoView({block:'nearest'});
};
const field = (label, name, value='', type='text', extra='') => '<label>' + esc(label) +
  '<input name="' + name + '" type="' + type + '" value="' + esc(value) + '" required ' + extra + '></label>';
const select = (label, name, options) => '<label>' + esc(label) + '<select name="' + name + '" required>' +
  options.map(([v,l]) => '<option value="' + esc(v) + '">' + esc(l) + '</option>').join('') + '</select></label>';
const checked = (name, label) => '<label class="check"><input type="checkbox" required name="' + name + '">' + esc(label) + '</label>';
const formData = f => Object.fromEntries(new FormData(f));
const bind = (selector, fn) => { const el = document.querySelector(selector); if (el) el.onclick = async () => { try { await fn(); } catch(e) { error(e); } }; };
const submit = (selector, fn) => { const el = document.querySelector(selector); el.onsubmit = async e => {
  e.preventDefault(); const button = el.querySelector('button[type=submit]'); if (button) button.disabled=true;
  try { await fn(el); } catch(err) { error(err); } finally { if (button) button.disabled=false; }
}; };
const iso = d => d.toISOString().slice(0,10);
const ukDate = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/London', year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value])); return p.year+'-'+p.month+'-'+p.day; };
const nextMonday = () => { const d = new Date(ukDate()+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()+((8-d.getUTCDay())%7 || 7)); return iso(d); };
const weekStart = () => { const d = new Date(ukDate()+'T00:00:00Z'); d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7); return iso(d); };
const dayNames = lang === 'pl' ? ['Poniedziałek','Wtorek','Środa','Czwartek','Piątek'] : ['Monday','Tuesday','Wednesday','Thursday','Friday'];
const slotLabel = s => dayNames[s.day] + ' ' + formatHour(s.hour);
const home = () => {
  start(w.home);
  const label=lang==='pl'?'Ceny lekcji':'Lesson prices';
  const examples=[['individual',60,w.individual],['siblings',30,w.siblings+' · 30 min'],['siblings',60,w.siblings+' · 60 min']];
  app.innerHTML+='<section><h2>'+w.book+'</h2><p>'+w.intro+'</p><a class="button" href="'+url('book')+'">'+w.book+'</a></section>'+
    '<section><h2>'+label+'</h2><dl>'+examples.map(([kind,minutes,name])=>
      '<dt>'+esc(name)+'</dt><dd>'+money(quoteLessons({kind,minutes,visits:1}).perVisit)+'</dd>').join('')+
    '</dl><p>'+w.travel+'</p></section><p><a href="/'+(lang==='pl'?'pl/':'')+'">'+
    (lang==='pl'?'Strona główna':'Main website')+'</a></p>';
};
async function booking() {
  start(lang==='pl'?'Zarezerwuj lekcję':'Book a lesson');
  const params=new URLSearchParams(location.hash.slice(1));
  const ui=lang==='pl' ? {
    who:'Dla kogo?', children:'Dla dziecka', myself:'Dla mnie', child:'Dziecko', addChild:'Dodaj dziecko', remove:'Usuń',
    childName:'Imię dziecka', childAge:'Wiek', length:'Długość lekcji', each:'na dziecko', plan:'Ile lekcji?', single:'Jedna', bundle:'Kilka',
    yours:'Twoje dane', other:'Inna', pay:'Płatność', payNow:'Zapłać teraz', payPerson:'Płatność na lekcji', payNote:'Zapłacisz kartą po potwierdzeniu e-maila. Jeśli Elwira odmówi, zwrócimy pieniądze.', adultLabel:'Imię i nazwisko', guardianLabel:'Imię i nazwisko rodzica', address:'Adres lekcji lub kod pocztowy',
    book:'Rezerwuj', choose:'Wybierz godzinę', lessons:'lekcji', travel:'z dojazdem', later:'dojazd osobno', details:'Szczegóły ceny', then:'Po wybraniu godziny wpiszesz swoje dane.'
  } : {
    who:'Who is it for?', children:'My child', myself:'Myself', child:'Child', addChild:'Add another child', remove:'Remove',
    childName:'Child’s first name', childAge:'Age', length:'Lesson length', each:'per child', plan:'How many lessons?', single:'One', bundle:'Several',
    yours:'Your details', other:'Other', pay:'Payment', payNow:'Pay now', payPerson:'Pay in person', payNote:'You pay by card right after confirming your email. If Elwira cannot take the booking, you are refunded.', adultLabel:'Your name', guardianLabel:'Your name (parent or guardian)', address:'Lesson address or postcode',
    book:'Book', choose:'Choose a time', lessons:'lessons', travel:'incl. travel', later:'travel added after', details:'Price details', then:'Your details come next, once you pick a time.'
  };
  const choice=(name,value,label,on)=>'<label><input type="radio" name="'+name+'" value="'+value+'"'+(on?' checked':'')+'><span>'+label+'</span></label>';
  const preset=calculatorSelection(new URLSearchParams(location.search));
  const sample=params.get('sample');
  const plan=sample?'bundle':preset.plan;
  app.innerHTML+='<form id="booking" novalidate>'+
    '<h3>'+ui.who+'</h3><div class="seg">'+choice('recipient','guardian',ui.children,true)+choice('recipient','adult',ui.myself)+'</div>'+
    '<div id="child-controls"></div>'+
    '<h3>'+ui.length+'</h3><div class="seg wrap" id="length-choice"></div>'+
    '<h3>'+ui.plan+'</h3><div class="seg">'+choice('plan','single',ui.single,plan!=='bundle')+choice('plan','bundle',ui.bundle,plan==='bundle')+'</div>'+
    '<div id="booking-calendar"></div><p class="muted" id="then">'+ui.then+'</p>'+
    '<div id="details" hidden><h3>'+ui.yours+'</h3><label><span id="contact-name-label"></span><input name="customer" autocomplete="name" required></label>'+
    field(w.email,'email','','email','autocomplete="email"')+field(ui.address,'area')+
    '<div id="pay-choice" hidden><h3>'+ui.pay+'</h3><div class="seg">'+choice('payment','online',ui.payNow)+choice('payment','person',ui.payPerson,true)+'</div>'+
    '<p class="muted" id="pay-note" hidden>'+ui.payNote+'</p></div>'+
    '<details class="price"><summary>'+ui.details+'</summary><dl id="breakdown"></dl><ul id="tier-list"></ul><p class="muted">'+w.travel+'</p></details>'+
    '<div id="consent"></div></div>'+
    '<div class="bar"><div><strong id="estimate"></strong><small id="price-meta" aria-live="polite"></small></div>'+
    '<button type="submit" id="book">'+ui.book+'</button></div></form>';
  const f=document.getElementById('booking'), e=f.elements;
  let calendar=null, childCount=sample==='siblings'?2:preset.pupils, childNames=[], childAges=[];
  const isAdult=()=>e.recipient.value==='adult';
  let again=null;
  try {again=JSON.parse(sessionStorage.getItem('piano-rebook'));sessionStorage.removeItem('piano-rebook');} catch {}
  if(again) {
    e.recipient.value=again.recipient;
    if(again.recipient!=='adult') {childCount=again.pupils.length;childNames=again.pupils;childAges=again.ages;}
    e.customer.value=again.customer;e.email.value=again.email;e.area.value=again.area;
  }
  const pupilCount=()=>isAdult()?1:childCount;
  const kind=()=>pupilCount()===1?'individual':'siblings';
  const options=()=>({kind:kind(),pupilCount:pupilCount(),minutes:Number(e.minutes.value),mode:e.plan.value});
  let allLengths=false;
  const setLength=(value=60)=>{
    const lengths=Array.from({length:32},(_,i)=>(i+1)*15)
      .map(total=>total/pupilCount()).filter(n=>Number.isInteger(n) && n>=pricing.minMinutes && n<=120 && n%5===0);
    const closest=lengths.reduce((best,n)=>Math.abs(n-value)<Math.abs(best-value)?n:best,lengths[0]);
    const usual=allLengths?lengths:lengths.filter(n=>[30,45,60].includes(n) || n===closest);
    document.getElementById('length-choice').innerHTML=usual.map(n=>choice('minutes',n,n+' min',n===closest)).join('')+
      (usual.length<lengths.length?'<button type="button" class="plain" id="more-lengths">'+ui.other+'</button>':'');
  };
  const renderChildren=()=>{
    const box=document.getElementById('child-controls');
    box.hidden=isAdult();
    box.innerHTML=isAdult()?'':Array.from({length:childCount},(_,i)=>
      '<div class="child">'+field(ui.childName,'pupil'+i,childNames[i] || '')+
      '<label>'+ui.childAge+'<input type="number" name="pupilAge'+i+'" min="0" max="17" step="1" inputmode="numeric" value="'+esc(childAges[i] || '')+'" required></label>'+
      (i?'<button type="button" class="plain" data-remove-child="'+i+'" aria-label="'+ui.remove+' '+ui.child+' '+(i+1)+'">×</button>':'')+
      '</div>').join('')+(childCount<4?'<button type="button" class="plain" id="add-child">+ '+ui.addChild+'</button>':'');
  };
  const consent=()=>{
    const legal=(slug,label)=>'<a href="/'+(lang==='pl'?'pl/':'')+'legal/'+slug+'/" target="_blank" rel="noopener">'+label+'</a>';
    const agree=lang==='pl'
      ? 'Akceptuję '+legal('booking','warunki rezerwacji')+' i zapoznałem(-am) się z '+legal('privacy','informacją o prywatności')+'.'
      : 'I agree to the '+legal('booking','booking terms')+' and have read the '+legal('privacy','privacy notice')+'.';
    const who=isAdult()?'':(lang==='pl'?' Jestem rodzicem lub opiekunem i akceptuję '+legal('safeguarding','zasady bezpieczeństwa')+'.'
      : ' I am the parent or guardian and accept the '+legal('safeguarding','safeguarding arrangements')+'.');
    document.getElementById('consent').innerHTML='<p class="muted">'+held.policy+'</p><label class="check"><input type="checkbox" required name="consent"><span>'+agree+who+'</span></label>';
    document.getElementById('contact-name-label').textContent=isAdult()?ui.adultLabel:ui.guardianLabel;
  };
  const update=()=>{
    const visits=calendar?.getVisits() || [], count=Math.max(1,visits.length), minutes=Number(e.minutes.value);
    const q=quoteLessons({kind:kind(),pupilCount:pupilCount(),minutes,visits:count,version:pricing.version});
    const travel=preset.miles>0?Math.round(preset.miles*50)*count:0;
    if(visits.length) {document.getElementById('details').hidden=false;document.getElementById('then').hidden=true;}
    document.getElementById('estimate').textContent=money(q.total+travel);
    const when=!visits.length?ui.choose:visits.length>1?visits.length+' '+ui.lessons:
      new Intl.DateTimeFormat(lang==='pl'?'pl-PL':'en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})
        .format(new Date(visits[0].date+'T00:00:00Z'))+', '+formatHour(visits[0].hour);
    document.getElementById('price-meta').textContent=when+' · '+minutes*pupilCount()+' min · '+(travel?ui.travel:ui.later);
    const rows=reviewPriceRows(q);
    document.getElementById('breakdown').innerHTML=(rows.length?rows:[['perVisit',q.perVisit]]).map(([key,amount])=>
      '<dt>'+esc(w[key]+(key==='recurring'?' ('+q.percent+'%)':''))+'</dt><dd>'+esc((amount<0?'−':'')+money(Math.abs(amount)))+'</dd>').join('');
    const tiers=[3,4,8,12,16].map(n=>({n,percent:quoteLessons({kind:kind(),pupilCount:pupilCount(),minutes,visits:n,version:pricing.version})?.percent || 0}))
      .filter((x,i,a)=>x.percent>0 && (i===0 || x.percent!==a[i-1].percent));
    document.getElementById('tier-list').innerHTML=tiers.map(x=>'<li>'+x.n+'+ '+w.visitUnit+' · −'+x.percent+'%</li>').join('');
  };
  if(sample==='individual' || sample==='siblings') {
    childCount=sample==='siblings'?2:1;
    childNames=Array.from({length:childCount},(_,i)=>'Demo Child '+(i+1));
    childAges=Array.from({length:childCount},()=>'10');
    e.customer.value='Demo Parent';e.email.value='parent@example.invalid';e.area.value='Demo town';
  }
  renderChildren();setLength(preset.minutes);consent();
  if(!sample) {
    try {if(!e.area.value) e.area.value=sessionStorage.getItem('lesson-place') || '';} catch {}
    travelReady().then(ready=>{if(ready) {e.area.id ||= 'area';placePicker(e.area,{lang,onMiles:miles=>{preset.miles=miles;update();}});}});
  }
  calendar=mountCalendar(document.getElementById('booking-calendar'),{
    lang,today:ukDate(),...options(),api,initialRepeatCount:!sample && new URLSearchParams(location.search).has('visits') && plan==='bundle'?preset.visits:null,onChange:()=>update()
  });
  api('pay-options').then(o=>{document.getElementById('pay-choice').hidden=!o.online;}).catch(()=>{});
  const rebuild=()=>{
    const old=Number(e.minutes.value || 60);
    renderChildren();setLength(old);consent();calendar.setOptions(options());update();
  };
  f.onchange=event=>{
    const name=event.target.name;
    if(name==='recipient') rebuild();
    else if(name==='payment') document.getElementById('pay-note').hidden=e.payment.value!=='online';
    else if(name==='minutes' || name==='plan') {calendar.setOptions(options());update();}
  };
  document.getElementById('length-choice').onclick=event=>{
    if(event.target.id!=='more-lengths') return;
    allLengths=true;setLength(Number(e.minutes.value));
  };
  const childBox=document.getElementById('child-controls');
  childBox.oninput=event=>{
    const match=/^pupil(Age)?(\d+)$/.exec(event.target.name);
    if(match) (match[1]?childAges:childNames)[Number(match[2])]=event.target.value;
  };
  childBox.onclick=event=>{
    const button=event.target.closest('button');if(!button) return;
    if(button.id==='add-child') childCount++;
    else {const i=Number(button.dataset.removeChild);childNames.splice(i,1);childAges.splice(i,1);childCount--;}
    rebuild();
  };
  update();
  f.onsubmit=async event=>{
    event.preventDefault();
    if(!calendar.isValid() || (e.plan.value==='bundle' && calendar.getVisits().length<2)) {
      calendar.explain();document.getElementById('booking-calendar').scrollIntoView({block:'center'});return;
    }
    for(const el of f.querySelectorAll('input')) if(!el.checkValidity()) {el.scrollIntoView({block:'center'});el.reportValidity();return;}
    const button=document.getElementById('book');button.disabled=true;
    try {await sendRequest();} catch(err){
      if(err.status===409) calendar.refreshAvailability();
      error(err);
    } finally {button.disabled=false;}
  };
  async function sendRequest(){
    const adult=isAdult(), names=Array.from({length:childCount},(_,i)=>e['pupil'+i]?.value);
    const data={customer:e.customer.value,email:e.email.value,area:e.area.value,kind:kind(),estimatedMiles:preset.miles,
      minutes:Number(e.minutes.value),learnerType:e.recipient.value,language:lang,consent:e.consent.checked,payment:e.payment.value,
      pupils:adult?[e.customer.value]:names,
      pupilAges:adult?null:Array.from({length:childCount},(_,i)=>Number(e['pupilAge'+i].value))};
    const result=await api('request',{...data,visits:calendar.getVisits()});
    start(held.check); app.innerHTML+='<section><p>'+held.sentTo+' <strong>'+esc(data.email)+'</strong>.</p><p>'+held.tap+'</p>'+
      previewNote(result)+'<a href="'+url('')+'">'+w.back+'</a></section>';
    window.scrollTo(0,0);
  }
}
const previewNote = r => r.previewMail ? '<div class="notice"><p>'+(lang==='pl'?'Tylko wersja testowa: e-mail nie jest wysyłany. Oto jego treść.':'Preview only: no email is sent. This is what it would say.')+
  '</p><p><strong>'+esc(r.previewMail.subject)+'</strong></p>'+(r.previewMail.link?'<a class="button" href="'+esc(r.previewMail.link)+'" target="_blank" rel="noopener">'+(lang==='pl'?'Otwórz link z e-maila':'Open the email link')+'</a>':'')+'</div>' : '';
const held = lang==='pl' ? {
  change:'Zmień termin', moveTo:'Przenieś na ten termin', moveHint:'Każdą lekcję można przenieść raz, co najmniej 24 godziny przed nią.', moved:'Termin zmieniony.', again:'Zarezerwuj ponownie',
  cancelTitle:'Odwołaj rezerwację', policy:'Bezpłatnie do 24 godzin przed lekcją. Późniejsze odwołanie lekcji jest płatne w całości. Przy płatności kartą opłata za obsługę karty nie jest zwracana.', cancelAsk:'Odwołać rezerwację?', getBack:'Otrzymasz zwrot', cardFee:'bez opłaty za kartę', lessFee:'minus opłata Stripe za kartę', lateLesson:'lekcja za mniej niż 24 godziny, płatna w całości', stillDue:'Do zapłaty:', noCharge:'Bez opłat', willRefund:'Elwira zwróci', noRefund:'Zwrot nie przysługuje.', byCustomer:'Odwołane przez klienta', lateDue:'Późne odwołanie, należność:', giveBackSum:'Zwróć w Stripe:',
  paid:'Zapłacono online', refund:'Zwrot wykona Elwira.', payNow:'Zapłać teraz', inPerson:'Płatność na lekcji', payPreview:'Wersja testowa: płatność kartą nie jest jeszcze podłączona, nic nie zostało pobrane.', unpaid:'Online, jeszcze nie zapłacono', payment:'Płatność', giveBack:'Zwróć te pieniądze w Stripe.', paidTerms:'Zapłacono online',
  check:'Sprawdź e-mail', sentTo:'Wysłaliśmy link na', tap:'Kliknij go w ciągu 24 godzin, aby wysłać prośbę. Potem Elwira potwierdzi termin lub zaproponuje inny, również e-mailem.',
  verified:'E-mail potwierdzony. Prośba została wysłana do Elwiry.', expired:'Link wygasł i termin został zwolniony. Zarezerwuj ponownie.', emailed:'Wysłano e-mail do klienta.',
  title:'Twoja rezerwacja', times:'Zarezerwowane terminy', was:'Wybrane wcześniej', proposed:'Elwira proponuje',
  waiting:'Termin jest zarezerwowany. Czeka na odpowiedź Elwiry.', accepted:'Nowy termin przyjęty. Elwira go teraz potwierdzi.', offered:'Elwira proponuje inny termin.',
  confirmed:'Potwierdzone. Umowę wysłaliśmy e-mailem.', declined:'Rezerwacja odrzucona. Termin został zwolniony.', cancelled:'Rezerwacja anulowana.',
  accept:'Przyjmuję nowy termin', refuse:'Nie pasuje mi', suggest:'Zaproponuj inny termin', note:'Wiadomość (opcjonalnie)', lesson:'Lekcja', date:'Data', time:'Godzina',
  send:'Wyślij propozycję', tell:'E-mail się nie wysłał. Wyślij ten link klientowi samodzielnie.', email:'Napisz e-mail', subject:'Twoja lekcja fortepianu', status:'Czeka na odpowiedź klienta', said:'Klient przyjął nowy termin', copy:'Link dla klienta'
} : {
  change:'Change time', moveTo:'Move to this time', moveHint:'Each lesson can be moved once, at least 24 hours before it.', moved:'Time changed.', again:'Book again',
  cancelTitle:'Cancel booking', policy:'Free up to 24 hours before a lesson. A lesson cancelled later is charged in full. If you paid by card, the card processing fee is not refunded.', cancelAsk:'Cancel this booking?', getBack:'You get back', cardFee:'after the card fee of', lessFee:'less Stripe’s card fee', lateLesson:'lesson starts within 24 hours and is charged in full', stillDue:'Still to pay:', noCharge:'Nothing to pay', willRefund:'Elwira will refund', noRefund:'No refund is due.', byCustomer:'Cancelled by the customer', lateDue:'Late cancellation, owed to you:', giveBackSum:'Refund in Stripe:',
  paid:'Paid online', refund:'Elwira will refund you.', payNow:'Pay now', inPerson:'Pay in person', payPreview:'Preview only: card payment is not connected yet, so nothing was taken.', unpaid:'Online, not paid yet', payment:'Payment', giveBack:'Refund this in Stripe.', paidTerms:'Paid online',
  check:'Check your email', sentTo:'We sent a link to', tap:'Tap it within 24 hours to send your request. Elwira then confirms the time or suggests another, also by email.',
  verified:'Email confirmed. Your request has gone to Elwira.', expired:'This link has expired and the time was released. Please book again.', emailed:'Emailed to the customer.',
  title:'Your booking', times:'Times held for you', was:'You first chose', proposed:'Elwira suggests',
  waiting:'Your time is held while Elwira checks it.', accepted:'You accepted the new time. Elwira will now confirm it.', offered:'Elwira has suggested another time.',
  confirmed:'Confirmed. Your agreement has been emailed to you.', declined:'This booking was declined. The time has been released.', cancelled:'This booking was cancelled.',
  accept:'Accept the new time', refuse:'That does not work', suggest:'Suggest another time', note:'Message (optional)', lesson:'Lesson', date:'Date', time:'Time',
  send:'Send suggestion', tell:'The email did not send. Send this link to the customer yourself.', email:'Write the email', subject:'Your piano lesson', status:'Waiting for the customer', said:'The customer accepted the new time', copy:'Customer link'
};
const dateList = visits => '<ul>'+visits.map(v=>'<li>'+esc(new Date(v.date+'T12:00:00Z').toLocaleDateString(lang==='pl'?'pl-PL':'en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Europe/London'}))+', '+esc(formatHour(v.hour))+'</li>').join('')+'</ul>';
// Each lesson with its own "Change time" button while it can still be moved.
const heldList = r => '<ul class="lessons">'+r.visits.map((v,i)=>dateList([v]).replace(/^<ul>|<\/ul>$/g,'')
  .replace('</li>',(r.movable[i]?' <button type="button" class="plain" data-move="'+i+'">'+held.change+'</button>':'')+'</li>')).join('')+'</ul>'+
  (r.movable.some(Boolean)?'<p class="muted">'+held.moveHint+'</p><div id="mover" hidden></div>':'');
const bookAgain = r => '<p><button type="button" id="book-again">'+held.again+'</button></p>';
function startMove(r,index,token,done) {
  const box=document.getElementById('mover');
  box.hidden=false;box.innerHTML='<div></div><button type="button" id="move-save" disabled>'+held.moveTo+'</button>';
  const save=box.querySelector('#move-save');
  const calendar=mountCalendar(box.firstChild,{lang,today:ukDate(),kind:r.kind,pupilCount:r.again.pupils.length,minutes:r.minutes,mode:'single',api,
    onChange:visits=>{save.disabled=!visits.length;}});
  save.onclick=async()=>{
    const to=calendar.getVisits()[0];
    if(!to) return;
    save.disabled=true;
    try {const result=await api('move-visit',{token,from:r.visits[index],to});await done(result);}
    catch(e) {error(e);calendar.refreshAvailability();save.disabled=false;}
  };
  box.scrollIntoView({block:'start',behavior:'smooth'});
  return calendar;
}
async function requestStatus() {
  const token=new URLSearchParams(location.hash.slice(1)).get('token');
  if(!token) return needLink(held.title);
  const show=async(moved=null)=>{
    let r=await api('request-status',{token}), justVerified=false;
    if(r.status==='unverified') {await api('verify',{token});justVerified=true;r=await api('request-status',{token});}
    start(held.title);
    const text=moved?held.moved:justVerified?held.verified:r.status==='proposed'?held.offered:r.status==='requested'?(r.answer==='accepted'?held.accepted:held.waiting):held[r.status];
    app.innerHTML+='<section><p role="status">'+esc(text)+'</p>'+(r.status==='proposed'
      ? '<h2>'+held.proposed+'</h2>'+dateList(r.proposed)+(r.note?'<p>'+esc(r.note)+'</p>':'')+'<h3>'+held.was+'</h3>'+dateList(r.visits)+
        '<button type="button" id="accept-time">'+held.accept+'</button> <button type="button" id="refuse-time">'+held.refuse+'</button>'
      : ['requested','confirmed'].includes(r.status)?'<h2>'+held.times+'</h2>'+heldList(r):'')+'</section>'+(moved?previewNote(moved):'')+payPanel(r)+cancelPanel(r)+bookAgain(r);
    bind('#book-again',()=>{
      sessionStorage.setItem('piano-rebook',JSON.stringify(r.again));
      location.assign('/portal/book?'+new URLSearchParams({lang,pupils:r.again.pupils.length,minutes:r.minutes,...(r.again.miles==null?{}:{miles:r.again.miles})}));
    });
    let mover=null;
    for(const button of app.querySelectorAll('[data-move]')) button.onclick=()=>{mover?.destroy();mover=startMove(r,Number(button.dataset.move),token,show);};
    if(document.getElementById('pay-now')) bind('#pay-now',async()=>{
      const p=await api('pay',{token});
      if(p.url) location.assign(p.url);
      else if(p.paid) await show();
      else document.getElementById('pay-now').insertAdjacentHTML('afterend','<p class="notice" role="status">'+held.payPreview+'</p>');
    });
    if(document.getElementById('cancel-mine')) bind('#cancel-mine',async()=>{
      if(!confirm(held.cancelAsk+' '+cancelSummary(r.cancel))) return;
      await api('cancel-request',{token});await show();
    });
    for(const [selector,accept] of [['#accept-time',true],['#refuse-time',false]]) if(document.querySelector(selector))
      bind(selector,async()=>{if(!accept && !confirm(w.confirmAction)) return;await api('answer-proposal',{token,accept});await show();});
  };
  await show();
}
// Says exactly what cancelling now costs, before the customer presses the button.
const cancelSummary = c => [
  c.refund ? held.getBack+' '+money(c.refund)+(c.fee ? ' ('+held.cardFee+' '+money(c.fee)+')' : c.fee===null ? ' '+held.lessFee : '') : '',
  c.late ? c.late+' × '+held.lateLesson : '',
  c.charge ? held.stillDue+' '+money(c.charge) : '',
  !c.refund && !c.late && !c.charge ? held.noCharge : ''
].filter(Boolean).join('. ')+'.';
const cancelPanel = r => r.cancel ? '<section><h2>'+held.cancelTitle+'</h2><p class="muted">'+held.policy+'</p><p>'+esc(cancelSummary(r.cancel))+
  '</p><button type="button" class="plain" id="cancel-mine">'+held.cancelTitle+'</button></section>' : '';
const payPanel = r => {
  const live=['requested','proposed','confirmed'].includes(r.status);
  if(r.paid) return '<section><p><strong>'+held.paid+' · '+money(r.amount)+'</strong></p>'+(live?'':'<p>'+(r.refund==null?held.refund:r.refund?held.willRefund+' '+money(r.refund)+'.':held.noRefund)+'</p>')+'</section>';
  if(!live) return r.charge?'<section><p>'+held.stillDue+' '+money(r.charge)+'.</p></section>':'';
  return '<section>'+(r.payment==='online'?'<button type="button" id="pay-now">'+held.payNow+' · '+money(r.amount)+'</button>':'<p>'+held.inPerson+' · '+money(r.amount)+'</p>')+'</section>';
};
const needLink = title => {
  start(title);
  app.innerHTML += '<section><p>' + (lang === 'pl' ? 'Otwórz tę stronę z prywatnego linku od Elwiry. Po odświeżeniu otwórz link ponownie.'
    : 'Open this page from the private link Elwira sent you. If you refreshed it, open the link again.') + '</p><a class="button" href="' + url('') + '">' + w.back + '</a></section>';
};
const agreementRows = s => [[w.tutor,s.tutor],[w.businessAddress,s.businessAddress],[w.businessEmail,s.businessEmail],
  [w.customer,s.customer],...(s.pupils?.length ? [[w.pupil,s.pupils.join(', ')]] : []),[w.location,s.location],[w.first,s.firstDate],[w.schedule,s.schedule],
  [w.kind,s.kind==='siblings'?w.siblings:w.individual],...(s.minutesPerPupil?[[w.length,s.minutesPerPupil]]:[]),
  ...(s.pricing?[[w.recurring,s.pricing.percent+'%']]:[]),[w.fee,'£'+s.fee],[w.travelFee,'£'+s.travel],[w.total,'£'+s.total],
  [w.payment,s.payment],[w.cancellation,s.cancellation],[w.supervision,s.supervision]];
const download = record => {
  const s=record.snapshot, content=[w.agreement,...agreementRows(s).map(([k,v])=>k+': '+v),...s.terms,
    w.at+': '+(record.signedAt||''),w.fullname+': '+(record.signer||''), 'Early start: '+(record.earlyStart?'Yes':'No'), 'Version: '+s.version, 'SHA-256: '+record.hash].join('\n\n');
  const object=URL.createObjectURL(new Blob([content],{type:'text/plain;charset=utf-8'}));
  const a=document.createElement('a'); a.href=object; a.download='piano-lesson-agreement.txt'; a.click(); setTimeout(()=>URL.revokeObjectURL(object),1000);
};
async function sign() {
  const invite=new URLSearchParams(location.hash.slice(1)).get('token');
  history.replaceState(null,'','/portal/sign');
  if (!invite) return needLink(w.review);
  start(w.review);
  let record=await api('read',{token:invite});
  const s=record.snapshot;
  w=words[s.language] || words.en; document.documentElement.lang=s.language || 'en';
  app.innerHTML='<h1>'+w.review+'</h1><section><h2>'+w.details+'</h2><dl>'+
    agreementRows(s).map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+
    '</dl><h2>'+w.terms+'</h2>'+s.terms.map(t=>'<p>'+esc(t)+'</p>').join('')+
    '<p class="muted">'+esc(s.version)+' · SHA-256 '+esc(record.hash)+'</p></section>';
  const finish=()=>{
    document.getElementById('sign-form')?.remove();
    app.innerHTML += '<section><h2>'+w.signed+'</h2><p>'+esc(record.signer)+' · '+esc(record.signedAt)+
      '</p><button id="download">'+w.download+'</button></section>';
    bind('#download',()=>download(record));
  };
  if (record.signedAt) return finish();
  app.innerHTML += '<form id="sign-form"><h2>'+w.sign+'</h2>'+field(w.fullname,'signer')+
    checked('accept',w.accept)+(s.guardian?checked('authority',w.authority):'')+
    (record.requiresEarlyStart?checked('early',w.early):'')+'<button type="submit">'+w.signButton+'</button></form>';
  submit('#sign-form',async f=>{
    record=await api('sign',{token:invite,signer:f.elements.signer.value,accept:f.elements.accept.checked,
      authority:!!f.elements.authority?.checked,earlyStart:!!f.elements.early?.checked}); finish();
  });
}
function login() {
  start(w.login);
  const reason=new URLSearchParams(location.search).get('auth');
  const messages=lang==='pl' ? {
    denied:'To konto nie ma dostępu do panelu.', cancelled:'Logowanie anulowane.',
    failed:'Nie udało się zalogować. Spróbuj ponownie.', unavailable:'Logowanie Google jest chwilowo niedostępne.'
  } : {
    denied:'This Google account does not have owner access.', cancelled:'Google sign in was cancelled.',
    failed:'Sign in failed. Please try again.', unavailable:'Google sign in is currently unavailable.'
  };
  if (messages[reason]) app.innerHTML+='<p role="alert" class="error">'+esc(messages[reason])+'</p>';
  app.innerHTML+='<section><a class="button" href="/auth/google">'+(lang==='pl'?'Zaloguj się przez Google':'Sign in with Google')+'</a></section>';
}
const scheduleText = b => b.visits.map(s=>s.date+' '+formatHour(s.hour)).join(', ');
const pupilSummary = (pupils,ages) => pupils.map((p,i)=>p+(ages?.[i]!=null?' · '+ages[i]+' '+(lang==='pl'?'lat':'years'):'')).join(', ');
const reviewWords = lang==='pl' ? {
  title:'Opinia o lekcjach', signin:'Zaloguj się, aby napisać opinię.', invite:'Otwórz prywatny link po ukończonej i opłaconej lekcji.',
  name:'Nazwa wyświetlana publicznie', rating:'Ocena', comment:'Twoja opinia', consent:'Zgadzam się na publikację tej opinii i nazwy.',
  submit:'Wyślij opinię', saved:'Dziękujemy. Opinia oczekuje na sprawdzenie.', owner:'Opinie klientów',
  paid:'Potwierdzam, że płatność za odbytą lekcję została otrzymana.', create:'Utwórz link do opinii',
  link:'Prywatny link do opinii', publish:'Opublikuj', reject:'Odrzuć'
} : {
  title:'Review your lessons', signin:'Sign in to leave a review.', invite:'Open the private invitation sent after your paid lesson.',
  name:'Public display name', rating:'Rating', comment:'Your review', consent:'I agree to publish this review and display name.',
  submit:'Submit review', saved:'Thank you. Your review is awaiting moderation.', owner:'Customer reviews',
  paid:'I confirm payment was received for a completed lesson.', create:'Create review link',
  link:'Private review link', publish:'Publish', reject:'Reject'
};
async function reviewPage() {
  const fragment=new URLSearchParams(location.hash.slice(1)).get('invite');
  if (fragment && /^[a-f0-9]{64}$/.test(fragment)) {
    sessionStorage.setItem('piano_review_invite',fragment);
    history.replaceState(null,'',location.pathname+location.search);
  }
  const invite=sessionStorage.getItem('piano_review_invite');
  const info=await api('review-info');
  start(reviewWords.title);
  if (!info.signedIn) {
    app.innerHTML+='<p>'+esc(invite?reviewWords.signin:reviewWords.invite)+'</p>';
    const labels={google:'Google',microsoft:'Microsoft / Outlook',facebook:'Facebook',x:'X'};
    for (const provider of info.providers)
      app.innerHTML+='<p><a class="button" href="/auth/reviewer/'+provider+'">'+esc((lang==='pl'?'Zaloguj przez ':'Sign in with ')+labels[provider])+'</a></p>';
    if (!info.providers.length) app.innerHTML+='<p>'+esc(w.error)+'</p>';
    return;
  }
  if (!invite) {
    app.innerHTML+='<p>'+esc(reviewWords.invite)+'</p>';
  } else {
    app.innerHTML+='<form id="review-form">'+field(reviewWords.name,'name','','text','maxlength="60"')+
      select(reviewWords.rating,'rating',[[5,'5 / 5'],[4,'4 / 5'],[3,'3 / 5'],[2,'2 / 5'],[1,'1 / 5']])+
      '<label>'+esc(reviewWords.comment)+'<textarea name="comment" maxlength="1500" required></textarea></label>'+
      checked('consent',reviewWords.consent)+'<button type="submit">'+esc(reviewWords.submit)+'</button></form>';
    submit('#review-form',async f=>{
      const data=formData(f);
      await api('review-submit',{invite,name:data.name,rating:Number(data.rating),comment:data.comment,consent:f.elements.consent.checked});
      sessionStorage.removeItem('piano_review_invite');
      app.innerHTML='<h1>'+esc(reviewWords.title)+'</h1><p>'+esc(reviewWords.saved)+'</p>';
    });
  }
}
async function ownerReviews(section) {
  const {candidates,reviews}=await api('review-owner-list');
  section.innerHTML='<h2>'+esc(reviewWords.owner)+'</h2>';
  for (const item of candidates) {
    const card=document.createElement('article');
    card.innerHTML='<h3>'+esc(item.customer)+'</h3><p>'+esc(item.status || '')+'</p>';
    if (!item.status || item.status==='invited') {
      const form=document.createElement('form');
      form.innerHTML=checked('paid',reviewWords.paid)+'<button type="submit">'+esc(reviewWords.create)+'</button>';
      form.onsubmit=async e=>{
        e.preventDefault();
        try {
          const r=await api('review-invite',{id:item.id,paid:form.elements.paid.checked});
          const input=document.createElement('input');input.readOnly=true;
          input.setAttribute('aria-label',reviewWords.link);
          input.value=location.origin+'/portal/review#invite='+r.invite;
          card.append(input);input.select();
        } catch(err) {error(err);}
      };
      card.append(form);
    }
    section.append(card);
  }
  for (const r of reviews) {
    const card=document.createElement('article');
    card.innerHTML='<h3>'+esc(r.display_name)+' · '+r.rating+'/5</h3><p>'+esc(r.comment)+'</p><p>'+esc(r.status)+'</p>';
    if (r.status==='pending') for (const status of ['published','rejected']) {
      const button=document.createElement('button');button.textContent=status==='published'?reviewWords.publish:reviewWords.reject;
      button.onclick=async()=>{try {await api('review-moderate',{id:r.booking_id,status});await ownerReviews(section);} catch(err){error(err);}};
      card.append(button);
    }
    section.append(card);
  }
}

async function owner() {
  let data, identity;
  try { identity=await api('whoami'); data=await api('booking-list'); } catch(e) { if(e.status===401) return login(); throw e; }
  start(w.owner);
  app.innerHTML+='<p class="muted">'+esc(identity.name)+' · '+esc(identity.email)+'</p>';
  const minutes=data.visits.reduce((n,v)=>n+v.minutes,0), today=ukDate();
  const weekMinutes=data.visits.filter(v=>v.visit_date>=weekStart() && v.visit_date<=today).reduce((n,v)=>n+v.minutes,0);
  const monthMinutes=data.visits.filter(v=>v.visit_date.startsWith(today.slice(0,7))).reduce((n,v)=>n+v.minutes,0);
  const families=data.bookings.map(b=>[b.customer,data.visits.filter(v=>v.booking_id===b.id).reduce((n,v)=>n+v.minutes,0)]).filter(([,m])=>m);
  app.innerHTML+='<section><h2>'+w.teaching+'</h2><p>'+ (minutes/60).toFixed(2)+' '+w.hours+'</p><p>'+w.week+' · '+(weekMinutes/60).toFixed(2)+
    ' | '+w.month+' · '+(monthMinutes/60).toFixed(2)+'</p><h3>'+w.family+'</h3>'+families.map(([n,m])=>'<p>'+esc(n)+' · '+(m/60).toFixed(2)+'</p>').join('')+
    '</section><section id="result" hidden></section><section id="enquiries"></section><section id="customer-reviews"></section><section><h2>'+w.requests+'</h2><div id="requests"></div></section>'+
    '<section id="record-section"></section><section><h2>'+w.history+'</h2><div id="history"></div></section>'+
    '<p><a href="/portal/legacy">'+w.legacy+'</a></p><button id="logout">'+w.signout+'</button>';
  const inbox=document.getElementById('enquiries');
  const {enquiries}=await api('enquiry-list');
  inbox.innerHTML='<h2>'+(lang==='pl'?'Zapytania':'Enquiries')+'</h2>';
  if(!enquiries.length) inbox.innerHTML+='<p>'+w.none+'</p>';
  for(const item of enquiries) {
    const card=document.createElement('article');
    card.innerHTML='<h3>'+esc(item.name)+'</h3><p>'+esc(item.email)+' · '+esc(item.topic)+'</p><p>'+esc(item.message)+'</p>';
    if(!item.handled_at) {
      const button=document.createElement('button');button.textContent=lang==='pl'?'Oznacz jako obsłużone':'Mark as handled';card.append(button);
      button.onclick=async()=>{try {await api('enquiry-handle',{id:item.id});await owner();}catch(err){error(err);}};
    }
    inbox.append(card);
  }
  await ownerReviews(document.getElementById('customer-reviews'));
  const result=(r)=>{
    const box=document.getElementById('result'); box.hidden=false;
    const link=location.origin+'/portal/sign#token='+r.invite;
    box.innerHTML='<h2>'+(r.mailed?w.agreement:w.invite)+'</h2>'+(r.mailed?'<p>'+held.emailed+'</p>'+previewNote(r):'')+'<input readonly id="private-link" aria-label="Invitation link"><button id="copy-link">'+w.copy+'</button>';
    box.querySelector('input').value=link;
    bind('#copy-link',async()=>{await navigator.clipboard.writeText(link); document.getElementById('copy-link').textContent=w.copied;});
    box.scrollIntoView({block:'start'});
  };
  const refresh=async r=>{await owner(); if(r?.invite) result(r);};
  const requests=document.getElementById('requests');
  const {business}=await api('business');
  if(!data.bookings.length) requests.textContent=w.none;
  const customerLink=b=>location.origin+'/portal/request?lang='+b.language+'#token='+b.link_token;
  const shareLink=(box,b,link)=>{
    box.insertAdjacentHTML('beforeend','<p>'+held.tell+'</p><input readonly aria-label="'+held.copy+'"><p><button type="button">'+w.copy+'</button> <a class="button">'+held.email+'</a></p>');
    const input=box.querySelector('input[readonly]:last-of-type'), row=input.nextElementSibling;
    input.value=link;
    row.querySelector('button').onclick=async e=>{await navigator.clipboard.writeText(link);e.target.textContent=w.copied;};
    row.querySelector('a').href='mailto:'+encodeURIComponent(b.email)+'?subject='+encodeURIComponent(held.subject)+'&body='+encodeURIComponent(link);
  };
  const suggestForm=(card,b)=>{
    const times=Array.from({length:33},(_,i)=>10+i/4);
    const details=document.createElement('details');
    details.innerHTML='<summary>'+held.suggest+'</summary>';
    const f=document.createElement('form');
    f.innerHTML=(b.proposed_visits&&b.status==='proposed'?JSON.parse(b.proposed_visits):b.visits).map((v,i)=>'<fieldset><legend>'+held.lesson+' '+(i+1)+'</legend>'+
      '<label>'+held.date+'<input type="date" name="date'+i+'" value="'+esc(v.date)+'" min="'+ukDate()+'" required></label>'+
      '<label>'+held.time+'<select name="hour'+i+'">'+times.map(h=>'<option value="'+h+'"'+(h===v.hour?' selected':'')+'>'+esc(formatHour(h))+'</option>').join('')+'</select></label></fieldset>').join('')+
      '<label>'+held.note+'<textarea name="note" maxlength="500"></textarea></label><button type="submit">'+held.send+'</button>';
    details.append(f);card.append(details);
    f.onsubmit=async event=>{event.preventDefault();const d=formData(f), button=f.querySelector('button');button.disabled=true;
      try {
        const r=await api('propose-booking',{id:b.id,note:d.note,visits:b.visits.map((_,i)=>({date:d['date'+i],hour:Number(d['hour'+i])}))});
        await owner();
        const box=document.getElementById('result');box.hidden=false;box.innerHTML='';
        if(r.mailed) box.innerHTML='<p>'+held.emailed+'</p>'+previewNote(r); else shareLink(box,b,customerLink({...b,link_token:r.link}));
        box.scrollIntoView({block:'start'});
      } catch(err){error(err);button.disabled=false;}};
  };
  for (const b of data.bookings) {
    const card=document.createElement('article');
    card.innerHTML='<h3>'+esc(b.customer)+'</h3><p>'+esc(b.email)+' · '+esc(b.area)+'</p><p>'+esc(pupilSummary(b.pupils,b.pupilAges))+
      ' · '+esc(b.pupils.length)+' · '+esc(b.kind==='siblings'?w.siblings:w.individual)+' · '+b.duration_per_pupil+' min</p><p class="muted">'+esc(scheduleText(b))+
      '</p>'+(b.estimated_miles==null?'':'<p>'+esc(lang==='pl'?'Szacowany dojazd':'Estimated travel')+' · '+esc(b.estimated_miles)+' mi</p>')+
      '<p>'+w.status+' · '+esc(({requested:lang==='pl'?'Oczekuje':'Requested',confirmed:lang==='pl'?'Potwierdzona':'Confirmed',declined:lang==='pl'?'Odrzucona':'Declined',cancelled:lang==='pl'?'Anulowana':'Cancelled',proposed:lang==='pl'?'Zaproponowano inny termin':'New time suggested'})[b.status]||b.status)+(b.signed_at?' · '+w.signed:'')+'</p>';
    card.insertAdjacentHTML('beforeend','<p>'+held.payment+' · '+(b.paid?held.paid:b.payment==='online'?held.unpaid:held.inPerson)+' · '+money(b.amount)+'</p>'+
      (b.cancelled_by==='customer'?'<p>'+held.byCustomer+'</p>':'')+
      (b.late_charge?'<p class="error">'+held.lateDue+' '+money(b.late_charge)+'</p>':'')+
      (b.paid && ['declined','cancelled'].includes(b.status) && b.refund_due!==0?'<p class="error">'+(b.refund_due==null?held.giveBack:held.giveBackSum+' '+money(b.refund_due)+(b.cancelled_by==='customer'&&b.card_fee==null?' '+held.lessFee:''))+'</p>':''));
    if(b.status==='requested' && b.customer_answer==='accepted') card.insertAdjacentHTML('beforeend','<p><strong>'+held.said+'</strong></p>');
    requests.append(card);
    if(b.status==='proposed') {
      card.insertAdjacentHTML('beforeend','<p><strong>'+held.status+'</strong></p>'+dateList(JSON.parse(b.proposed_visits)));
      suggestForm(card,b);
      actionButton(card,w.decline,'decline-booking',b.id,()=>refresh());
    }
    if (b.status==='requested') {
      const f=document.createElement('form');
      f.innerHTML='<div class="grid">'+field(w.tutor,'tutor',business.tutor)+
        field(w.businessAddress,'businessAddress',business.businessAddress)+field(w.businessEmail,'businessEmail',business.businessEmail,'email')+
        field(w.location,'location')+field(w.miles,'miles',String(b.estimated_miles??0),'number','min="0" max="30" step="0.01"')+
        field(w.payment,'payment',b.paid?held.paidTerms:lang==='pl'?'Płatność po każdej wizycie':'Pay after each visit')+
        field(w.cancellation,'cancellation',lang==='pl'?'Bezpłatnie do 24 godzin przed lekcją, później płatne w całości. Opłata za kartę nie jest zwracana.':'Free up to 24 hours before a lesson, then charged in full. Card fee not refunded.')+
        field(w.supervision,'supervision',lang==='pl'?'Opiekun pozostaje na miejscu':'Parent remains on premises')+
        '</div>'+checked('checked',w.confirmCheck)+'<button type="submit">'+w.confirm+'</button>';
      const fold=document.createElement('details');fold.innerHTML='<summary>'+w.confirm+'</summary>';fold.append(f);card.append(fold);
      f.onsubmit=async e=>{e.preventDefault(); const btn=f.querySelector('button');btn.disabled=true;
        try {await refresh(await api('confirm-booking',{...formData(f),id:b.id,guardian:b.learner_type!=='adult'}));} catch(err){error(err);btn.disabled=false;}};
      suggestForm(card,b);
      actionButton(card,w.decline,'decline-booking',b.id,()=>refresh());
    } else if (b.status==='confirmed') {
      if (!b.signed_at) actionButton(card,w.replace,'replace-invite',b.id,refresh);
      actionButton(card,w.cancel,'cancel-booking',b.id,()=>refresh());
      if (b.agreement_id) {
        const btn=document.createElement('button');btn.textContent=w.download;card.append(btn);
        btn.onclick=async()=>{try {const r=await api('detail',{id:b.agreement_id});download(r);}catch(e){error(e);}};
      }
    }
  }
  const choices=[];
  for (const b of data.bookings.filter(b=>b.status==='confirmed' && b.signed_at)) {
    for (const v of b.visits) {
      if (v.date>today || data.visits.some(x=>x.booking_id===b.id && x.visit_date===v.date && x.hour===v.hour)) continue;
      choices.push({b,v});
    }
  }
  const section=document.getElementById('record-section');
  section.innerHTML='<h2>'+w.record+'</h2>';
  if (!choices.length) section.innerHTML+='<p>'+w.none+'</p>';
  else {
    const f=document.createElement('form');
    f.innerHTML=select(w.select,'choice',[['',w.choose],...choices.map(({b,v},i)=>[i,b.customer+' · '+v.date+' '+formatHour(v.hour)])])+
      '<div id="pupil-fields"></div><button type="submit">'+w.save+'</button>';
    section.append(f);
    f.elements.choice.onchange=()=>{
      const c=choices[Number(f.elements.choice.value)];
      document.getElementById('pupil-fields').innerHTML=f.elements.choice.value===''?'':c.b.pupils.map((p,i)=>
        '<fieldset><legend>'+esc(p)+'</legend>'+field(w.minutes,'minutes'+i,String(c.b.duration_per_pupil),'number','min="0" max="'+c.b.duration_per_pupil+'"')+
        '<label>'+w.progress+'<textarea name="progress'+i+'" maxlength="1000"></textarea></label></fieldset>').join('');
    };
    f.onsubmit=async e=>{e.preventDefault();try {
      const {b,v}=choices[Number(f.elements.choice.value)], d=formData(f);
      await api('record-visit',{id:b.id,date:v.date,hour:v.hour,pupils:b.pupils.map((_,i)=>({minutes:Number(d['minutes'+i]),progress:d['progress'+i]}))});
      await owner();
    } catch(err){error(err);} };
  }
  const hist=document.getElementById('history');
  if(!data.visits.length) hist.textContent=w.none;
  for(const v of data.visits) {
    const b=data.bookings.find(b=>b.id===v.booking_id), row=document.createElement('article');
    row.textContent=v.visit_date+' '+formatHour(v.hour)+' · '+(b?.customer||'')+' · '+v.minutes+' min · '+
      v.pupils.map(p=>(b?.pupils[p.pupil_index]||'')+': '+p.minutes+' min '+p.progress).join(' | ');
    hist.append(row);
  }
  bind('#logout',async()=>{await api('logout');login();});
}
function actionButton(card,label,action,id,done) {
  const button=document.createElement('button');button.className='plain';button.textContent=label;card.append(button);
  button.onclick=async()=>{if(!confirm(w.confirmAction)) return; button.disabled=true;
    try {await done(await api(action,{id}));} catch(e){error(e);button.disabled=false;}};
}
if(page==='legacy') { import('/portal/client.js').catch(error); }
else if(page==='book') booking().catch(error);
else if(page==='review') reviewPage().catch(error);
else if(page==='request') requestStatus().catch(error);
else if(page==='owner') owner().catch(error);
else if(page==='sign') sign().catch(error);
else home();
