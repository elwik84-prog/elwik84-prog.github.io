// All wording lives here. Facts come from the advert text and the music parts of the CV only.
export const t = {
  en: {
    nav: { home: 'Home', about: 'About', contact: 'Contact' },
    switchTo: 'Polski', draft: 'Draft preview – not published',
    title: 'Piano lessons & accompaniment',
    area: 'Chelmsford and surrounding areas',
    intro: 'Professional pianist with a background in classical piano. In-person lessons for all levels.',
    cta: 'Get in touch', more: 'About me',
    services: [
      ['Piano lessons', 'In-person, one-to-one, for all levels. Including preparation for ABRSM exams.'],
      ['Accompaniment', 'For singers, musicians and graded examinations, Grades 1–8.'],
      ['Travel', 'Based in Chelmsford. Up to 30 miles, at 50p per mile. Lesson prices on request.'],
    ],
    watch: 'Listen', videoTodo: 'To add: two or three recordings or videos',
    reviews: 'Reviews', reviewTodo: 'To add: reviews, with permission from the people who wrote them',
    closing: 'Interested in lessons or need an accompanist?',
    aboutTitle: 'About me',
    bio: [
      'I am a classically trained pianist based in Chelmsford, with a Master’s degree in music from Częstochowa, Poland.',
      'I have taught piano to children at LMAT School in Loughton, preparing pupils for ABRSM exams, led early years music workshops and assisted at the piano for a children’s choir.',
      'I speak English and Polish.',
    ],
    portraitTodo: 'To add: a photo of Elwira at the piano',
    timelineTitle: 'Training and experience',
    timeline: [
      ['2017–2018', 'Piano teacher, LMAT School, Loughton'],
      ['2016–2017', 'Volunteer piano assistant, children’s choir, Salvation Army, Chelmsford'],
      ['2013–2014', 'Volunteer music teacher, Woodcroft Nursery School, Chelmsford'],
      ['2011', 'MA in Art in Music, Jan Długosz University, Częstochowa'],
      ['2003', 'Music High School, Częstochowa: classical music and piano'],
      ['', 'Piano teaching course (PTC)'],
    ],
    contactTitle: 'Contact', contactIntro: 'Tell me a little about what you are looking for.',
    form: { name: 'Your name', email: 'Your email', topic: 'I am interested in', topics: ['Piano lessons', 'Accompaniment', 'Something else'], message: 'Message', send: 'Send message', privacy: 'Your details are used only to reply to your enquiry.', off: 'The form is not connected yet, so messages cannot be sent.' },
  },
  pl: {
    nav: { home: 'Start', about: 'O mnie', contact: 'Kontakt' },
    switchTo: 'English', draft: 'Wersja robocza – nieopublikowana',
    title: 'Lekcje fortepianu i akompaniament',
    area: 'Chelmsford i okolice',
    intro: 'Zawodowa gra na fortepianie i klasyczne wykształcenie. Lekcje na żywo dla każdego poziomu.',
    cta: 'Napisz do mnie', more: 'O mnie',
    services: [
      ['Lekcje fortepianu', 'Indywidualne, na żywo, dla każdego poziomu. Także przygotowanie do egzaminów ABRSM.'],
      ['Akompaniament', 'Dla wokalistów, instrumentalistów i na egzaminy, stopnie 1–8.'],
      ['Dojazd', 'Chelmsford. Dojazd do 30 mil, 50 pensów za milę. Cena lekcji do uzgodnienia.'],
    ],
    watch: 'Posłuchaj', videoTodo: 'Do dodania: dwa lub trzy nagrania',
    reviews: 'Opinie', reviewTodo: 'Do dodania: opinie, za zgodą autorów',
    closing: 'Szukasz lekcji lub akompaniamentu?',
    aboutTitle: 'O mnie',
    bio: [
      'Klasyczne wykształcenie pianistyczne i tytuł magistra sztuki w zakresie muzyki z Częstochowy. Mieszkam w Chelmsford.',
      'Doświadczenie obejmuje lekcje fortepianu dla dzieci w LMAT School w Loughton i przygotowanie do egzaminów ABRSM, warsztaty muzyczne dla najmłodszych oraz pomoc przy fortepianie w chórze dziecięcym.',
      'Mówię po polsku i po angielsku.',
    ],
    portraitTodo: 'Do dodania: zdjęcie Elwiry przy fortepianie',
    timelineTitle: 'Wykształcenie i doświadczenie',
    timeline: [
      ['2017–2018', 'Lekcje fortepianu, LMAT School, Loughton'],
      ['2016–2017', 'Wolontariat przy fortepianie, chór dziecięcy, Salvation Army, Chelmsford'],
      ['2013–2014', 'Wolontariat, zajęcia muzyczne, Woodcroft Nursery School, Chelmsford'],
      ['2011', 'Magister sztuki w zakresie muzyki, Uniwersytet im. Jana Długosza, Częstochowa'],
      ['2003', 'Liceum muzyczne, Częstochowa: muzyka klasyczna i fortepian'],
      ['', 'Kurs nauczania gry na fortepianie (PTC)'],
    ],
    contactTitle: 'Kontakt', contactIntro: 'Napisz kilka słów o tym, czego szukasz.',
    form: { name: 'Imię i nazwisko', email: 'Twój e-mail', topic: 'Interesują mnie', topics: ['Lekcje fortepianu', 'Akompaniament', 'Inne'], message: 'Wiadomość', send: 'Wyślij', privacy: 'Dane służą tylko do odpowiedzi na zapytanie.', off: 'Formularz nie jest jeszcze podłączony, więc nie można wysłać wiadomości.' },
  },
};
export const link = (lang, page = '') => {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  return base + (lang === 'pl' ? 'pl/' : '') + (page ? page + '/' : '');
};
