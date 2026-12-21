# Curriculum: A1 to B2

**Status: draft for review.** No lesson content is produced until this plan is approved
(build phase 2 in CLAUDE.md). The order below refines the suggested order in CLAUDE.md;
every change to it is listed in [Changes to the suggested order](#changes-to-the-suggested-order).

**For the native reviewer.** Serbian is in *italics*. Please check that every phrase is
natural, everyday, ekavian Serbian, and that register labels (informal / formal) are right.
Lines marked **Check:** are questions for you. Corrections go straight into this file
(git keeps the history).

---

## 1. The fastest route to real conversation

The goal is to hold everyday conversations as soon as possible, not to "cover" grammar.
Every unit is built on these rules:

1. **Conversation first.** Each unit starts from a real situation you will meet in Serbia
   or with your partner's family, and ends with you taking part in that conversation.
2. **Chunks before rules.** High-value phrases are taught whole long before their grammar
   is explained: *Kako se zoveš?*, *Sviđa mi se*, *Treba mi*, *Može jedna kafa?*,
   *Nedostaješ mi*. You can say them on day one; the grammar unit later explains why
   they work. This is the single biggest speed-up.
3. **Spoken frequency decides.** Words are chosen by how often they are said, not by
   topic completeness. No zoo animals, stationery or post-office forms. If a word is
   not useful in conversation within the next few weeks, it waits.
4. **Recognise first, produce second.** Hard forms (rare cases in the plural, the aorist,
   verbal adverbs) are taught for understanding before (or instead of) producing them.
5. **Use what you already know.** Notes compare Serbian with Italian and Spanish
   wherever it helps (see section 3). Many things that are hard for English speakers are
   easy for you.
6. **Spaced repetition does the memorising.** Every new word, chunk and grammar pattern
   enters the review queue; mistakes come back sooner. Reviews are unlimited.
7. **Use it the same day.** Each unit ends with a *mission*: one or two sentences to say
   for real, to your partner or her family, that day. Real use is what makes words stick.

### Size and pace

| Level | Units | Lessons (5 per unit + unit review) | New words (total) | At ~15 min/day |
| --- | --- | --- | --- | --- |
| A1 | 12 | 72 | ~380 | ~3 months |
| A2 | 13 | 78 | ~450 (~830) | ~3–4 months |
| B1 | 12 | 72 | ~800 (~1,630) | ~5–6 months |
| B2 | 10 | 60 | ~900 (~2,530) | ~6 months |

A lesson is 3–5 minutes and introduces 6–10 new words or chunks; the rest of the daily
15 minutes is review. Honest note: the app can take you to confident everyday conversation
(A2/B1) on its own; real B2 also needs lots of listening and talking with people. The
missions are there to start that from the first week.

---

## 2. How every unit works

Each unit has five short lessons and a unit review (the trophy on the path):

| Lesson | What happens |
| --- | --- |
| 1. The conversation | A short dialogue in the unit's situation. You listen, read, tap words for hints, answer comprehension questions. New words are highlighted. |
| 2–4. The parts | The dialogue's words, chunks and grammar, taught one piece at a time with word tiles, matching, listening, typing, fill-the-ending and dialogue replies. A grammar card opens the first time a new pattern appears. |
| 5. Your turn | The same conversation again, now with you speaking (dialogue reply and branching roleplay with several valid paths). |
| Unit review | Everything in the unit, mixed, plus a few items from earlier units. Passing it unlocks the next unit. You can also test out of a unit from here. |

Every unit lists:

- **Situation**: the conversation the unit builds towards.
- **You'll be able to**: what you can do afterwards (can-do goals).
- **Grammar**: what is explained, with a grammar card.
- **Chunks**: phrases taught whole, often before their grammar.
- **Core words**: the most important new vocabulary (the full list, with frequency rank
  and forms, goes into `content/vocab.json` during content production).
- **Mission**: something to say for real.

### Recurring characters

The dialogues follow the same people, so the story builds up:

- **You.** Your lines use the forms you choose in settings (masculine or feminine). The
  app teaches both forms (*umoran / umorna sam*, *bio / bila sam*).
- **Milica**, your partner, from Belgrade. (Rename to the real name if you like.)
- **Gordana and Dragan**, her parents: you use *Vi* with them.
- **Nikola**, her younger brother; **Marko and Ana**, friends; **Stefan**, a colleague.

### New words

A word or chunk met for the first time is highlighted in gold for the whole lesson; any
underlined word shows its meaning on tap; the lesson's results list the new words, which
then enter review. (This is already working in the design preview.)

---

## 3. Pronunciation and alphabet (Unit A1-01, plus a reference card)

Serbian is spelled exactly as it is spoken: 30 letters, one sound each, every letter
pronounced. For an Italian speaker most sounds are familiar:

| Letter | Sounds like | Example |
| --- | --- | --- |
| c | Italian *z* in *pizza* (ts) | *cena* (price) |
| č | Italian *ci* in *ciao*, hard | *čaj* (tea) |
| ć | a softer *ci*, tongue flat | *ćao*, *kuća* |
| dž | Italian *gi* in *giorno*, hard | *džem* (jam) |
| đ | a softer *gi* | *đak* (pupil), *Đorđe* |
| š | Italian *sc* in *scena* | *šta* (what) |
| ž | French *j* in *jour* | *žena* (woman) |
| j | Italian *i* in *ieri* | *ja* (I) |
| lj | Italian *gli* in *famiglia* | *ljubav* (love) |
| nj | Italian *gn* in *gnocchi* | *njen* (her) |
| h | a light Spanish *j* (*jamón*) | *hvala* |
| r | rolled; can be a vowel | *prst* (finger), *Srbija* |

- **č vs ć, dž vs đ**: the app accepts typing without diacritics but flags it; listening
  exercises train the difference.
- **Stress** is not written. Rule of thumb: in words of two or more syllables the stress
  is almost never on the last syllable. Stress and pitch are learned by ear (audio on
  every phrase).

---

## 4. Grammar map

What is taught where. *P* = you produce it; *R* = you recognise it.

| Topic | First as chunks | Explained | Level of mastery |
| --- | --- | --- | --- |
| Alphabet, pronunciation | | A1-01 | P |
| *biti* (to be), present | A1-01 | A1-02 | P |
| Questions (*da li*, *li*, *je l'*), negation | A1-01 | A1-02, A1-03 | P |
| Noun gender | | A1-02 | P |
| Present tense (-am, -im, -em) | A1-01 | A1-03 | P |
| Accusative singular | A1-04 | A1-04 | P |
| Possessives (*moj, tvoj…*) | A1-04 | A1-04 | P |
| *hteti* and polite ordering | A1-05 | A1-05 | P |
| Numbers 1–1,000, prices | A1-04 | A1-05 | P |
| *voleti / hteti + da + present* | A1-06 | A1-06 | P |
| *sviđa mi se, treba mi* (dative pronouns) | A1-06 | A2-04 | P |
| Locative singular (*u / na*) | A1-02 | A1-07 | P |
| Time, days, *hajde da* | A1-08 | A1-08 | P |
| Motion: location vs direction | A1-09 | A1-09 | P |
| Reflexive verbs (*se*) | A1-01 | A1-10, A2-09 | P |
| Adjective agreement (nom., acc. sg.) | A1-01 | A1-11 | P |
| Past tense (perfekat) | A1-12 | A2-01 | P |
| Genitive (quantities, *nema*, prepositions) | A1-02 | A2-02 | P |
| Future tense | A1-09 | A2-03 | P |
| Dative, ordinals, dates | A1-06 | A2-04 | P |
| Instrumental | A1-09 | A2-05 | P |
| Modal verbs | A1-02 | A2-06 | P |
| Accusative pronouns (*me, te, ga…*) | A1-06 | A2-07 | P |
| Imperative, *nemoj* | A1-12 | A2-08 | P |
| Vocative | | A2-10 | P |
| Plurals (nom., acc., gen.; other cases) | A1-04 | A2-11 | P / R |
| Comparatives, superlatives | A1-06 | A2-12 | P |
| Conditional (*bih*) | A1-05 | B1-03 | P |
| Aspect in depth | A2-01 | B1-01 | P |
| Prefixed verbs of motion | A1-09 | B1-02 | P |
| Relative clauses (*koji*) | | B1-04 | P |
| *da*-clauses, reported speech | A1-06 | B1-05 | P |
| Full plural declensions | A2-11 | B1-06 | P |
| Clitic order | A1-10 | B1-07 | P |
| Complex sentences | | B2-01 | P |
| Past conditional, *trebalo je da* | | B2-02 | P |
| Passive, impersonal *se* | A1-02 | B2-03 | P |
| Aorist, verbal adverbs | B1-09 | B2-07 | R |

Left out on purpose: the imperfect tense and the future perfect (rare in speech; recognition
only, in B2-07), archaic and literary forms, and Cyrillic (see open questions).

---

## 5. Level A1: survival conversations

By the end of A1 you can greet, introduce yourself, talk about family, work, likes and
your day, order in a café, meet up in town, make plans, and get through a family lunch
politely. About 380 words and chunks.

### A1-01 *Zdravo!* Greetings and names

- **Situation:** At a party, Milica introduces you to her friend Ana.
- **You'll be able to:** greet at any time of day, say your name, ask how someone is,
  say goodbye, and choose between *ti* and *Vi*.
- **Grammar:** the alphabet and its sounds; Serbian has no articles; *ti* (friends,
  family, people your age) vs *Vi* (strangers, older people, formal); *sam / si / je*
  as chunks.
- **Chunks:** *Zdravo!* · *Ćao!* (hi and bye, informal) · *Dobar dan.* · *Dobro jutro.* ·
  *Dobro veče.* · *Laku noć.* · *Kako si? / Kako ste?* · *Dobro sam, hvala. A ti?* ·
  *Nije loše.* · *Kako se zoveš? / Kako se zovete?* · *Zovem se…* · *Ja sam…* ·
  *Drago mi je.* · *Vidimo se!* · *Pozdrav!* · *Prijatno!* (leaving a shop)
- **Core words:** zdravo, ćao, dan, jutro, veče, noć, dobar, kako, dobro, loše, hvala,
  molim, izvini, izvinite, da, ne, i, a, ja, ti, Vi, ime, gospodin, gospođa, super, važi
- **Mission:** greet her family or friends with the right greeting for the time of day.
- **Check:** is *Pozdrav!* natural as a spoken goodbye, or mostly written?

### A1-02 *Odakle si?* Where you're from, languages

- **Situation:** At a café, Ana asks where you're from and which languages you speak.
- **You'll be able to:** say where you're from and where you live, talk about languages,
  and keep a conversation going when you don't understand.
- **Grammar:** *biti* in full (*sam, si, je, smo, ste, su*) and its negative (*nisam,
  nisi, nije…*); personal pronouns, usually dropped (as in Italian); yes/no questions
  with *da li* and *li*; noun gender (m / f / n) by ending; nationalities
  (*Italijan / Italijanka*); *iz Italije*, *u Beogradu* as chunks.
- **Chunks:** *Odakle si?* · *Ja sam iz Italije.* · *Živim u Beogradu.* ·
  *Da li govoriš engleski?* · *Govorim malo srpski.* · *Učim srpski.* ·
  *Ne razumem.* · *Možeš li da ponoviš?* · *Polako, molim te.* ·
  *Kako se kaže… na srpskom?* · *Šta znači…?*
- **Core words:** odakle, iz, Italija, Srbija, Beograd, Italijan, Italijanka, Srbin,
  Srpkinja, jezik, srpski, italijanski, engleski, španski, govoriti, razumeti, učiti,
  živeti, malo, mnogo, polako, ponoviti, stvarno, baš
- **Mission:** ask Milica *Kako se kaže… na srpskom?* about three things around you.
- **Note:** the survival chunks (*Ne razumem*, *Polako*, *Kako se kaže*) come this early
  on purpose: they keep any real conversation alive.

### A1-03 *Šta radiš?* Present tense, work and study

- **Situation:** Ana asks what you do for a living; later Milica texts *Šta radiš?*
  (what are you doing right now).
- **You'll be able to:** talk about your job or studies and what you're doing now; ask
  the basic question words.
- **Grammar:** present tense in three groups: *-am* (*čitam*), *-im* (*govorim*),
  *-em* (*pišem*), with the most common irregulars (*idem, mogu, hoću*); no separate
  "-ing" form (*radim* = I work / I'm working, as in Italian *lavoro*); negation with
  *ne*; question words.
- **Chunks:** *Šta radiš?* · *Radim kao…* · *Radim u firmi.* · *Studiram…* ·
  *Ništa posebno.* · *Odmaram.* · *Gledam seriju.* · *A ti?*
- **Core words:** raditi, studirati, gledati, slušati, čitati, pisati, znati, misliti,
  igrati, posao, firma, kancelarija, student, šta, ko, gde, kada, zašto, kako, sad,
  danas, često, uvek, nikad, ponekad, ništa, nešto
- **Mission:** answer Milica's next *Šta radiš?* in Serbian.

### A1-04 *Moja porodica* Family, *imati*, accusative

- **Situation:** Showing family photos on your phone to Milica's parents.
- **You'll be able to:** talk about your family and ask about theirs, give ages.
- **Grammar:** *imati / nemati*; the accusative singular (*Imam brata*, *Imam sestru*;
  things and neuter nouns don't change); possessives *moj, tvoj, njegov, njen, naš,
  vaš, njihov*; numbers 1–10; *godina* with numbers as a pattern.
- **Chunks:** *Ovo je moja mama.* · *Imaš li brata ili sestru?* · *Imam brata.* ·
  *Nemam brata.* · *Kako se zove tvoj brat?* · *Koliko imaš godina?* ·
  *Imam trideset godina.*
- **Core words:** porodica, roditelji, mama, tata, majka, otac, brat, sestra, sin,
  ćerka, dete, deca, muž, žena, dečko, devojka, baka, deda, prijatelj, prijateljica,
  drug, drugarica, pas, mačka, imati, godina, star, mlad, moj, tvoj, njegov, njen, naš,
  vaš, njihov, numbers 1–10
- **Mission:** show a photo and say who is who.

### A1-05 *Može jedna kafa?* Café and restaurant

- **Situation:** Ordering at a café and a restaurant, then paying.
- **You'll be able to:** order food and drinks the way people really do, ask prices,
  pay, and toast.
- **Grammar:** *hteti* (*hoću, hoćeš…; neću*); the polite *Hteo bih / Htela bih* as a
  chunk (the conditional comes in B1); *Može…?* and *Ja ću…*, the everyday ways to
  order; accusative of food and drink; numbers 11–1,000 and prices; *dve kafe,
  dva piva* as a pattern (explained with the genitive in A2).
- **Chunks:** *Može jedna kafa?* · *Ja ću kafu.* · *Za mene jedan sok.* ·
  *Šta ćeš da popiješ?* · *Kafa sa mlekom.* · *Bez šećera.* · *Račun, molim.* ·
  *Možemo li da platimo?* · *Koliko košta?* · *Izvolite.* · *Prijatno!* (enjoy your
  meal) · *Živeli!*
- **Core words:** kafa, čaj, voda, sok, pivo, vino, rakija, mleko, šećer, hleb, sir,
  meso, piletina, riba, salata, supa, pica, sendvič, kolač, sladoled, konobar, jelovnik,
  račun, kartica, keš (informal), gotovina, dinar, evro, koliko, koštati, skup, jeftin,
  ukusan, gladan, žedan, još, samo, hteti, platiti, jesti, piti
- **Mission:** order your own coffee next time you're out together.

### A1-06 *Sviđa mi se!* Likes, wants and needs

- **Situation:** Deciding with Milica what to do tonight; talking about music, food and
  films.
- **You'll be able to:** say what you like, love, want and need, and make a choice.
- **Grammar:** *voleti* + accusative; *voleti / hteti / želeti + da + present*
  (*Volim da kuvam*, *Hoću da idem*), the normal Serbian way instead of the infinitive;
  *sviđa mi se / sviđaju mi se*, *treba mi*, *svejedno mi je* as chunks (the dative
  pronouns *mi, ti* are explained in A2-04); *više volim* (I prefer).
- **Chunks:** *Sviđa mi se.* · *Ne sviđa mi se.* · *Šta ti se sviđa?* · *Treba mi…* ·
  *Hoćeš li da…?* · *Svejedno mi je.* · *Više volim pivo nego vino.* · *Može!* ·
  *Važi!* · *Volim te.*
- **Core words:** voleti, sviđati se, želeti, hteti, trebati, više, muzika, film,
  serija, knjiga, sport, fudbal, košarka, teretana, putovanje, putovati, kuvati, šetati,
  izlaziti, odmarati, zanimljiv, dosadan, lep, odličan
- **Mission:** tell Milica one thing you like and one you don't, about tonight's plan.

### A1-07 *Gde si?* Location, the locative

- **Situation:** Meeting up in town: *Gde si?* by phone, finding each other.
- **You'll be able to:** say where you and things are, ask for places, understand simple
  answers.
- **Grammar:** the locative singular after *u* and *na* (*u gradu, u kući, na poslu*);
  which places take *u* and which *na* (*na pijaci, na stanici, u prodavnici*);
  *kod kuće*, *kod mene* as chunks; *ispred, iza, pored, blizu* with chunks.
- **Chunks:** *Gde si?* · *Tu sam.* · *Stižem!* · *Kod kuće sam.* ·
  *Čekam te ispred kafića.* · *Gde je toalet?* · *Da li je daleko?* · *Blizu je.*
- **Core words:** gde, ovde, tu, tamo, kuća, stan, soba, grad, centar, ulica, trg, kafić,
  restoran, prodavnica, pijaca, apoteka, banka, bolnica, stanica, aerodrom, park, posao,
  fakultet, škola, levo, desno, pravo, blizu, daleko, ispred, iza, pored, čekati
- **Mission:** next time you meet, text *Tu sam!* or *Stižem!*.

### A1-08 *Kada se vidimo?* Time, days, plans

- **Situation:** Fixing a time with Marko for Saturday.
- **You'll be able to:** tell and ask the time, talk about days and parts of the day,
  suggest and accept plans.
- **Grammar:** telling time (*u pet*, *u pola šest* = 5:30, like German "halb sechs":
  a trap for Italian speakers); days with *u* + accusative (*u subotu*); *ujutru,
  popodne, uveče*; *Hajde da* + present (let's); present tense for planned future
  (*Sutra radim*).
- **Chunks:** *Koliko je sati?* · *U koliko sati?* · *Imaš li vremena sutra?* ·
  *Slobodan / Slobodna sam.* · *Zauzet / Zauzeta sam.* · *Može u sedam?* ·
  *Hajde da idemo u bioskop.* · *Vidimo se u subotu!* · *Kasnim pet minuta.* ·
  *Nema problema.*
- **Core words:** sat, minut, pola, četvrt, rano, kasno, sutra, prekosutra, juče, jutro,
  podne, popodne, veče, noć, ujutru, uveče, ponedeljak, utorak, sreda, četvrtak, petak,
  subota, nedelja, vikend, slobodan, zauzet, vreme, kasniti, bioskop
- **Mission:** propose a plan for the weekend in Serbian, with a day and a time.

### A1-09 *Idemo!* Going places

- **Situation:** Going out in Belgrade: deciding how to get there, who comes along.
- **You'll be able to:** say where you're going and how, invite someone along.
- **Grammar:** *ići, doći, otići* (*idem, dođem, odem*); direction vs location:
  *u grad* (accusative) vs *u gradu* (locative); colloquial *gde* for both; transport as
  chunks with the instrumental (*autobusom, taksijem, kolima*) and *peške*; *sa mnom,
  sa tobom* as chunks.
- **Chunks:** *Gde ideš?* · *Idem kući.* · *Idem na posao.* · *Idemo u grad?* ·
  *Dolaziš li?* · *Dolazim!* · *Idem peške.* · *Hoćeš sa mnom?* · *Uzećemo taksi.*
- **Core words:** ići, doći, otići, voziti, autobus, tramvaj, taksi, kola, auto, bicikl,
  voz, karta, peške, brzo, sporo, žuriti, stići
- **Mission:** ask Milica *Hoćeš sa mnom?* about something you're going to do.
- **Check:** *Uzećemo taksi* uses the future, taught in A2: fine as a chunk here, or
  better *Hajde da uzmemo taksi*?

### A1-10 *Moj dan* Daily routine, reflexive verbs

- **Situation:** Milica's mother asks what your normal day is like.
- **You'll be able to:** describe your day in order, say how often you do things.
- **Grammar:** reflexive verbs with *se* (*budim se, tuširam se, oblačim se, spremam se,
  vraćam se*); *se* goes in second position (*Kad se budiš?*); sequence words; frequency
  adverbs.
- **Chunks:** *U koliko sati ustaješ?* · *Prvo popijem kafu.* ·
  *Posle posla idem u teretanu.* · *Kasno ležem.* · *Umoran / Umorna sam.*
- **Core words:** ustajati, buditi se, tuširati se, oblačiti se, spremati se,
  doručkovati, ručati, večerati, spavati, leći, vraćati se, doručak, ručak, večera,
  prvo, onda, posle, pre, obično, uglavnom, svaki dan, umoran
- **Note:** *ručak* is the main meal, eaten around 2–4 pm.
- **Mission:** tell Milica three things you did in order this morning (in the present:
  *Prvo…, onda…*).

### A1-11 *Kakav je?* Describing people, things, weather

- **Situation:** Describing your flat and a friend to Milica; small talk about the
  weather.
- **You'll be able to:** describe people, places and things, and make weather small
  talk.
- **Grammar:** adjective agreement in the nominative and accusative singular
  (*dobar / dobra / dobro*, *dobrog / dobru / dobro*); *kakav, kakva, kakvo*;
  *vrlo, jako, baš, previše*; *hladno mi je* (it's cold for me) as a chunk.
- **Chunks:** *Kakvo je vreme?* · *Pada kiša.* · *Sunčano je.* · *Hladno mi je.* ·
  *Vruće mi je.* · *Baš je lepo!* · *Kakav je tvoj stan?* · *Jako je fin.*
- **Core words:** veliki, mali, nov, star, lep, ružan, dobar, loš, skup, jeftin,
  visok, nizak, pametan, fin, ljubazan, smešan, lak, težak, beo, crn, crven, plav,
  zelen, žut, siv, vreme, kiša, sneg, sunce, vetar, toplo, hladno, vruće, leto, zima,
  proleće, jesen
- **Mission:** start a conversation with a weather comment.

### A1-12 *Dobro došli!* Lunch with the family (A1 review)

- **Situation:** Sunday lunch at Gordana and Dragan's: arriving, being offered food
  (again and again), compliments, toasts, thanking and leaving.
- **You'll be able to:** handle a family visit politely in *Vi*, accept and refuse food,
  compliment the cook, thank your hosts.
- **Grammar:** *Vi* forms; hospitality imperatives as chunks (*Izvolite, Sedite,
  Uzmite*; the imperative comes in A2-08); first past-tense chunks (*Bilo je odlično*);
  review of A1.
- **Chunks:** *Dobro došli!* · *Izvolite, sedite.* · *Uzmite još!* ·
  *Hvala, sit / sita sam.* · *Baš je ukusno!* · *Odlično kuvate!* · *Živeli!* ·
  *Bilo je odlično.* · *Hvala vam za sve.* · *Nema na čemu.* · *Doviđenja!*
- **Core words:** dobro došli, gost, ručak, sto, stolica, tanjir, čaša, viljuška, nož,
  kašika, sit, dosta, poklon, cveće, čokolada, papuče, doviđenja
- **Culture:** bring flowers or chocolate; you will probably be offered slippers
  (*papuče*); the host will insist you eat more: say *Hvala, sit sam* more than once;
  Turkish-style coffee (*domaća kafa*) follows the meal.
- **Mission:** use five phrases from this unit at the next family lunch.

---

## 6. Level A2: everyday life

By the end of A2 you can tell what happened, make plans, shop, deal with health, phone
calls, directions and travel, talk about feelings and compare things. About 830 words in
total.

### A2-01 *Šta si radio za vikend?* Past tense

- **Situation:** Monday morning: telling Stefan about your weekend.
- **You'll be able to:** tell what you did and ask others, in the past.
- **Grammar:** the past tense (*perfekat*) = *sam / si / je…* + the *-l* form, which
  agrees in gender and number (*radio / radila / radili*). Like Italian *passato
  prossimo* with *essere*, with agreement every time: you have a head start. Negative
  *nisam radio*; questions *Da li si…? / Jesi li…?*; common irregulars (*bio, išao,
  došao, rekao, video, jeo, pio, mogao, hteo*); *sam* is a clitic and moves to second
  position.
- **Chunks:** *Šta si radio / radila za vikend?* · *Bio sam kod prijatelja.* ·
  *Išli smo u grad.* · *Bilo je super!* · *Nisam ništa radio.* · *Jesi li video…?* ·
  *Lepo smo se proveli.*
- **Core words:** juče, prekjuče, prošle nedelje, prošlog vikenda, pre (dva dana), već,
  još ne, upravo, provesti se, upoznati, kupiti, završiti, desiti se
- **Mission:** tell Milica what you did yesterday, in three sentences.

### A2-02 *Na pijaci* Genitive

- **Situation:** Shopping at the green market and the supermarket.
- **You'll be able to:** buy things in quantities, say what's missing, use the most
  common prepositions.
- **Grammar:** the genitive singular; numbers 2–4 (*dve jabuke*) and 5+ (*pet jabuka*,
  genitive plural as a pattern); quantities (*kilo paradajza, malo hleba, puno ljudi*);
  *nema* + genitive (*Nema mleka*); prepositions *od, iz, do, kod, bez, posle, pre,
  blizu, pored, oko*; possession (*stan mog brata*).
- **Chunks:** *Koliko košta kilo paradajza?* · *Dajte mi pola kile sira.* ·
  *Imate li…?* · *Nema više mleka.* · *To je sve, hvala.* · *Treba li vam kesa?*
- **Core words:** pijaca, supermarket, kilo, pola kile, komad, flaša, kesa, paket,
  puno, dosta, nekoliko, jabuka, banana, paradajz, krompir, luk, krastavac, paprika,
  jaje, jogurt, voće, povrće, kupiti, uzeti
- **Check:** *pola kile* vs *pola kilograma*: is *kila* the normal spoken form?

### A2-03 *Šta ćeš raditi?* Future tense

- **Situation:** Planning the summer holiday with Milica.
- **You'll be able to:** talk about plans and intentions, promise and predict.
- **Grammar:** the future: *ću, ćeš, će, ćemo, ćete, će* + infinitive (*Ja ću raditi*),
  the fused form (*Radiću, Ići ću*), and the very common Serbian *ću da* + present
  (*Ja ću da radim*); negative *neću*; questions *Hoćeš li…?*; *za* + time (*za dva
  dana*).
- **Chunks:** *Videćemo.* · *Javiću ti.* · *Šta ćeš raditi za vikend?* ·
  *Ići ćemo na more.* · *Neću moći.* · *Biće super!*
- **Core words:** sledeći, uskoro, kasnije, za, plan, odmor, more, planina, hotel,
  rezervisati, ostati, vratiti se, javiti se, moći
- **Mission:** say one plan for next week with the future tense.

### A2-04 *Srećan rođendan!* Dative, dates

- **Situation:** Nikola's birthday: choosing a gift, calling to wish him well.
- **You'll be able to:** say to whom you give, tell, send or show things; give dates;
  understand *sviđa mi se* and friends.
- **Grammar:** the dative singular (*bratu, sestri*); dative pronouns, long and short
  (*meni / mi, tebi / ti, njemu / mu, njoj / joj, nama / nam, vama / vam, njima / im*);
  verbs with the dative (*dati, reći, pokloniti, poslati, pomoći, javiti, pokazati*);
  why *sviđa mi se* and *treba mi* work; months, ordinal numbers and dates (*petog
  jula*).
- **Chunks:** *Srećan rođendan!* · *Sve najbolje!* · *Šta da joj kupim?* ·
  *Kad ti je rođendan?* · *Rođendan mi je petog jula.* · *Reci mi.* · *Javi mi se.*
- **Core words:** rođendan, poklon, torta, žurka, čestitati, dati, pokloniti, poslati,
  pomoći, reći, pokazati, januar … decembar, prvi, drugi, treći, datum

### A2-05 *Sa kim?* Instrumental, free time

- **Situation:** Marko asks what you do in your free time and invites you to play
  football.
- **You'll be able to:** talk about hobbies and sports, say who you do things with and
  how you travel.
- **Grammar:** the instrumental singular (*sa prijateljem, sa sestrom, autobusom*);
  pronouns (*sa mnom, sa tobom, sa njim, sa njom*); *baviti se* + instrumental;
  *između, ispred, iza, pod, nad*.
- **Chunks:** *Sa kim ideš?* · *Čime se baviš?* (your job or your hobby) ·
  *Bavim se sportom.* · *Hoćeš sa nama?* · *Idem kolima.*
- **Core words:** sa, između, pod, nad, baviti se, trenirati, trčanje, plivanje,
  planinarenje, utakmica, tim, navijati, pobediti, izgubiti, slobodno vreme
- **Culture:** football: Crvena zvezda or Partizan? Find out before you say anything.

### A2-06 *Moram da idem* Modal verbs

- **Situation:** Leaving a gathering early, asking permission, talking about obligations
  at work.
- **You'll be able to:** say what you must, can, may and should do, and refuse politely.
- **Grammar:** *morati, moći, trebati* (*treba da* + present), *smeti*, *znati* vs
  *umeti* (can = know how); *da* + present after all of them; negatives.
- **Chunks:** *Moram da idem.* · *Ne mogu, izvini.* · *Mogu li da…?* ·
  *Treba da radim.* · *Ne smeš to da radiš.* · *Znaš li da voziš?* · *Ne moraš.*
- **Core words:** morati, moći, trebati, smeti, znati, umeti, pokušati, uspeti,
  obaveza, sastanak, termin, zabranjeno, slobodno
- **Mission:** leave somewhere with *Moram da idem, vidimo se!*

### A2-07 *Boli me glava* Health and the body

- **Situation:** Feeling ill: telling Milica, buying medicine, seeing a doctor.
- **You'll be able to:** say what hurts and how you feel, get help at the pharmacy.
- **Grammar:** accusative pronouns, short and long (*me, te, ga, je, nas, vas, ih*;
  *mene, tebe…*); *boli me* + body part; *osećam se*.
- **Chunks:** *Boli me glava.* · *Nije mi dobro.* · *Loše se osećam.* ·
  *Imam temperaturu.* · *Prehlađen / Prehlađena sam.* · *Treba mi nešto za grlo.* ·
  *Brzo ozdravi!*
- **Core words:** telo, glava, grlo, stomak, zub, leđa, ruka, noga, oko, uvo, nos,
  srce, lekar, doktor, lek, tableta, recept, bolestan, zdrav, prehlada, grip, kašalj,
  boleti, osećati se

### A2-08 *Skreni levo* Imperative

- **Situation:** Giving and following directions; Gordana teaches you a family recipe.
- **You'll be able to:** give and understand instructions, directions and warnings.
- **Grammar:** the imperative for *ti, mi, vi* (*radi, radimo, radite; dođi, idi, uzmi,
  daj, reci*); negative with *nemoj* (*Nemoj da brineš!*); *hajde / ajde*.
- **Chunks:** *Izvinite, kako da stignem do…?* · *Idite pravo, pa skrenite levo.* ·
  *Čekaj!* · *Daj mi to.* · *Nemoj da brineš.* · *Ajde!* · *Polako!* ·
  *Sačekaj malo.*
- **Core words:** skrenuti, nastaviti, preći, proći, raskrsnica, semafor, ugao, most,
  napred, nazad, iseći, dodati, mešati, so, biber, ulje

### A2-09 *Kako se osećaš?* Feelings and relationships

- **Situation:** Talking with Milica after a hard day; telling her you missed her.
- **You'll be able to:** talk about feelings, apologise, comfort, say you miss someone.
- **Grammar:** reflexive verbs in depth: reflexive (*oblačiti se*), reciprocal (*voleti
  se, svađati se, videti se*), and verbs that always take *se* (*bojati se, nadati se,
  sećati se, smejati se*); feelings with the dative (*žao mi je, dosadno mi je*).
- **Chunks:** *Žao mi je.* · *Bojim se da…* · *Nadam se.* · *Sećaš li se…?* ·
  *Ljut / Ljuta sam.* · *Nervira me.* · *Nedostaješ mi.* · *Volim te.*
- **Core words:** srećan, tužan, ljut, nervozan, zabrinut, zaljubljen, ljubomoran,
  bojati se, nadati se, sećati se, smejati se, plakati, svađati se, ljubav, osećaj,
  žao, nedostajati
- **Mission:** *Nedostaješ mi.* You know when.

### A2-10 *Halo?* Phone calls, messages, vocative

- **Situation:** Calling Gordana, leaving a voice message, texting friends.
- **You'll be able to:** make and take calls, handle bad lines, and address people
  correctly.
- **Grammar:** the vocative (*Ana!, Marko!, mama!, gospodine!, gospođo!, sine!,
  brate!*); phone phrases; pronoun review.
- **Chunks:** *Halo?* · *Izvinite, pogrešan broj.* · *Čuješ li me?* ·
  *Ne čujem te dobro.* · *Zvaću te kasnije.* · *Pošalji mi poruku.* ·
  *Javi se kad stigneš.* · *Prazna mi je baterija.*
- **Core words:** telefon, mobilni, poruka, poziv, broj, zvati, pozvati, javiti se,
  čuti, glasovna poruka, baterija, punjač
- **Check:** is *brate!* fine to teach as friendly male-to-male address?

### A2-11 *Moje društvo* Plurals

- **Situation:** Talking about your group of friends and colleagues; planning a party
  for several people.
- **You'll be able to:** talk about groups of people and things.
- **Grammar:** plural of nouns in the nominative, accusative and genitive; other plural
  cases for recognition (*sa prijateljima*); irregular plurals (*ljudi, deca, braća*);
  adjectives in the plural; numbers with plurals (2–4 vs 5+) reviewed.
- **Chunks:** *Imam puno prijatelja.* · *Ovo su moje kolege.* ·
  *Koliko ljudi dolazi?* · *Svi su došli.* · *Moje društvo…*
- **Core words:** ljudi, deca, braća, kolega, komšija, svi, sve, svako, niko, mnogi,
  par, grupa, društvo

### A2-12 *Bolje je…* Comparing

- **Situation:** Choosing between two flats; comparing life in Italy and Serbia.
- **You'll be able to:** compare and choose, say what is best.
- **Grammar:** comparatives (*-iji, -ji, -ši*; irregular *bolji, gori, veći, manji*);
  superlatives with *naj-*; *nego* and *od* + genitive; adverbs *bolje, gore, više,
  manje*.
- **Chunks:** *Bolje je…* · *Ovaj je bolji od onog.* · *Najbolje je da…* ·
  *Što pre, to bolje.* · *Svejedno je.*
- **Core words:** bolji, gori, veći, manji, stariji, mlađi, jeftiniji, skuplji, lakši,
  teži, brži, sporiji, najbolji, nego, isti, drugačiji, sličan, razlika

### A2-13 *Na putu* Travel (A2 review)

- **Situation:** A weekend trip to Novi Sad: bus station, booking a room, a problem in
  the room.
- **You'll be able to:** buy tickets, book and check in, solve a simple problem
  politely.
- **Grammar:** all cases in the singular with adjectives; past and future in context;
  *Da li biste mogli…?* as a chunk (the conditional comes in B1).
- **Chunks:** *Jednu kartu za Novi Sad, molim.* · *U koliko sati polazi autobus?* ·
  *Sa kog perona?* · *Imate li slobodnu sobu?* · *Za dve osobe, dve noći.* ·
  *Da li je doručak uključen?* · *Klima ne radi.* · *Da li biste mogli da…?*
- **Core words:** povratna karta, autobuska stanica, železnička stanica, peron,
  polazak, dolazak, sedište, prtljag, kofer, pasoš, lična karta, rezervacija, smeštaj,
  ključ, recepcija, uključen, klima

---

## 7. Level B1: independent conversation

By the end of B1 you can tell stories, give opinions, describe anything you can't name,
handle work, money and problems, and join family traditions. About 1,630 words in total.
From B1 on, units are described by theme; detailed word lists are drafted unit by unit
during content production.

| Unit | Theme and situation | Grammar | Key chunks |
| --- | --- | --- | --- |
| B1-01 *Kad sam bio mali* | Childhood memories with Milica's parents | Verbal aspect in depth: pairs (*pisati / napisati, kupovati / kupiti, dolaziti / doći*), aspect in past, present, future and imperative. Compared with Italian imperfetto / passato prossimo. | *Kad sam bio mali…* · *Svako leto smo išli…* · *Jednom sam…* |
| B1-02 *Selimo se* | Moving flat, running errands | Prefixed verbs of motion: *doći, otići, ući, izaći, prići, proći, preći, stići*; *doneti, odneti*; *dovesti, odvesti* | *Uđi!* · *Izađi na sledećoj stanici.* · *Doneću ti.* |
| B1-03 *Kad bih mogao…* | Daydreaming about life in Belgrade; polite requests | Conditional (*bih, bi, bismo, biste*); polite requests; wishes; *kad bih* + hypotheses; *da bi* (in order to) | *Voleo bih da…* · *Da li biste mogli…?* · *Kad bih imao vremena…* |
| B1-04 *Ona stvar koja…* | Describing what you can't name (the key fluency skill) | Relative clauses: *koji* in all cases, *što, gde, kad, čiji* | *Kako se zove ona stvar koja…?* · *Čovek koji…* · *To je ono što…* |
| B1-05 *Kaže da…* | Passing on messages and news | *da*-clauses, reported speech, indirect questions (*Pitao je da li…*, *Ne znam gde je*) | *Rekla je da će doći.* · *Ne znam da li…* · *Kaže da…* |
| B1-06 *Svi padeži* | City services: bank, courier, office | Full plural declensions; all cases with adjectives reviewed | *Gde treba da predam papire?* · *Treba mi potvrda.* |
| B1-07 *Dao sam mu ga* | Lending, borrowing, doing favours | Clitic order: *li*, auxiliary, dative, accusative, *se*, *je* | *Dao sam mu ga.* · *Da li si mi ga poslao?* · *Sviđa mi se to.* |
| B1-08 *Mislim da…* | Talking about films, food, city life | Giving and asking opinions, agreeing, disagreeing, hedging | *Po meni…* · *Slažem se.* · *Nisam baš siguran.* · *Zavisi.* |
| B1-09 *Desilo se nešto* | Telling what happened (funny or bad) | Narrative: aspect in stories, *kad, dok, čim, pre nego što, posle toga*; first contact with the aorist in speech (*Ode!*) | *Zamisli…* · *I onda odjednom…* · *Na kraju…* |
| B1-10 *Posao i novac* | Work, colleagues, salary, renting, bills | Work and money vocabulary; formal *Vi* at work | *Kolika je kirija?* · *Radim od kuće.* · *Imam sastanak.* |
| B1-11 *Slava i praznici* | A *slava* at Milica's family; Christmas on 7 January, Easter, weddings | Diminutives (*kafica, pivce, sokić*); terms of endearment (*dušo, ljubavi*); toasts and wishes | *Srećna slava!* · *Hristos se rodi! / Vaistinu se rodi!* · *Hoćemo na kaficu?* |
| B1-12 *Imam problem* | Complaints: something broken, returning an item, the landlord | Polite firmness; review of B1 | *Izvinite, ali…* · *To nije u redu.* · *Šta možemo da uradimo?* |

---

## 8. Level B2: fluent everyday Serbian

By the end of B2 you can follow fast natural speech, argue a point politely, use and
understand colloquial Serbian and idioms, and switch register. About 2,530 words in total.

| Unit | Theme and situation | Grammar | Key chunks |
| --- | --- | --- | --- |
| B2-01 *Iako…, zato što…* | Explaining decisions | Complex sentences: cause (*jer, zato što, pošto*), concession (*iako, mada, ipak*), purpose (*da bi*), condition (*ako, ukoliko*), time (*čim, dok, sve dok ne*), result (*tako da*) | *Iako je kasno…* · *Tako da…* |
| B2-02 *Da sam znao…* | Regrets and "what if" | Past conditional: *da* + past + conditional (*Da sam znao, došao bih*); *trebalo je da* (should have) | *Trebalo je da ti kažem.* · *Da sam znao…* |
| B2-03 *Kako se to kaže?* | Signs, rules, how things are done | Passive and impersonal: *se*-passive (*Ovde se ne puši*), passive participles (*zatvoreno, rođen*), *ne spava mi se / jede mi se nešto slatko* | *Ne spava mi se.* · *Kako se to radi?* |
| B2-04 *Ne slažem se* | Arguing politely, negotiating, making up | Softening, conceding, persuading | *Razumem, ali…* · *Hajde da se dogovorimo.* · *Izvini, nisam tako mislio.* |
| B2-05 *Ajde, bre!* | Real colloquial speech | Particles (*bre, ma, baš, kao, e, ajde*); fillers (*znači, ono, bukvalno*); common slang (*lik, kul, smor, žurka*); fast-speech forms (*jel', 'ajde*); texting style | *Ma daj!* · *Ajde, bre!* · *Bukvalno…* |
| B2-06 *Pala mi je sekira* | Idioms in everyday talk | 30–40 high-frequency idioms and sayings | *Nema veze.* · *Ide mi na živce.* · *Mrzi me.* · *Nije mi do toga.* |
| B2-07 *Bio jednom…* | Stories, songs, older relatives' speech | Recognising the aorist (*reče, ode, dođe*; *Rekoh ti!*), the imperfect and verbal adverbs (*gledajući, videvši*) | *Rekoh ti!* · *Ode voz!* |
| B2-08 *Poštovani,* | Formal emails, offices, documents | Register shifts: formal formulas vs casual; *ti / Vi* switching | *Poštovani,* · *Srdačan pozdrav* · *Da li možemo da pređemo na ti?* |
| B2-09 *Vesti* | News, sport, current events (listening) | Large numbers, percentages, dates; longer listening tasks | *Prema rečima…* · *Kako je saopšteno…* |
| B2-10 *Život u Srbiji* | Hosting dinner, talking about the future, Italy vs Serbia | Long conversations and branching roleplays that bring everything together | (free conversation) |

---

## 9. Changes to the suggested order

CLAUDE.md asks to confirm any change to the curriculum order. Changes made in this draft
and why:

1. **Survival chunks in the first two units** (*Ne razumem, Polako, Kako se kaže…*):
   they keep real conversations alive from week one.
2. **High-value dative and conditional chunks in A1** (*sviđa mi se, treba mi,
   svejedno mi je, hladno mi je, Hteo bih*), with the grammar explained in A2/B1. In the
   suggested order the dative and conditional arrive later, but these phrases are needed
   much earlier.
3. **Past tense as the very first A2 unit**, with chunks already in A1-12. "What did you
   do?" is one of the most common questions in any conversation. (The course book puts
   the past tense after all the cases; this plan puts it before most of them.)
4. **Locative before the full case system** (A1-07), together with direction vs location
   (A1-09): needed for meeting up and getting around.
5. **Vocative paired with phone calls** (A2-10) instead of being taught on its own.
6. **Reflexive verbs split in two**: the routine verbs in A1-10, the full picture in
   A2-09 (feelings and relationships).

---

## 10. Open questions for your review

1. **Your forms.** Serbian marks the speaker's gender (*bio / bila sam, umoran /
   umorna*). Which forms should your own lines use? The app will teach both either way.
2. **Partner's name.** Keep "Milica" in the dialogues, or use your partner's real name?
3. **Swear words.** Serbian speech is full of them. Include a short recognition-only
   section in B2-05 (understand, not use), or leave them out?
4. **Cyrillic.** CLAUDE.md says never to show Cyrillic, and that stays. But signs,
   menus and documents in Serbia are often in Cyrillic: would you like an optional
   reading module later, outside the main path?
5. **The order changes** in section 9: OK as proposed?

## 11. Content schema additions (need your approval)

To make the real content work like the design preview, the content schema needs two
additions (CLAUDE.md asks for approval before schema changes):

1. **A glossary per unit**: a hint for every Serbian word and chunk that appears in the
   unit, linked to the vocabulary list where possible. This drives tap-for-meaning and
   the new-word highlight:
   ```json
   "glossary": {
     "kako se zoveš": { "en": "what's your name? (informal)", "vocab": "zvati-se" },
     "drago mi je": { "en": "nice to meet you" }
   },
   "glossaryEn": { "good night": "laku noć" }
   ```
   A word counts as new until you have met it in a lesson; after that it is in review.
2. **Answers that depend on your gender**: exercises where your line changes form get
   both versions, and the app uses the one matching your setting:
   ```json
   "accepted": { "m": ["Umoran sam."], "f": ["Umorna sam."] }
   ```

The exercise payloads themselves (dialogue reply, tiles, matching, fill the ending,
aspect choice, branching roleplay) are specified in phase 3 together with the engine.
