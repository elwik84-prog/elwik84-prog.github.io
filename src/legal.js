// Policy drafts for review before publication. Keep both languages aligned.
export const legal = {
  en: {
    label: 'Legal information',
    draft: 'Draft for review',
    draftNote: 'These policies are proposed for review. Business details and booking arrangements must be confirmed before publication.',
    settings: 'Visit alert settings',
    allow: 'Allow visit alerts',
    decline: 'Turn off visit alerts',
    choice: 'Your choice is saved on this browser. You can change it here at any time.',
    saved: 'Your preference has been saved.',
    unknown: 'No preference saved',
    on: 'Visit alerts allowed',
    off: 'Visit alerts off',
    contact: 'Contact Elwira',
    pages: {
      privacy: {
        title: 'Privacy notice',
        sections: [
          ['Who is responsible', 'Elwira Kitala is the person responsible for personal information used for this piano teaching and accompaniment business. Use the contact form to ask about privacy or exercise your rights.'],
          ['Information and purposes', 'When you enquire, I receive your name, email address, chosen topic and message. I use these to respond and discuss a possible booking. If you book, I may also need scheduling, location and payment records to provide the service and meet accounting obligations. I also keep brief attendance, lesson duration, learning goals and progress notes to support tuition. An online booking request collects your name, email, lesson address or postcode, pupil first names and ages, chosen times and when you accepted the booking terms. I email you a link to confirm your address and updates about the booking through an email provider. Address suggestions and travel distance are looked up with Google. Please avoid including sensitive information in an initial enquiry.'],
          ['Legal bases', 'I use enquiry and booking details where necessary to take steps at your request before a contract or to perform it. I use records where required by law for accounting. Optional visit alerts require your permission, which you can withdraw in the cookie and tracking notice.'],
          ['Who receives information', 'The website uses Web3Forms for email enquiries. Ordinary enquiries may also be relayed through a Cloudflare Worker to Telegram. Privacy complaints selected on the form are sent by email only. Website hosting and these providers may process technical information. If you allow visit alerts, the Worker sends the page, device category, referring site and approximate region or country to Telegram. Providers may process information outside the UK. Transfer arrangements must be checked before publication.'],
          ['Retention', 'I keep enquiries only as long as needed to respond and manage follow-up. Booking and financial records are kept for the period needed to provide the service and meet legal obligations. Messages in email and Telegram should be reviewed and deleted when no longer needed. The final retention schedule is to be confirmed.'],
          ['Your rights', 'You may request access, correction, erasure, restriction or portability where applicable, and object to processing based on legitimate interests. You can withdraw consent at any time. Contact me through the contact form. To complain about data protection, select Privacy complaint on the contact form. I will acknowledge your complaint within 30 days, investigate without undue delay, keep you informed and explain the outcome. You can also complain to the Information Commissioner’s Office at ico.org.uk.'],
          ['Children', 'A parent or guardian should make enquiries for a child. Please share only the information needed to arrange lessons and discuss any additional needs privately.']
        ]
      },
      cookies: {
        title: 'Cookies and tracking',
        sections: [
          ['Browser storage', 'The site uses browser storage to remember your visit alert choice. If you allow alerts, local and session storage help distinguish a returning browser and limit alerts to once per session. The site does not need advertising cookies to display lessons or accept enquiries.'],
          ['Optional visit alerts', 'If you opt in, a Cloudflare Worker receives the page, device category and referring website origin. Cloudflare can derive an approximate region or country from the connection. The alert is sent to Elwira through Telegram. The Worker does not intentionally store IP addresses, but service providers may process connection data.'],
          ['Change your choice', 'Visit alerts are off until you allow them. You can turn them off below at any time. Turning them off stops future alerts and clears the site’s visit recognition storage. See the privacy notice for information about your rights.']
        ]
      },
      booking: {
        title: 'Booking terms',
        sections: [
          ['Bookings and agreement', 'Sending an enquiry does not book a lesson or performance. An online booking request holds your chosen time. Confirm your email within 24 hours or the time is released. The lesson is booked only when Elwira confirms it; she may decline or suggest another time, which you can accept or refuse. Before a booking is agreed, I will confirm the service, date, duration, location, total price and any travel charge in writing. Please check these details before accepting.'],
          ['Prices and payment', 'When booking online you can choose to pay by card straight away or to pay in person. Card payments are handled by Stripe; card details are not stored on this website. Money paid for a booking Elwira declines is refunded in full. The proposed rates are £35 per individual hour and £30 per hour per child for two siblings. Two 30-minute lessons cost £30 total. Three visits receive 5% off. Recurring bookings receive 10% off 4–7 visits, 15% off 8–11, 20% off 12–15 and 25% off 16 or more. Travel is quoted separately at 50p per mile up to 30 miles. The written agreement will specify the mileage calculation, total charge, payment date and any deposit before you accept.'],
          ['Lessons and accompaniment', 'The agreed service will be provided with reasonable care and skill. For accompaniment, please agree the repertoire, rehearsal time and exam or performance details in advance. No exam result is guaranteed.'],
          ['Changes and cancellations', 'You can cancel from your booking link, free of charge, up to 24 hours before a lesson starts. A lesson cancelled with less than 24 hours’ notice, or missed, is charged in full. If you paid by card and you cancel, the card processing fee taken by Stripe is deducted from your refund, because Stripe does not return it. If I cancel or decline, you get a full refund for lessons not given, or another time if you prefer. Your legal cancellation rights below are not affected.'],
          ['Running late', 'Running late happens, so just let me know when you can. If my diary allows, we finish later and you get your full time. If it does not, I will try to add up to 15 missed minutes to another lesson. A lesson only counts as missed if I have heard nothing after 30 minutes. If I am late, you get your full time or your money back for the minutes lost.'],
          ['Moving a lesson and illness', 'Each lesson can be moved once, free of charge, from your booking link, at least 24 hours before it; further moves are by agreement. If a pupil is ill, tell me as soon as you can: once in any three months I will not charge for a cancellation with less than 24 hours’ notice because of illness.'],
          ['Stopping a multi-lesson booking early', 'Multi-lesson discounts depend on the number of lessons. If you stop early, the lessons already taken or charged are priced at the rate for that number of lessons, and the difference is taken from your refund or added to what you owe.'],
          ['Paying in person and price changes', 'Payment in person is due at each lesson. If a lesson is unpaid, I may pause further lessons until it is settled. I will give at least four weeks’ notice of any price change, and lessons already booked keep their price.'],
          ['Your cancellation rights', 'If a consumer booking is made at a distance or off premises and the law gives you a cancellation right, you generally have 14 days from the day after the contract is made to cancel. Contact me with a clear statement. If you expressly request work during that period, a proportionate charge may apply where the law allows. Your rights may depend on the circumstances. Where a statutory cancellation is valid, refunds will be made within the legal time limit, normally 14 days after notice. If you request an early start, you may lose the right to cancel once the service is fully performed only where the legal conditions are met.'],
          ['Problems and complaints', 'Please use the contact form if something goes wrong. Explain the issue and the booking details so I can look into it. Your statutory consumer rights remain in place.']
        ]
      },
      safeguarding: {
        title: 'Safeguarding',
        sections: [
          ['Before the first lesson', 'For a child, a parent or guardian must arrange the lessons and agree the location, supervising adult and arrival and collection arrangements in writing. An agreed adult should remain on the premises and be readily available throughout. If the agreed adult is absent, the lesson will be paused until safe arrangements are made.'],
          ['Professional boundaries', 'Lessons take place in an agreed, visible teaching space. Scheduling and feedback for children go through the parent or guardian. Physical guidance is avoided unless necessary for teaching, explained first and freely agreed to. Anyone can ask to stop. I do not transport pupils or take responsibility for childcare outside the agreed lesson.'],
          ['Privacy and progress', 'I keep brief factual notes on attendance, lesson duration, learning goals and next steps. Parents or adult pupils can ask about progress and how their information is used. Photos, audio and video require a separate, specific agreement in advance.'],
          ['Raising a concern', 'A parent, pupil or tutor can pause a lesson if they feel unsafe. Please raise concerns through the contact form. For a child at immediate risk, call 999. In Essex, contact the Children and Families Hub on 0345 603 7627 for child protection concerns. Allegations about an adult working with children can be referred to the Essex LADO on 03330 139 797.'],
        ]
      },
      business: {
        title: 'Business and complaints',
        sections: [
          ['Business identity', 'Elwira Kitala offers piano lessons and accompaniment in Chelmsford and surrounding areas. Use the contact form for enquiries. The legal trading details and geographical address must be confirmed and provided where required before a contract is made.'],
          ['Complaints', 'Please contact me with the booking details and a description of the issue. I will review the concern and respond. If we cannot resolve it, I will explain any applicable alternative dispute resolution options. This does not affect your statutory rights.'],
          ['Website information', 'Website content is provided to help you enquire about services. Availability and prices are confirmed in the written booking agreement. Please ask if anything is unclear.']
        ]
      }
    }
  },
  pl: {
    label: 'Informacje prawne',
    draft: 'Projekt do weryfikacji',
    draftNote: 'Te zasady są propozycją do sprawdzenia. Dane działalności i warunki rezerwacji wymagają potwierdzenia przed publikacją.',
    settings: 'Ustawienia alertów',
    allow: 'Zezwól na alerty',
    decline: 'Wyłącz alerty',
    choice: 'Wybór jest zapisywany w tej przeglądarce. Możesz go zmienić w każdej chwili.',
    saved: 'Zapisano ustawienie.',
    unknown: 'Brak zapisanego wyboru',
    on: 'Alerty włączone',
    off: 'Alerty wyłączone',
    contact: 'Kontakt z Elwirą',
    pages: {
      privacy: {
        title: 'Prywatność',
        sections: [
          ['Administrator danych', 'Elwira Kitala odpowiada za dane osobowe wykorzystywane w działalności związanej z lekcjami fortepianu i akompaniamentem. W sprawach prywatności skorzystaj z formularza kontaktowego.'],
          ['Dane i cele', 'Zapytanie zawiera imię, e-mail, temat i wiadomość. Wykorzystuję je do odpowiedzi i rozmowy o rezerwacji. Po rezerwacji mogę potrzebować danych dotyczących terminów, miejsca i płatności. Zapisuję też krótkie informacje o obecności, czasie lekcji, celach i postępach w nauce. W pierwszej wiadomości nie podawaj danych wrażliwych. Prośba o rezerwację online zawiera imię i nazwisko, e-mail, adres lub kod pocztowy lekcji, imiona i wiek uczniów, wybrane terminy oraz czas akceptacji warunków. Link potwierdzający i informacje o rezerwacji wysyłam e-mailem przez dostawcę poczty. Podpowiedzi adresów i odległość dojazdu pochodzą z usługi Google.'],
          ['Podstawy prawne', 'Dane wykorzystuję do podjęcia działań przed zawarciem umowy lub jej wykonania oraz do realizacji obowiązków prawnych związanych z księgowością. Opcjonalne alerty wymagają zgody, którą można wycofać na stronie dotyczącej plików cookie.'],
          ['Odbiorcy danych', 'Web3Forms obsługuje zapytania e-mail. Zwykłe zapytania mogą być przekazywane przez Cloudflare Worker do Telegrama. Skargi dotyczące prywatności wybrane w formularzu są wysyłane tylko e-mailem. Dostawcy hostingu i usług mogą przetwarzać dane techniczne poza Wielką Brytanią. Po wyrażeniu zgody alert zawiera stronę, rodzaj urządzenia, witrynę odsyłającą i przybliżony region lub kraj. Zasady transferu danych wymagają sprawdzenia przed publikacją.'],
          ['Przechowywanie', 'Zapytania przechowuję przez czas potrzebny do odpowiedzi i dalszego kontaktu. Dokumenty rezerwacji i płatności są przechowywane zgodnie z potrzebami usługi i obowiązkami prawnymi. Wiadomości w poczcie i Telegramie należy usuwać, gdy nie są już potrzebne. Ostateczny okres przechowywania wymaga potwierdzenia.'],
          ['Twoje prawa', 'W odpowiednich przypadkach możesz żądać dostępu, sprostowania, usunięcia, ograniczenia lub przeniesienia danych. Możesz wycofać zgodę i wnieść sprzeciw wobec przetwarzania na podstawie uzasadnionego interesu. Wybierz w formularzu Skarga dotycząca prywatności, aby złożyć skargę. Potwierdzę jej otrzymanie w ciągu 30 dni, wyjaśnię sprawę bez zbędnej zwłoki i poinformuję o postępach oraz wyniku. Możesz też złożyć skargę do ICO na ico.org.uk.'],
          ['Dzieci', 'Zapytania dotyczące dzieci powinien wysyłać rodzic lub opiekun. Podawaj tylko dane potrzebne do organizacji lekcji.']
        ]
      },
      cookies: {
        title: 'Pliki cookie i śledzenie',
        sections: [
          ['Pamięć przeglądarki', 'Strona zapisuje wybór dotyczący alertów. Po wyrażeniu zgody pamięć lokalna i sesyjna pomaga rozpoznać powracającą przeglądarkę i ograniczyć alert do jednego na sesję. Formularz i informacje o lekcjach nie wymagają reklamowych plików cookie.'],
          ['Opcjonalne alerty', 'Po wyrażeniu zgody Cloudflare Worker otrzymuje stronę, rodzaj urządzenia i witrynę odsyłającą. Cloudflare może ustalić przybliżony region lub kraj na podstawie połączenia. Alert trafia do Elwiry przez Telegram. Worker celowo nie zapisuje adresów IP, ale dostawcy mogą przetwarzać dane połączenia.'],
          ['Zmiana wyboru', 'Alerty są wyłączone do czasu wyrażenia zgody. Możesz je wyłączyć poniżej w każdej chwili. Wyłączenie zatrzymuje przyszłe alerty i usuwa dane rozpoznawania wizyt. Więcej informacji znajdziesz na stronie prywatności.']
        ]
      },
      booking: {
        title: 'Warunki rezerwacji',
        sections: [
          ['Rezerwacja i umowa', 'Wysłanie zapytania nie oznacza rezerwacji. Prośba o rezerwację online wstrzymuje wybrany termin. Potwierdź e-mail w ciągu 24 godzin, inaczej termin zostanie zwolniony. Lekcja jest zarezerwowana dopiero po potwierdzeniu przez Elwirę, która może odmówić lub zaproponować inny termin do przyjęcia albo odrzucenia. Przed zawarciem umowy potwierdzę pisemnie usługę, datę, czas trwania, miejsce, cenę całkowitą i koszt dojazdu. Sprawdź te informacje przed akceptacją.'],
          ['Ceny i płatności', 'Rezerwując online, możesz zapłacić kartą od razu albo na lekcji. Płatności kartą obsługuje Stripe; dane karty nie są zapisywane na tej stronie. Pieniądze za rezerwację, której Elwira nie przyjmie, są zwracane w całości. Proponowana cena to £35 za godzinę indywidualną i £30 za godzinę na dziecko dla dwojga rodzeństwa. Dwie lekcje po 30 minut kosztują £30 łącznie. Pakiet 3 wizyt daje 5% rabatu. Niewykorzystane kredyty wygasają z końcem okresu. Rabat wynosi 10% za 4–7 wizyt, 15% za 8–11, 20% za 12–15 i 25% za 16 lub więcej wizyt. Dojazd do 30 mil wyceniam osobno po 50 pensów za milę. Wycena określi koszt i sposób oraz termin płatności. Ewentualną zaliczkę uzgadniamy wcześniej.'],
          ['Wykonanie usługi', 'Usługę wykonam z należytą starannością. Przy akompaniamencie ustalamy repertuar, próby oraz szczegóły egzaminu lub występu. Wynik egzaminu nie jest gwarantowany.'],
          ['Zmiany i odwołania', 'Możesz bezpłatnie odwołać rezerwację przez swój link najpóźniej 24 godziny przed lekcją. Lekcja odwołana później lub nieodbyta z powodu nieobecności jest płatna w całości. Gdy odwołujesz lekcję opłaconą kartą, od zwrotu odejmowana jest opłata Stripe za obsługę karty, ponieważ Stripe jej nie oddaje. Jeśli to ja odwołam lub odmówię, zwracam całą kwotę za niewykonane lekcje albo ustalamy inny termin. Nie ogranicza to ustawowych praw opisanych poniżej.'],
          ['Spóźnienia', 'Spóźnienia się zdarzają, więc po prostu daj znać, gdy możesz. Jeśli mój grafik pozwala, kończymy później i masz pełny czas lekcji. Jeśli nie, postaram się dodać do 15 utraconych minut do innej lekcji. Lekcja liczy się jako nieodbyta dopiero, gdy po 30 minutach nie mam żadnej wiadomości. Jeśli to ja się spóźnię, masz pełny czas albo zwrot za utracone minuty.'],
          ['Przekładanie lekcji i choroba', 'Każdą lekcję można raz bezpłatnie przełożyć przez swój link, co najmniej 24 godziny przed nią; kolejne zmiany po uzgodnieniu. Gdy uczeń jest chory, napisz jak najszybciej: raz na trzy miesiące nie pobieram opłaty za odwołanie z powodu choroby z wyprzedzeniem krótszym niż 24 godziny.'],
          ['Przerwanie serii lekcji', 'Rabaty zależą od liczby lekcji. Jeśli przerwiesz serię wcześniej, lekcje odbyte lub płatne są wyceniane według stawki dla ich liczby, a różnica jest potrącana ze zwrotu lub dodawana do należności.'],
          ['Płatność na lekcji i zmiany cen', 'Płatność na lekcji należy się przy każdej lekcji. Gdy lekcja jest nieopłacona, mogę wstrzymać kolejne do czasu rozliczenia. O zmianie cen powiadomię co najmniej cztery tygodnie wcześniej, a zarezerwowane lekcje zachowują cenę.'],
          ['Prawo odstąpienia', 'Jeśli przy umowie na odległość lub poza lokalem przysługuje prawo odstąpienia, zwykle wynosi ono 14 dni od dnia następującego po zawarciu umowy. Prześlij jednoznaczne oświadczenie. Przy wyraźnej prośbie o rozpoczęcie usługi w tym okresie może obowiązywać proporcjonalna opłata, jeśli prawo na to pozwala. Przy skutecznym odstąpieniu zwrot nastąpi w ustawowym terminie, zwykle do 14 dni od zawiadomienia. Po pełnym wykonaniu usługi prawo odstąpienia może wygasnąć, jeśli spełniono warunki prawne.'],
          ['Reklamacje', 'W razie problemu skorzystaj z formularza i podaj szczegóły rezerwacji. Twoje ustawowe prawa konsumenta pozostają bez zmian.']
        ]
      },
      safeguarding: {
        title: 'Ochrona dzieci',
        sections: [
          ['Przed pierwszą lekcją', 'W przypadku dziecka rodzic lub opiekun ustala lekcje oraz pisemnie uzgadnia miejsce, obecność osoby dorosłej i zasady przyprowadzenia i odbioru. Uzgodniona osoba dorosła powinna pozostawać na miejscu i być dostępna przez całą lekcję. W razie jej nieobecności lekcja zostaje wstrzymana do czasu zapewnienia bezpiecznych warunków.'],
          ['Granice zawodowe', 'Lekcje odbywają się w uzgodnionym, widocznym miejscu. Terminy i informacje o postępach dzieci przekazuję rodzicowi lub opiekunowi. Fizyczne wskazówki stosuję tylko gdy są potrzebne, po wyjaśnieniu i dobrowolnej zgodzie. Każdy może poprosić o przerwę. Nie przewożę uczniów ani nie sprawuję opieki poza uzgodnioną lekcją.'],
          ['Prywatność i postępy', 'Zapisuję krótkie, rzeczowe informacje o obecności, czasie lekcji, celach i kolejnych krokach. Rodzice i dorośli uczniowie mogą zapytać o postępy i wykorzystanie danych. Zdjęcia oraz nagrania wymagają osobnej, konkretnej zgody z wyprzedzeniem.'],
          ['Zgłaszanie obaw', 'Rodzic, uczeń lub nauczyciel może przerwać lekcję, jeśli czuje się niebezpiecznie. Obawy można zgłosić przez formularz kontaktowy. W bezpośrednim zagrożeniu dziecka dzwoń pod 999. W Essex sprawy ochrony dzieci zgłaszaj pod 0345 603 7627, a zarzuty dotyczące osoby pracującej z dziećmi do LADO pod 03330 139 797.'],
        ]
      },
      business: {
        title: 'Działalność i reklamacje',
        sections: [
          ['Dane działalności', 'Elwira Kitala oferuje lekcje fortepianu i akompaniament w Chelmsford i okolicy. Skorzystaj z formularza kontaktowego. Dane prawne i adres działalności wymagają potwierdzenia i podania tam, gdzie jest to wymagane przed zawarciem umowy.'],
          ['Reklamacje', 'Prześlij szczegóły rezerwacji i opis problemu. Rozpatrzę zgłoszenie i odpowiem. Jeśli nie rozwiążemy sprawy, wyjaśnię dostępne możliwości pozasądowego rozstrzygania sporów. Prawa ustawowe pozostają bez zmian.'],
          ['Informacje na stronie', 'Informacje pomagają w wysłaniu zapytania. Dostępność i ceny potwierdzamy w pisemnej umowie. W razie pytań skontaktuj się ze mną.']
        ]
      }
    }
  }
};
export const legalSlugs = ['privacy', 'cookies', 'booking', 'safeguarding', 'business'];
