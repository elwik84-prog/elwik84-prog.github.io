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
    home:'Lesson portal', book:'Request lessons', owner:'Owner workspace', sample:'Try a sample signature',
    intro:'Choose your lesson dates and times. Elwira will confirm the schedule and travel before sending an agreement.',
    contact:'Parent or guardian name', email:'Contact email', area:'Town or postcode', kind:'Visit type',
    individual:'Individual', siblings:'Siblings', length:'Minutes per pupil', count:'Number of visits', tierLabel:'Recurring lesson discounts', visitUnit:'visits', base:'Base lesson price per visit', siblingSaving:'Sibling saving per visit', recurring:'Recurring saving per visit', perVisit:'Lesson price per visit',
    pupil:'Pupil first name', start:'First week beginning (Monday)', weeks:'Number of weeks', frequency:'Visits per week',
    slot:'Weekly time', choose:'Choose a time', estimate:'Estimated lesson total', visits:'visits',
    travel:'Travel is extra at 50p per mile per visit, up to 30 miles. Elwira confirms the billable distance.',
    consent:'I am the parent or guardian and agree to submit this request.', submit:'Send request',
    sent:'Request saved. Keep this reference for your records.', pending:'This is a request, not a confirmed booking.',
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
    home:'Portal lekcji', book:'Zapytaj o lekcje', owner:'Panel nauczyciela', sample:'Wypróbuj podpis',
    intro:'Wybierz daty i godziny lekcji. Elwira potwierdzi terminy i dojazd przed wysłaniem umowy.',
    contact:'Imię i nazwisko rodzica lub opiekuna', email:'Adres e-mail', area:'Miejscowość lub kod pocztowy',
    kind:'Rodzaj wizyty', individual:'Indywidualna', siblings:'Rodzeństwo', length:'Minuty na ucznia', count:'Liczba wizyt', tierLabel:'Rabaty za cykl lekcji', visitUnit:'wizyt', base:'Cena podstawowa za wizytę', siblingSaving:'Rabat dla rodzeństwa za wizytę', recurring:'Rabat za cykl za wizytę', perVisit:'Cena lekcji za wizytę',
    pupil:'Imię ucznia', start:'Pierwszy tydzień od poniedziałku', weeks:'Liczba tygodni', frequency:'Wizyty w tygodniu',
    slot:'Termin tygodniowy', choose:'Wybierz termin', estimate:'Szacowana cena lekcji', visits:'wizyt',
    travel:'Dojazd dodatkowo 50 pensów za milę na wizytę, do 30 mil. Elwira potwierdzi odległość.',
    consent:'Jestem rodzicem lub opiekunem i zgadzam się wysłać zapytanie.', submit:'Wyślij zapytanie',
    sent:'Zapytanie zapisane. Zachowaj numer zgłoszenia.', pending:'To zapytanie. Rezerwacja wymaga potwierdzenia.',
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
const nav = () => '<nav class="portal-nav"><a href="/portal/?lang=' + lang + '">' + w.home + '</a><a href="' +
  location.pathname + '?lang=' + (lang === 'en' ? 'pl' : 'en') +
  (page==='book' && location.search.includes('plan=') ? '&amp;' + calculatorParams(calculatorSelection(new URLSearchParams(location.search))) : '') +
  '">' + w.language + '</a></nav>';
const start = title => {
  document.documentElement.lang = lang;
  document.getElementById('portal-header').innerHTML = nav();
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
  start(w.title);
  const params=new URLSearchParams(location.hash.slice(1)), memberToken=params.get('member');
  let member=null;
  if(memberToken) {
    history.replaceState(null,'',location.pathname+'?lang='+lang);
    member=await api('membership-read',{token:memberToken});
  }
  const extra=lang==='pl' ? {
    plan:'Sposób rezerwacji', single:'Jedna lekcja', bundle:'Wiele lekcji', membership:'Członkostwo miesięczne',
    redeem:'Wykorzystaj kredyt', learner:'Uczeń', adult:'Uczę się samodzielnie jako osoba dorosła', guardian:'Rodzic lub opiekun',
    adultName:'Imię i nazwisko', membershipInfo:'Cztery wizyty w ciągu miesiąca od aktywacji. Niewykorzystane kredyty wygasają. Odnowienie ręczne. Dojazd dodatkowo.',
    memberConsent:'Rozumiem zasady członkostwa i proszę o jego aktywację po potwierdzeniu płatności.',
    adultConsent:'Potwierdzam dane i proszę o rezerwację.', prepaid:'Wykorzystano opłacony kredyt', memberTitle:'Członkostwo',
    remaining:'Pozostałe kredyty', expires:'Wygasa', redeemLink:'Zarezerwuj wizytę z kredytu'
  } : {
    plan:'Booking option', single:'Single lesson', bundle:'Multiple lessons', membership:'Monthly membership',
    redeem:'Redeem a credit', learner:'Learner', adult:'I am an adult learning for myself', guardian:'Parent or guardian',
    adultName:'Your full name', membershipInfo:'Four visits within one month of activation. Unused credits expire. Renew manually. Travel is extra.',
    memberConsent:'I understand the membership terms and request activation after payment is confirmed.',
    adultConsent:'I confirm these details and request a booking.', prepaid:'Prepaid credit used', memberTitle:'Membership',
    remaining:'Remaining credits', expires:'Expires', redeemLink:'Book a prepaid visit'
  };
  const ui=lang==='pl' ? {
    steps:['Dla kogo','Lekcje','Terminy','Dane kontaktowe','Podsumowanie'], who:'Dla kogo są lekcje?',
    myself:'Dla mnie', children:'Dla mojego dziecka lub dzieci', child:'Dziecko',
    addChild:'Dodaj kolejne dziecko', remove:'Usuń', childName:'Imię dziecka', childAge:'Wiek w latach',
    length:'Długość lekcji', each:'min na dziecko', totalTime:'Czas całej wizyty', next:'Dalej',
    review:'Sprawdź zgłoszenie', step:'Krok', of:'z', schedule:'Terminy wizyt', plan:'Sposób rezerwacji',
    adultLabel:'Twoje imię i nazwisko', guardianLabel:'Imię i nazwisko rodzica lub opiekuna',
    guardianConsent:'Potwierdzam, że jestem rodzicem lub opiekunem uprawnionym do rezerwacji i akceptuję ustalenia dotyczące bezpieczeństwa.',
    requestConsent:'Potwierdzam dane i proszę o rezerwację.', changed:'Zmiana sposobu rezerwacji wyczyściła wybrane terminy.'
  } : {
    steps:['Who for','Lessons','Schedule','Contact details','Review'], who:'Who are the lessons for?',
    myself:'Myself', children:'My child or children', child:'Child',
    addChild:'Add another child', remove:'Remove', childName:'Child’s first name', childAge:'Age in years',
    length:'Lesson length', each:'min per child', totalTime:'Total visit length', next:'Next',
    review:'Review your request', step:'Step', of:'of', schedule:'Visit schedule', plan:'Booking option',
    adultLabel:'Your full name', guardianLabel:'Parent or guardian’s full name',
    guardianConsent:'I confirm I am the parent or guardian authorised to book for these children and acknowledge the safeguarding arrangements.',
    requestConsent:'I confirm these details and request a booking.', changed:'Changing the booking option cleared the selected dates.'
  };
  const reviewUi=lang==='pl' ? {
    intro:'Sprawdź dane przed wysłaniem.', booking:'Rezerwacja', dates:'Daty i godziny', contact:'Kontakt',
    edit:'Zmień', price:'Szacowana cena lekcji', visits:'wizyty', perVisit:'za wizytę',
    info:'Informacje o cenach', infoTitle:'Ceny i rabaty', close:'Zamknij', tiers:'Rabaty za cykl lekcji',
    travel:'Dojazd zostanie potwierdzony osobno.', travelEstimate:'Szacowana suma z dojazdem', credit:'Wykorzystany kredyt',
    more:'Pokaż wszystkie terminy', sibling:'Stawka dla rodzeństwa obowiązuje przy wspólnej wizycie.'
  } : {
    intro:'Check your details before sending.', booking:'Booking', dates:'Dates and times', contact:'Contact',
    edit:'Edit', price:'Estimated lesson total', visits:'visits', perVisit:'per visit',
    info:'About pricing', infoTitle:'Pricing and discounts', close:'Close', tiers:'Recurring lesson discounts',
    travel:'Travel is confirmed separately.', travelEstimate:'Estimated total with travel', credit:'Prepaid credit used',
    more:'Show all dates', sibling:'The sibling rate applies when children share a visit.'
  };
  const step=(n,content)=>'<div class="booking-step" data-step="'+n+'"'+(n?' hidden':'')+'><h2 tabindex="-1">'+(n===0?ui.who:ui.steps[n])+'</h2>'+content+'</div>';
  const recipientChoice=(value,label)=>'<label class="recipient-choice"><input type="radio" name="recipient" value="'+value+'" required> <span>'+label+'</span></label>';
  app.innerHTML += '<p>'+w.intro+'</p><form id="booking" novalidate>'+
    '<div class="wizard-progress"><p id="step-status" aria-live="polite"></p><progress id="step-progress" max="5" value="1" aria-labelledby="step-status"></progress></div>'+
    step(0,'<div class="recipient-choices">'+recipientChoice('adult',ui.myself)+recipientChoice('guardian',ui.children)+'</div>'+
      '<input type="hidden" name="learnerType" value=""><input type="hidden" name="pupilCount" value="1"><input type="hidden" name="kind" value="individual">'+
      '<div id="child-controls" hidden></div>')+
    step(1,select(extra.plan,'plan',member ? [['redeem',extra.redeem]] : [['single',extra.single],['bundle',extra.bundle],['membership',extra.membership]])+
      '<div id="length-choice"></div><p id="duration-summary" class="muted"></p><p id="live-price" aria-live="polite"></p>')+
    step(2,'<p id="schedule-note" class="notice" hidden>'+ui.changed+'</p><div id="schedule"></div>')+
    step(3,'<label><span id="contact-name-label"></span><input name="customer" required></label>'+
      field(w.email,'email','','email')+field(w.area,'area'))+
    step(4,'<p class="review-intro">'+reviewUi.intro+'</p>'+
      '<section class="review-price" aria-live="polite"><div class="review-price-heading"><span id="price-heading">'+reviewUi.price+'</span>'+
      '<button type="button" class="info-button" id="price-info-button" aria-label="'+reviewUi.info+'" aria-haspopup="dialog">i</button></div>'+
      '<strong id="estimate"></strong><p id="price-meta" class="muted"></p><dl id="breakdown" hidden></dl>'+
      '<p id="travel-estimate" hidden></p><p class="muted">'+reviewUi.travel+'</p></section>'+
      '<div id="review-details"></div><div id="consent"></div>'+
      '<dialog id="price-info" aria-labelledby="price-info-title"><h3 id="price-info-title">'+reviewUi.infoTitle+'</h3>'+
      '<p>'+reviewUi.sibling+'</p><div id="price-tiers"><h4>'+reviewUi.tiers+'</h4><ul id="tier-list"></ul></div>'+
      '<p>'+w.travel+'</p><button type="button" id="price-info-close">'+reviewUi.close+'</button></dialog>')+
    '<div class="wizard-actions"><button type="button" id="wizard-back" hidden>'+w.back+'</button>'+
    '<button type="button" id="wizard-next">'+ui.next+'</button><button type="submit" id="wizard-submit" hidden>'+w.submit+'</button></div></form>';
  const f=document.getElementById('booking'), e=f.elements;
  const preset=calculatorSelection(new URLSearchParams(location.search));
  const sample=params.get('sample');
  let calendar=null, currentStep=0, editingReview=false, childCount=member?.pupils.length || (sample==='siblings'?2:preset.pupils);
  let childNames=member?.pupils.slice() || [], childAges=member?.pupilAges?.map(String) || [], contactNames={adult:'',guardian:''};
  const pupilCount=()=>Number(e.pupilCount.value);
  if(!member && !sample) {
    try {if(!e.area.value) e.area.value=sessionStorage.getItem('lesson-place') || '';} catch {}
    travelReady().then(ready=>{if(ready) {e.area.id ||= 'area';placePicker(e.area,{lang,onMiles:miles=>{preset.miles=miles;updateEstimate();}});}});
  }
  const setLength=(value=60)=>{
    const lengths=Array.from({length:32},(_,i)=>(i+1)*15)
      .map(total=>total/pupilCount()).filter(n=>Number.isInteger(n) && n>=15 && n<=120 && n%5===0 &&
        (!member || [pricing.version,'time-volume-v8'].includes(member.pricingVersion) || [30,45,60].includes(n)));
    document.getElementById('length-choice').innerHTML=select(ui.length,'minutes',lengths.map(n=>[n,n+' min']));
    const closest=lengths.reduce((best,n)=>Math.abs(n-value)<Math.abs(best-value)?n:best,lengths[0]);
    e.minutes.value=String(closest);
    if(member) e.minutes.disabled=true;
  };
  const syncKind=()=>{
    e.pupilCount.value=String(e.learnerType.value==='guardian'?childCount:1);
    e.kind.value=pupilCount()===1?'individual':'siblings';
  };
  const isAdult=()=>e.learnerType.value==='adult';
  const renderChildren=()=>{
    const box=document.getElementById('child-controls');
    box.hidden=e.learnerType.value!=='guardian';
    if(box.hidden) {box.innerHTML='';return;}
    box.innerHTML=Array.from({length:childCount},(_,i)=>
      '<fieldset class="child-fields"><legend>'+ui.child+' '+(i+1)+'</legend>'+
      field(ui.childName,'pupil'+i,childNames[i] || '', 'text',member?'readonly':'')+
      '<label>'+ui.childAge+'<input type="number" name="pupilAge'+i+'" min="0" max="17" step="1" inputmode="numeric" value="'+esc(childAges[i] || '')+'" '+
      (member?'readonly':'required')+'></label>'+
      (i>0 && !member?'<button type="button" data-remove-child="'+i+'" aria-label="'+ui.remove+' '+ui.child+' '+(i+1)+'">'+ui.remove+'</button>':'')+
      '</fieldset>').join('')+(!member && childCount<4?'<button type="button" id="add-child">+ '+ui.addChild+'</button>':'');
  };
  const updateWho=()=>{
    const old=Number(e.minutes?.value || 60);
    syncKind();renderChildren();setLength(old);bindLength();people();updateEstimate();
    calendar?.setOptions(calendarOptions());
  };
  const recipients=Array.from(f.querySelectorAll('[name="recipient"]'));
  if(!member) e.plan.value=sample? 'bundle':preset.plan;
  if(member || ['individual','siblings'].includes(sample)) {
    e.learnerType.value=member?.learnerType || 'guardian';
    recipients.forEach(el=>{el.checked=el.value===e.learnerType.value;});
  }
  if(member) {
    recipients.forEach(el=>el.disabled=true);
    e.email.value=member.email; e.area.value=member.area;
    for(const el of [e.email,e.area]) el.disabled=true;
    contactNames[e.learnerType.value]=member.customer;
  }
  recipients.forEach(el=>el.onchange=()=>{
    contactNames[e.learnerType.value]=e.customer.value;
    e.learnerType.value=el.value;updateWho();
  });
  document.getElementById('child-controls').onclick=event=>{
    const button=event.target.closest('button');if(!button || member) return;
    if(button.id==='add-child' && childCount<4) {childCount++;}
    else if(button.dataset.removeChild!=null && childCount>1) {
      childNames.splice(Number(button.dataset.removeChild),1);childAges.splice(Number(button.dataset.removeChild),1);childCount--;
    } else return;
    updateWho();
    (document.getElementById('add-child') || document.querySelector('#child-controls button:last-of-type'))?.focus();
  };
  const count=()=>e.plan.value==='membership'?4:Math.max(1,calendar?.getVisits().length || 0);
  const visitLabel=()=>count()===1?(lang==='pl'?'wizyta':'visit'):w.visits;
  const updateEstimate=()=>{
    const n=Number(e.minutes.value);
    document.getElementById('duration-summary').textContent=e.learnerType.value==='guardian'?
      n+' '+ui.each+' · '+ui.totalTime+': '+(n*pupilCount())+' min':'';
    const q=quoteLessons({kind:e.kind.value,pupilCount:pupilCount(),minutes:Number(e.minutes.value),visits:count(),version:member?.pricingVersion || pricing.version});
    const prepaid=e.plan.value==='redeem';
    const shown=prepaid ? quoteLessons({kind:e.kind.value,pupilCount:pupilCount(),minutes:Number(e.minutes.value),visits:4,version:member.pricingVersion}) : q;
    document.getElementById('price-heading').textContent=prepaid?reviewUi.credit:reviewUi.price;
    document.getElementById('estimate').textContent=money(prepaid?shown.perVisit:q.total);
    document.getElementById('price-meta').textContent=count()+' '+visitLabel()+' · '+(n*pupilCount())+' min'+
      (count()>1?' · '+money(shown.perVisit)+' '+reviewUi.perVisit:'');
    document.getElementById('live-price').textContent=(prepaid?extra.prepaid:w.estimate)+' · '+money(prepaid?shown.perVisit:shown.total)+' · '+count()+' '+visitLabel();
    const rows=reviewPriceRows(shown);
    const breakdown=document.getElementById('breakdown');
    breakdown.hidden=!rows.length;
    breakdown.innerHTML=rows.map(([key,amount])=>'<dt>'+esc(w[key]+(key==='recurring'?' ('+shown.percent+'%)':''))+
      '</dt><dd>'+esc((amount<0?'−':'')+money(Math.abs(amount)))+'</dd>').join('');
    const travelEstimate=document.getElementById('travel-estimate');
    travelEstimate.hidden=true;
    if(!member && preset.miles>0) {
      const travel=Math.round(preset.miles*50);
      travelEstimate.hidden=false;
      travelEstimate.textContent=reviewUi.travelEstimate+' · '+money(shown.total+travel*count());
    }
    const tiers=[3,4,8,12,16].map(visits=>({visits,percent:quoteLessons({kind:e.kind.value,
      pupilCount:pupilCount(),minutes:n,visits,version:member?.pricingVersion || pricing.version})?.percent || 0}))
      .filter((t,i,a)=>t.percent>0 && (i===0 || t.percent!==a[i-1].percent));
    document.getElementById('price-tiers').hidden=!tiers.length;
    document.getElementById('tier-list').innerHTML=tiers.map((t,i)=>
      '<li>'+t.visits+(i===tiers.length-1?'+':tiers[i+1].visits===t.visits+1?'':'–'+(tiers[i+1].visits-1))+
      ' '+w.visitUnit+' · '+t.percent+'%</li>').join('');
    if(!calendar?.getVisits().length && e.plan.value!=='membership') {
      document.getElementById('estimate').textContent=lang==='pl'?'Wybierz termin, aby zobaczyć cenę.':'Choose a lesson to see the price.';
      breakdown.hidden=true;travelEstimate.hidden=true;
    }
  };
  const people=()=>{
    document.getElementById('contact-name-label').textContent=isAdult()?ui.adultLabel:ui.guardianLabel;
    e.customer.value=contactNames[e.learnerType.value] || '';
    e.customer.readOnly=!!member;
  };
  e.customer.oninput=()=>{contactNames[e.learnerType.value]=e.customer.value;};
  document.getElementById('child-controls').oninput=event=>{
    const match=/^pupil(Age)?(\d+)$/.exec(event.target.name);
    if(match) (match[1]?childAges:childNames)[Number(match[2])]=event.target.value;
  };
  const calendarOptions=()=>({kind:e.kind.value,pupilCount:pupilCount(),minutes:Number(e.minutes.value)});
  let scheduledMode=null;
  const schedule=()=>{
    const box=document.getElementById('schedule'), mode=e.plan.value;
    if(scheduledMode===mode) return;
    if(calendar?.getVisits().length) document.getElementById('schedule-note').hidden=false;
    calendar?.destroy();calendar=null;scheduledMode=mode;
    if(mode==='membership') {box.innerHTML='<p>'+extra.membershipInfo+'</p>';return;}
    box.innerHTML='<div id="booking-calendar"></div>';
    calendar=mountCalendar(document.getElementById('booking-calendar'),{
      lang,today:ukDate(),...calendarOptions(),mode,api,initialRepeatCount:!member && !params.has('sample') && params.has('visits') && mode==='bundle'?preset.visits:null,onChange:()=>updateEstimate()
    });
  };
  e.plan.onchange=()=>{if(scheduledMode!==null) schedule();updateEstimate();};
  const bindLength=()=>{e.minutes.onchange=()=>{updateEstimate();calendar?.setOptions(calendarOptions());};};
  const consent=()=>{
    const box=document.getElementById('consent'), key=e.learnerType.value+'|'+e.plan.value;
    if(box.dataset.key===key) return;
    box.dataset.key=key;
    const label=[isAdult()?ui.requestConsent:ui.guardianConsent,e.plan.value==='membership'?extra.memberConsent:''].filter(Boolean).join(' ');
    box.innerHTML=checked('consent',label);
  };
  if(sample==='individual' || sample==='siblings') {
    contactNames.guardian='Demo Parent';childCount=sample==='siblings'?2:1;
    childNames=Array.from({length:childCount},(_,i)=>'Demo Child '+(i+1));
    childAges=Array.from({length:childCount},()=> '10');
    e.email.value='parent@example.invalid';e.area.value='Demo town';
  }
  syncKind();renderChildren();setLength(member?.minutes || preset.minutes);bindLength();people();
  const renderStep=(focus=true)=>{
    document.querySelectorAll('.booking-step').forEach((el,i)=>{el.hidden=i!==currentStep;});
    document.getElementById('step-status').textContent=ui.step+' '+(currentStep+1)+' '+ui.of+' 5 · '+ui.steps[currentStep];
    document.getElementById('step-progress').value=currentStep+1;
    document.getElementById('wizard-back').hidden=currentStep===0;
    document.getElementById('wizard-next').hidden=currentStep===4;
    document.getElementById('wizard-submit').hidden=currentStep!==4;
    if(focus) f.querySelector('[data-step="'+currentStep+'"] h2').focus();
  };
  const validStep=i=>{
    const section=f.querySelector('[data-step="'+i+'"]');
    for(const el of section.querySelectorAll('input,select,textarea')) {
      if(!el.disabled && !el.checkValidity()) {currentStep=i;renderStep(false);el.reportValidity();return false;}
    }
    if(i===2 && e.plan.value!=='membership') {
      if(!calendar?.isValid() || (e.plan.value==='bundle' && calendar.getVisits().length<2)) {
        calendar?.explain();return false;
      }
    }
    return true;
  };
  const review=()=>{
    if(!isAdult()) {
      childNames=Array.from({length:childCount},(_,i)=>e['pupil'+i].value);
      childAges=Array.from({length:childCount},(_,i)=>e['pupilAge'+i].value);
    }
    const group=(title,step,body)=>'<section class="review-group"><div class="review-group-heading"><h3>'+esc(title)+'</h3>'+
      '<button type="button" class="review-edit" data-review-edit="'+step+'" aria-label="'+esc(reviewUi.edit+' '+title)+'">'+reviewUi.edit+'</button></div>'+body+'</section>';
    const line=value=>'<p>'+esc(value)+'</p>';
    const learners=isAdult()?ui.myself:childNames.map((name,i)=>name+(childAges[i]!=='' && childAges[i]!=null?' · '+(lang==='pl'?'wiek ':'age ')+childAges[i]:'')).join(', ');
    const duration=Number(e.minutes.value)*pupilCount();
    const dates=(calendar?.getVisits() || []).map(v=>{
      const date=new Intl.DateTimeFormat(lang==='pl'?'pl-PL':'en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
        .format(new Date(v.date+'T00:00:00Z'));
      return esc(date+' · '+formatHour(v.hour)+'–'+formatHour(v.hour+duration/60));
    });
    const dateList=items=>'<ul class="review-dates">'+items.map(d=>'<li>'+d+'</li>').join('')+'</ul>';
    const scheduleBody=e.plan.value==='membership'?line(extra.membershipInfo):
      dateList(dates.slice(0,3))+(dates.length>3?'<details><summary>'+reviewUi.more+' ('+dates.length+')</summary>'+dateList(dates.slice(3))+'</details>':'');
    document.getElementById('review-details').innerHTML=
      group(reviewUi.booking,1,line(learners)+line(e.plan.selectedOptions[0].textContent+' · '+duration+' min'))+
      group(reviewUi.dates,2,scheduleBody)+
      group(reviewUi.contact,3,line(e.customer.value)+line(e.email.value)+line(e.area.value));
    consent();e.consent.checked=false;updateEstimate();
  };
  const next=()=>{
    if(!validStep(currentStep)) return;
    if(currentStep===1) schedule();
    if(editingReview) {
      const from=currentStep;editingReview=false;
      for(let i=from+1;i<=3;i++) {
        if(i===2) schedule();
        currentStep=i;renderStep(false);
        if(!validStep(i)) {renderStep();return;}
      }
      review();currentStep=4;renderStep();return;
    }
    if(currentStep===3) review();
    currentStep=Math.min(4,currentStep+1);renderStep();updateEstimate();
  };
  document.getElementById('review-details').onclick=event=>{
    const button=event.target.closest('[data-review-edit]');if(!button) return;
    editingReview=true;currentStep=Number(button.dataset.reviewEdit);renderStep();
  };
  const info=document.getElementById('price-info');
  document.getElementById('price-info-button').onclick=()=>{if(info.showModal) info.showModal();else info.setAttribute('open','');};
  document.getElementById('price-info-close').onclick=()=>{if(info.close) info.close();else info.removeAttribute('open');};
  info.onclick=event=>{
    if(event.target!==info) return;
    const r=info.getBoundingClientRect();
    if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) {
      if(info.close) info.close();else info.removeAttribute('open');
    }
  };
  document.getElementById('wizard-next').onclick=next;
  document.getElementById('wizard-back').onclick=()=>{editingReview=false;currentStep=Math.max(0,currentStep-1);renderStep();};
  renderStep(false);updateEstimate();
  f.onsubmit=async event=>{
    event.preventDefault();
    if(currentStep<4) {next();return;}
    for(let i=0;i<5;i++) if(!validStep(i)) return;
    const button=document.getElementById('wizard-submit');button.disabled=true;
    try {await sendRequest();} catch(err){
      if(err.status===409 && calendar) {currentStep=2;renderStep();calendar.refreshAvailability();}
      error(err);
    } finally {button.disabled=false;}
  };
  async function sendRequest(){
    const data={customer:e.customer.value,email:e.email.value,area:e.area.value,kind:e.kind.value,estimatedMiles:member?null:preset.miles,
      minutes:Number(e.minutes.value),learnerType:e.learnerType.value,language:lang,consent:e.consent.checked,
      pupils:isAdult()?[e.customer.value]:childNames.slice(0,childCount),
      pupilAges:isAdult() || (member && !member.pupilAges)?null:childAges.slice(0,childCount).map(Number)};
    let result;
    if(e.plan.value==='membership') result=await api('membership-request',data);
    else result=await api('request',{...data,visits:calendar.getVisits(),membershipToken:memberToken});
    start(w.sent); app.innerHTML+='<section><p>'+w.pending+'</p><p class="muted">'+esc(result.id)+'</p><a href="'+url('')+'">'+w.back+'</a></section>';
  }
}
async function memberPage() {
  const token=new URLSearchParams(location.hash.slice(1)).get('token');
  history.replaceState(null,'',location.pathname+'?lang='+lang);
  if(!token) return needLink(lang==='pl'?'Członkostwo':'Membership');
  const m=await api('membership-read',{token});
  const labels=lang==='pl'?['Członkostwo','Pozostałe kredyty','Wygasa','Zarezerwuj wizytę']:['Membership','Remaining credits','Expires','Book a prepaid visit'];
  start(labels[0]);
  app.innerHTML+='<section><p>'+esc(m.customer)+' · '+esc(m.kind==='siblings'?w.siblings:w.individual)+' · '+m.minutes+' min</p>'+
    m.periods.map(p=>'<p>'+labels[1]+' · '+p.remaining+'/4 · '+labels[2]+' '+esc(p.ends)+'</p>').join('')+
    '<a class="button" href="/portal/book?lang='+lang+'#member='+token+'">'+labels[3]+'</a></section>';
}
const needLink = title => {
  start(title);
  app.innerHTML += '<section><p>' + (lang === 'pl' ? 'Otwórz tę stronę z prywatnego linku od Elwiry. Po odświeżeniu otwórz link ponownie.'
    : 'Open this page from the private link Elwira sent you. If you refreshed it, open the link again.') + '</p><a class="button" href="' + url('') + '">' + w.back + '</a></section>';
};
const agreementRows = s => [[w.tutor,s.tutor],[w.businessAddress,s.businessAddress],[w.businessEmail,s.businessEmail],
  [w.customer,s.customer],...(s.pupils?.length ? [[w.pupil,s.pupils.join(', ')]] : []),[w.location,s.location],[w.first,s.firstDate],[w.schedule,s.schedule],
  [w.kind,s.kind==='siblings'?w.siblings:w.individual],...(s.minutesPerPupil?[[w.length,s.minutesPerPupil]]:[]),
  ...(s.pricing?[[w.recurring,s.pricing.percent+'%']]:[]),...(s.prepaid?[[lang==='pl'?'Opłacony kredyt':'Prepaid credit','£'+s.prepaid.amount]]:[]),[w.fee,'£'+s.fee],[w.travelFee,'£'+s.travel],[w.total,'£'+s.total],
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
  app.innerHTML+='<p>'+esc(identity.name)+' · '+esc(identity.email)+'</p>';
  const minutes=data.visits.reduce((n,v)=>n+v.minutes,0), today=ukDate();
  const weekMinutes=data.visits.filter(v=>v.visit_date>=weekStart() && v.visit_date<=today).reduce((n,v)=>n+v.minutes,0);
  const monthMinutes=data.visits.filter(v=>v.visit_date.startsWith(today.slice(0,7))).reduce((n,v)=>n+v.minutes,0);
  const families=data.bookings.map(b=>[b.customer,data.visits.filter(v=>v.booking_id===b.id).reduce((n,v)=>n+v.minutes,0)]).filter(([,m])=>m);
  app.innerHTML+='<section><h2>'+w.teaching+'</h2><p>'+ (minutes/60).toFixed(2)+' '+w.hours+'</p><p>'+w.week+' · '+(weekMinutes/60).toFixed(2)+
    ' | '+w.month+' · '+(monthMinutes/60).toFixed(2)+'</p><h3>'+w.family+'</h3>'+families.map(([n,m])=>'<p>'+esc(n)+' · '+(m/60).toFixed(2)+'</p>').join('')+
    '</section><section id="result" hidden></section><section id="enquiries"></section><section id="memberships"></section><section id="customer-reviews"></section><section><h2>'+w.requests+'</h2><div id="requests"></div></section>'+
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
  await ownerMemberships(document.getElementById('memberships'));
  await ownerReviews(document.getElementById('customer-reviews'));
  const result=(r)=>{
    const box=document.getElementById('result'); box.hidden=false;
    const link=location.origin+'/portal/sign#token='+r.invite;
    box.innerHTML='<h2>'+w.invite+'</h2><input readonly id="private-link" aria-label="Invitation link"><button id="copy-link">'+w.copy+'</button>';
    box.querySelector('input').value=link;
    bind('#copy-link',async()=>{await navigator.clipboard.writeText(link); document.getElementById('copy-link').textContent=w.copied;});
    box.scrollIntoView({block:'start'});
  };
  const refresh=async r=>{await owner(); if(r?.invite) result(r);};
  const requests=document.getElementById('requests');
  const {business}=await api('business');
  if(!data.bookings.length) requests.textContent=w.none;
  for (const b of data.bookings) {
    const card=document.createElement('article');
    card.innerHTML='<h3>'+esc(b.customer)+'</h3><p>'+esc(b.email)+' · '+esc(b.area)+'</p><p>'+esc(pupilSummary(b.pupils,b.pupilAges))+
      ' · '+esc(b.pupils.length)+' · '+esc(b.kind==='siblings'?w.siblings:w.individual)+' · '+b.duration_per_pupil+' min</p><p class="muted">'+esc(scheduleText(b))+
      '</p>'+(b.estimated_miles==null?'':'<p>'+esc(lang==='pl'?'Szacowany dojazd':'Estimated travel')+' · '+esc(b.estimated_miles)+' mi</p>')+
      '<p>'+w.status+' · '+esc(({requested:lang==='pl'?'Oczekuje':'Requested',confirmed:lang==='pl'?'Potwierdzona':'Confirmed',declined:lang==='pl'?'Odrzucona':'Declined',cancelled:lang==='pl'?'Anulowana':'Cancelled'})[b.status]||b.status)+(b.signed_at?' · '+w.signed:'')+'</p>';
    requests.append(card);
    if (b.status==='requested') {
      const f=document.createElement('form');
      f.innerHTML='<div class="grid">'+field(w.tutor,'tutor',business.tutor)+
        field(w.businessAddress,'businessAddress',business.businessAddress)+field(w.businessEmail,'businessEmail',business.businessEmail,'email')+
        field(w.location,'location')+field(w.miles,'miles',String(b.estimated_miles??0),'number','min="0" max="30" step="0.01"')+
        field(w.payment,'payment',lang==='pl'?'Płatność po każdej wizycie':'Pay after each visit')+
        field(w.cancellation,'cancellation',lang==='pl'?'Powiadom nauczyciela jak najszybciej':'Contact tutor as soon as possible')+
        field(w.supervision,'supervision',lang==='pl'?'Opiekun pozostaje na miejscu':'Parent remains on premises')+
        '</div>'+checked('checked',w.confirmCheck)+'<button type="submit">'+w.confirm+'</button>';
      card.append(f);
      f.onsubmit=async e=>{e.preventDefault(); const btn=f.querySelector('button');btn.disabled=true;
        try {await refresh(await api('confirm-booking',{...formData(f),id:b.id,guardian:b.learner_type!=='adult'}));} catch(err){error(err);btn.disabled=false;}};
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
async function ownerMemberships(section) {
  const l=lang==='pl'?{
    title:'Członkostwa',none:'Brak członkostw',activate:'Aktywuj',renew:'Odnów',paid:'Potwierdzam otrzymanie płatności',
    link:'Utwórz nowy prywatny link',warning:'Nowy link unieważnia poprzedni.',remaining:'Pozostałe kredyty',expires:'Wygasa',
    copy:'Kopiuj link',private:'Prywatny link członkostwa'
  }:{
    title:'Memberships',none:'No memberships yet.',activate:'Activate',renew:'Renew',paid:'I confirm payment was received',
    link:'Generate a new private link',warning:'A new link invalidates the previous link.',remaining:'Remaining credits',expires:'Expires',
    copy:'Copy link',private:'Private membership link'
  };
  const {memberships}=await api('membership-list');
  section.innerHTML='<h2>'+l.title+'</h2>'+(memberships.length?'':'<p>'+l.none+'</p>');
  for(const m of memberships) {
    const card=document.createElement('article');
    card.innerHTML='<h3>'+esc(m.customer)+'</h3><p>'+esc(m.email)+' · '+esc(m.kind==='siblings'?w.siblings:w.individual)+
      ' · '+m.minutes+' min · '+money(m.price)+'</p><p>'+w.status+' · '+esc(m.status)+'</p>'+
      '<p>'+esc(pupilSummary(m.pupils,m.pupilAges))+'</p>'+
      (m.estimatedMiles==null?'':'<p>'+esc(lang==='pl'?'Szacowany dojazd':'Estimated travel')+' · '+esc(m.estimatedMiles)+' mi</p>')+
      m.periods.map(p=>'<p>'+l.remaining+' · '+p.remaining+'/4 · '+l.expires+' '+esc(p.ends)+'</p>').join('');
    const f=document.createElement('form');
    f.innerHTML=checked('paid',l.paid)+'<button type="submit">'+(m.status==='requested'?l.activate:l.renew)+'</button>';
    card.append(f);
    f.onsubmit=async e=>{
      e.preventDefault(); const btn=f.querySelector('button');btn.disabled=true;
      try {await api(m.status==='requested'?'membership-activate':'membership-renew',{id:m.id,paid:f.elements.paid.checked});await owner();}
      catch(err){error(err);btn.disabled=false;}
    };
    if(m.status==='active') {
      const btn=document.createElement('button');btn.textContent=l.link;card.append(btn);
      const note=document.createElement('p');note.textContent=l.warning;card.append(note);
      btn.onclick=async()=>{
        if(!confirm(l.warning)) return;
        try {
          const r=await api('membership-link',{id:m.id});
          const box=document.getElementById('result'); box.hidden=false;
          box.innerHTML='<h2>'+l.private+'</h2><input readonly aria-label="Membership link"><button id="copy-member">'+l.copy+'</button>';
          const link=location.origin+'/portal/member?lang='+lang+'#token='+r.token;
          box.querySelector('input').value=link;
          bind('#copy-member',async()=>{await navigator.clipboard.writeText(link);});
          box.scrollIntoView({block:'start'});
        }catch(err){error(err);}
      };
    }
    section.append(card);
  }
}

function actionButton(card,label,action,id,done) {
  const button=document.createElement('button');button.textContent=label;card.append(button);
  button.onclick=async()=>{if(!confirm(w.confirmAction)) return; button.disabled=true;
    try {await done(await api(action,{id}));} catch(e){error(e);button.disabled=false;}};
}
if(page==='legacy') { import('/portal/client.js').catch(error); }
else if(page==='book') booking().catch(error);
else if(page==='member') memberPage().catch(error);
else if(page==='review') reviewPage().catch(error);
else if(page==='owner') owner().catch(error);
else if(page==='sign') sign().catch(error);
else home();
