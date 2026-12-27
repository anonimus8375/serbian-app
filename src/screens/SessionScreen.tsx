import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { prefetchClips } from '../audio/clips.ts';
import { sfx } from '../audio/sfx.ts';
import { usesRecordings } from '../audio/voices.ts';
import { written } from '../content/names.ts';
import { glossaryUpTo, taughtUpTo } from '../content/course.ts';
import type { Exercise, GrammarCard } from '../content/schema.ts';
import { spokenLines } from '../content/texts.ts';
import { explain, type Explanation } from '../engine/explain.ts';
import { evaluate, hasSingleAnswer, type Feedback } from '../engine/evaluate.ts';
import { combine, evidence, type Outcome } from '../engine/evidence.ts';
import { firstSightings } from '../engine/firstseen.ts';
import { glossKey, keysIn } from '../engine/gloss.ts';
import { isOpen, judge } from '../engine/practice.ts';
import { ACED, goldRounds, quickRound, requiredRounds } from '../engine/rounds.ts';
import { itemsIn, markOfStep, PASS_ACCURACY, reviewable, sessionXp, unitsToSkip, type Session, type SessionStep } from '../engine/session.ts';
import { AspectEx } from '../exercises/AspectEx.tsx';
import { ChoiceEx } from '../exercises/ChoiceEx.tsx';
import { ConversationEx } from '../exercises/ConversationEx.tsx';
import { DialogueEx } from '../exercises/DialogueEx.tsx';
import { ChatLine } from '../exercises/ChatLine.tsx';
import { FillEx } from '../exercises/FillEx.tsx';
import { ListenEx } from '../exercises/ListenEx.tsx';
import { MatchEx } from '../exercises/MatchEx.tsx';
import { PassageHelp, PassageIntro, PassageProof, PassageText } from '../exercises/PassageEx.tsx';
import { MeetEx } from '../exercises/MeetEx.tsx';
import { RoleplayEx } from '../exercises/RoleplayEx.tsx';
import { SpeakButton } from '../exercises/SpeakButton.tsx';
import { TilesEx } from '../exercises/TilesEx.tsx';
import { TypeEx } from '../exercises/TypeEx.tsx';
import {
  addReport,
  answerReview,
  completeUnit,
  dueItems,
  finishLesson,
  finishReview,
  markGrammarSeen,
  markSeen,
  passCheckpoint,
  recordItems,
  wordItem,
  type ItemResult,
  reviewsLeft,
} from '../progress/progress.ts';
import { dayKey } from '../progress/dates.ts';
import type { Recall } from '../progress/srs.ts';
import { getProgress, updateProgress } from '../progress/store.ts';
import { Button } from '../ui/Button.tsx';
import { useCourse } from '../ui/CourseContext.tsx';
import { GlossProvider } from '../ui/GlossText.tsx';
import { GrammarCardView, RichText } from '../ui/GrammarCardView.tsx';
import { Mistakes } from '../ui/Mistakes.tsx';
import { Icon } from '../ui/Icon.tsx';
import { Sheet } from '../ui/Sheet.tsx';
import { ProgressBar } from '../ui/ProgressBar.tsx';
import { toast } from '../ui/toast.tsx';
import { LessonComplete } from './LessonComplete.tsx';

// Serbian praise, so even the feedback teaches a word or two.
const PRAISE = ['Odlično!', 'Bravo!', 'Super!', 'Tačno!', 'Svaka čast!'];

interface Props {
  session: Session;
  onClose: () => void;
  /** Starts a review of the words due today. */
  onReview: () => void;
}

/** Enough due words to suggest a review at the end of a lesson. */
const REVIEW_NUDGE = 12;
/** Two taps closer than this (ms) are one double tap. */
const DOUBLE_TAP = 300;

/** Has one of the little words that go second. */
const LITTLE = /(^|\s)(sam|si|je|smo|ste|su|se|bih|bi|bismo|biste|[ćc]u|[ćc]e[šs]?|[ćc]emo|[ćc]ete|me|te|ga|mu|joj|ih|im|mi|ti|nam|vam|nas|vas|li)(?=[\s.,!?]|$)/i;

export function SessionScreen({ session, onClose, onReview }: Props) {
  const course = useCourse();
  const [queue, setQueue] = useState(session.steps);
  const [pos, setPos] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [why, setWhy] = useState<Explanation | null>(null);
  const [first, setFirst] = useState<Map<string, boolean | null>>(new Map());
  const [combo, setCombo] = useState(0);
  const [solved, setSolved] = useState(0);
  // A longer text shown although it was not heard: no way to listen now.
  const [readable, setReadable] = useState(false);
  const [quitAsk, setQuitAsk] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [card, setCard] = useState<GrammarCard | null>(session.intro ?? null);
  const [finished, setFinished] = useState<null | { xp: number; accuracy: number; passed: boolean }>(null);
  const started = useRef(Date.now());
  // The button under the finger turns from Check into Continue: a double tap must not skip what appears.
  const changedAt = useRef(0);
  const tooSoon = () => performance.now() - changedAt.current < DOUBLE_TAP;
  const step = queue[pos];
  const ex = step?.ex;
  const isLesson = session.kind === 'lesson';
  // Tests ask what is remembered: no hints until the answer is in.
  const isTest = session.kind === 'unit-review' || session.kind === 'checkpoint' || session.kind === 'test-out';
  // What the first attempts showed about each word; and the help taken in this step so far.
  const shown = useRef(new Map<string, Recall>());
  /** The sentence each word was last asked in. */
  const saidIn = useRef(new Map<string, string>());
  const help = useRef({ words: new Set<string>(), hint: false });
  const [looked, setLooked] = useState(false);
  /** Anything looked up before an answer, in the whole session. */
  const aided = useRef(false);

  // Hints: what is taught up to this unit (lessons) or everything reached (reviews).
  const gloss = useMemo(() => {
    const map = session.unit && isLesson ? glossaryUpTo(course, session.unit.id) : course.glossary;
    const hints = Object.fromEntries([...map].map(([k, g]) => [k, g.en]));
    // A form only the new sentences use: the hint says which word it is.
    for (const [form, word] of Object.entries(course.formOf)) if (map.has(word)) hints[form] ??= `${map.get(word)!.en} (from “${written(word)}”)`;
    const text = session.steps.find((s) => s.passage)?.passage!.text;
    return text ? { ...hints, ...text.words } : hints;
  }, [course, session, isLesson]);

  // Words and chunks met for the first time: listed at the end, then in spaced repetition.
  const [newKeys] = useState(() => {
    const { cards } = getProgress();
    return [...new Set(session.steps.flatMap((s) => s.fresh ?? []))].filter((k) => !cards[wordItem(k)]);
  });
  // In yellow the first time ever, then never again: remembered at once, not when the lesson ends.
  const [marker] = useState(() => {
    let found: string[] = [];
    const remember = () => {
      const keys = found;
      found = [];
      updateProgress((p) => markSeen(p, keys));
    };
    // Asked for while drawing: saved right after.
    return firstSightings(course, getProgress(), (k) => found.push(k) === 1 && queueMicrotask(remember), session.steps.find((s) => s.passage)?.passage!.text.words);
  });
  const glossValue = useMemo(
    // Asked for from memory: no tap hints until it is answered.
    () =>
      !feedback && (step?.recall || (isTest && step?.ex.type !== 'conversation'))
        ? { sr: {}, en: {}, isNew: () => false, closed: isTest }
        : {
            onHelp: (serbian?: string) => {
              if (feedback) return;
              if (serbian === undefined) help.current.hint = true;
              else for (const k of [glossKey(serbian), ...keysIn(serbian, (w) => course.glossary.has(w))]) help.current.words.add(k);
            },
            sr: gloss, en: step?.closed && !feedback ? {} : course.glossaryEn, isNew: (k: string, place: string, card?: boolean) => (!!step?.fresh?.includes(k) || (step?.passage ? k in step.passage.text.words : false)) && marker.first(k, `${pos} ${place}`, card) },
    [gloss, course, step, feedback, isTest, marker, pos],
  );

  // Download the session's recorded audio up front: instant playback, offline too.
  useEffect(() => {
    if (!usesRecordings()) return;
    const texts = new Set<string>();
    for (const s of session.steps) {
      const cue = s.practice?.line;
      // The options of a question on a text are not read out.
      for (const text of [...(s.answers ? [s.answers.line] : []), ...(s.passage && s.ex.type === 'choice' ? [] : spokenLines(s.ex).map((l) => l.text)), ...(cue ? [cue] : [])]) {
        texts.add(text);
        keysIn(text, (k) => k in gloss).forEach((k) => texts.add(k));
      }
    }
    prefetchClips([...texts]);
  }, [session, course, gloss]);

  // A grammar card opens the first time its pattern appears in a lesson.
  useEffect(() => {
    if (!isLesson || !ex?.grammar || step?.lookback) return; // a look-back asks first, the card is one tap away
    if (getProgress().grammarSeen.includes(ex.grammar)) return;
    const found = course.grammar.get(ex.grammar);
    if (found) setCard(found.card);
  }, [ex, step, isLesson, course]);

  const closeCard = () => {
    if (card && isLesson) updateProgress((p) => markGrammarSeen(p, card.id));
    setCard(null);
  };

  const praise = useMemo(() => PRAISE[Math.floor(Math.random() * PRAISE.length)], [pos]);
  const scored = (s: SessionStep) => s.ex.type !== 'conversation' && s.ex.type !== 'passage' && !s.meet;

  /** Records the first attempt at a step; reviews grade their items right away. Null: the rules can't tell. */
  const record = (s: SessionStep, outcome: Outcome) => {
    if (first.has(s.key)) return;
    const correct = outcome.feedback.unsure ? null : outcome.feedback.correct;
    setFirst((m) => new Map(m).set(s.key, correct));
    if (scored(s) && (help.current.hint || help.current.words.size)) aided.current = true;
    const { cards } = getProgress();
    const said = markOfStep(s);
    const items = evidence(course, s, outcome, help.current, (id) => cards[id]?.lapses ?? 0).map((i): ItemResult => ({ ...i, said }));
    for (const { id, how } of items) {
      shown.current.set(id, combine(shown.current.get(id), how));
      if (said) saidIn.current.set(id, said);
    }
    const helped = items.some((i) => i.how === 'helped');
    setLooked(helped && !!correct);
    // A lesson is saved when it ends; a jump-ahead test only if it is passed.
    if (correct !== null && !isLesson && session.kind !== 'test-out' && scored(s) && s.targets.length) {
      updateProgress((p, today) => answerReview(p, items, correct && !helped, today));
    }
  };

  /** What the whole session showed about each word. */
  const learned = () => [...shown.current].map(([id, how]): ItemResult => ({ id, how, said: saidIn.current.get(id) }));

  /** What was wrong and why. Links only to grammar already met: this unit in a lesson, all units begun in a review. */
  const explained = (s: SessionStep, given: string, missed?: string[]) => {
    const begun = Object.keys(getProgress().lessons).map((id) => id.slice(0, 5));
    const reached = isLesson && session.unit ? session.unit.id : [s.unitId, ...begun].sort().at(-1)!;
    return explain(course, s.lookback && !s.ex.grammar ? { ...s.ex, grammar: s.lookback } : s.ex, given, reached, missed, s.practice?.kind === 'change' ? s.practice.sr : undefined);
  };

  const check = () => {
    if (!step || answer === null || feedback) return;
    const result = step.practice ? judge(course, step.practice, answer) : evaluate(step.ex, answer, course);
    changedAt.current = performance.now();
    setFeedback(result);
    // The questions on a text say themselves where the answer stands.
    setWhy(result.correct || result.unsure || result.order || (step.passage && step.ex.type === 'choice') || session.kind === 'sounds' ? null : explained(step, answer));
    record(step, { feedback: result, answer });
    if (result.unsure) {
      // Neither right nor wrong: it counts for nothing, and the lesson goes on.
      setSolved((n) => n + 1);
    } else if (result.correct) {
      sfx.correct();
      setSolved((n) => n + 1);
      setCombo((c) => c + 1);
    } else {
      sfx.wrong();
      setCombo(0);
      setQueue((q) => [...q, step]); // comes back at the end
    }
  };

  const complete = useCallback(
    (correct: boolean, missed?: string[]) => {
      if (!step) return;
      record(step, { feedback: { correct }, missed });
      setFeedback({ correct, accentsOff: false, expected: '' });
      setWhy(correct ? null : explained(step, '', missed));
      setSolved((n) => n + 1);
      if (scored(step)) {
        if (correct) {
          sfx.correct();
          setCombo((c) => c + 1);
        } else setCombo(0);
      }
    },
    [step], // record() only reads state that changes with the step
  );

  // A text can be played, and so heard to the end, more than once.
  const readAt = useRef('');
  const read = useCallback(() => {
    if (!step || readAt.current === step.key) return;
    readAt.current = step.key;
    complete(true);
  }, [complete, step]);

  const finish = () => {
    const scoredSteps = session.steps.filter((s) => scored(s) && first.get(s.key) !== null);
    const right = scoredSteps.filter((s) => first.get(s.key)).length;
    const accuracy = scoredSteps.length ? Math.round((right / scoredSteps.length) * 100) : 100;
    const perfect = right === scoredSteps.length;
    const progress = getProgress();
    let passed = true;
    let xp: number;

    if (isLesson && session.lesson) {
      const lessonId = session.lesson.id;
      xp = sessionXp('lesson', { perfect, repeat: (progress.lessons[lessonId]?.times ?? 0) >= goldRounds(session.lesson) });
      const results = learned();
      const aced = session.round === 1 && accuracy >= ACED && !aided.current;
      updateProgress((p, today) => finishLesson(p, { lessonId, xp, accuracy, items: results, aced }, today));
    } else if (session.cyrillicId) {
      const lessonId = session.cyrillicId;
      xp = sessionXp('cyrillic', { perfect, repeat: !!progress.lessons[lessonId] });
      updateProgress((p, today) => finishLesson(p, { lessonId, xp, accuracy, items: [] }, today));
    } else if (session.textId) {
      const lessonId = session.textId;
      xp = sessionXp('text', { perfect, repeat: !!progress.lessons[lessonId] });
      updateProgress((p, today) => finishLesson(p, { lessonId, xp, accuracy, items: [] }, today));
    } else {
      passed = accuracy >= PASS_ACCURACY;
      xp = sessionXp(session.kind, { perfect, passed });
      if ((session.kind === 'unit-review' || session.kind === 'test-out') && passed && session.unit) {
        // Testing out passes every unit it skips; a unit review only its own.
        const units = session.kind === 'test-out' ? unitsToSkip(course, session.unit, progress) : [session.unit];
        updateProgress((p, today) =>
          units.reduce((acc, u) => {
            const glossary = taughtUpTo(course, u.id);
            return completeUnit(
              acc,
              {
                unitId: u.id,
                lessonIds: u.lessons.map((l) => l.id),
                itemIds: [
                  ...new Set([
                    ...u.lessons.flatMap((l) => l.exercises.flatMap((e: Exercise) => itemsIn(e, glossary))),
                    ...Object.keys(u.glossary).map((k) => wordItem(glossKey(k))),
                  ]),
                ],
                testedOut: session.kind === 'test-out',
              },
              today,
            );
          }, p),
        );
        if (session.kind === 'test-out') {
          const results = learned();
          updateProgress((p, today) => recordItems(p, results, today));
        }
      }
      if (session.kind === 'checkpoint' && passed && session.unit) {
        const unitId = session.unit.id;
        updateProgress((p, today) => passCheckpoint(p, unitId, today));
      }
      updateProgress((p, today) => finishReview(p, xp, today));
    }
    sfx.complete();
    changedAt.current = performance.now();
    setFinished({ xp, accuracy, passed });
  };

  const next = () => {
    if (tooSoon()) return;
    changedAt.current = performance.now();
    if (pos + 1 >= queue.length) return finish();
    setPos(pos + 1);
    setAnswer(null);
    setFeedback(null);
    help.current = { words: new Set(), hint: false };
    setLooked(false);
  };

  // With a real keyboard, Enter goes on once the answer is checked.
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  });
  const waiting = feedback !== null && !finished && !quitAsk && !reporting && !card;
  useEffect(() => {
    if (!waiting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || (e.target as Element).closest('button, [role=button]')) return;
      e.preventDefault();
      nextRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [waiting]);

  if (finished) {
    const { xp, accuracy, passed } = finished;
    const perfect = accuracy === 100;
    const kind = session.kind;
    const heading =
      kind === 'text'
        ? 'Story finished!'
        : kind === 'sounds'
        ? accuracy >= PASS_ACCURACY
          ? 'Good ears!'
          : 'Round done!'
        : kind === 'lesson' || kind === 'cyrillic'
        ? session.round && session.lesson && session.round > 1 && session.round === goldRounds(session.lesson)
          ? 'Gold lesson!'
          : perfect
          ? 'Perfect lesson!'
          : 'Lesson complete!'
        : kind === 'unit-review' || kind === 'test-out' || kind === 'checkpoint'
          ? passed
            ? kind === 'test-out'
              ? 'You jumped ahead!'
              : kind === 'checkpoint'
                ? 'Section complete!'
                : 'Unit complete!'
            : 'Almost there'
          : 'Review done!';
    const due = dueItems(getProgress(), dayKey(), reviewable(course, getProgress())).length;
    const required = session.lesson ? requiredRounds(session.lesson) : 1;
    const moreRounds = kind === 'lesson' && !!session.round && session.round < required;
    const message =
      (kind === 'unit-review' || kind === 'test-out' || kind === 'checkpoint') && !passed
        ? `You need ${PASS_ACCURACY}% right at the first try. Practise a little and try again.`
        : moreRounds
          ? session.lesson && quickRound(getProgress(), session.lesson)
            ? 'Right without help! Round two is a short one, all from memory.'
            : `Round ${session.round} of ${required}. Next: the same words, from memory.`
          : perfect
          ? 'No mistakes. Bravo!'
          : kind === 'text'
            ? 'Listen to it again in a few days: you will catch more.'
            : kind === 'sounds'
            ? 'Take it again now and then: the ear learns by repeating.'
            : kind === 'cyrillic'
            ? 'Take it again whenever you like: reading comes with practice.'
            : 'Mistakes will come back in your reviews.';
    return (
      <LessonComplete
        xp={xp}
        accuracy={accuracy}
        seconds={Math.round((Date.now() - started.current) / 1000)}
        perfect={perfect}
        heading={heading}
        message={message}
        celebrate={passed}
        newWords={newKeys.map((k) => ({ word: written(k), meaning: gloss[k] ?? '' }))}
        due={due >= REVIEW_NUDGE && reviewsLeft(getProgress(), dayKey(), due) > 0 ? due : 0}
        onReview={() => !tooSoon() && onReview()}
        onContinue={() => !tooSoon() && onClose()}
      />
    );
  }

  if (!step || !ex) {
    return (
      <div className="lesson">
        <div className="complete-body">
          <h1>Nothing to practise yet</h1>
          <p className="muted">Finish a lesson first: its words then come back here.</p>
        </div>
        <footer className="lesson-footer">
          <Button block onClick={onClose}>
            Back
          </Button>
        </footer>
      </div>
    );
  }

  const tone = feedback && scored(step) ? (feedback.unsure ? 'is-unsure' : feedback.correct ? 'is-correct' : 'is-wrong') : '';
  // The unit, not the card: a title such as “sunčano je” would give the answer away.
  const lookbackUnit = step.lookback ? course.grammar.get(step.lookback)?.unit : undefined;
  const fresh = step.meet ? 0 : (step.fresh?.length ?? 0);
  const props = {
    checked: feedback !== null,
    onAnswer: setAnswer,
    onSubmit: check,
    onComplete: complete,
    compare: session.kind === 'sounds',
    quiet: !!step.passage,
    onHint: () => {
      if (!feedback) help.current.hint = true;
    },
  };
  const extra = step.practice && step.practice.kind !== 'reuse' ? `“${step.practice.en}”` : feedbackNote(ex);

  return (
    <GlossProvider value={glossValue}>
      <div className="lesson">
        <header className="lesson-top">
          <button className="icon-btn" aria-label="Quit" onClick={() => (first.size > 0 ? setQuitAsk(true) : onClose())}>
            <Icon name="close" size={26} />
          </button>
          <ProgressBar value={solved / session.steps.length} />
          <button className="icon-btn report-btn" aria-label="Report a problem" onClick={() => setReporting(true)}>
            <Icon name="flag" size={26} />
          </button>
          {combo >= 2 && (
            <span key={combo} className="combo">
              {combo} in a row!
            </span>
          )}
        </header>

        <main key={step.key + pos} className={`lesson-body${step.cyrillic?.handwritten ? ' handwritten' : ''}`} data-step={step.key}>
          <h2 className="instruction">{ex.instruction ?? (ex.type === 'passage' ? (step.passage?.show === 'text' ? 'Now read it' : readable ? 'Read it' : 'Listen first') : undefined) ?? (step.practice?.speaker ? `Answer ${course.characters[step.practice.speaker].name}` : step.answers ? `Complete your reply to ${course.characters[step.answers.speaker].name}` : undefined) ?? defaultInstruction(ex, course.characters[speakerOf(ex) ?? '']?.name)}</h2>
          {step.practice && (
            <p className="new-tag recycled-tag">
              <span>↻ Older words</span>
              In a new sentence
            </p>
          )}
          {step.recycled && !step.practice && (
            <p className="new-tag recycled-tag">
              <span>↻ {step.lookback ? 'Grammar you know' : 'Practice'}</span>
              {lookbackUnit ? `From “${lookbackUnit.titleEn}”` : 'From an earlier lesson'}
            </p>
          )}
          {step.recall && !step.recycled && (
            <p className="new-tag recall-tag">
              <span>★ From memory</span>
              Words you have met before
            </p>
          )}
          {fresh > 0 && (
            <p className="new-tag">
              <span>✦ {fresh === 1 ? 'New word' : 'New words'}</span>
              {canTap(ex) && 'Tap a word for its meaning'}
            </p>
          )}
          {step.passage && ex.type === 'choice' && <PassageHelp text={step.passage.text} readable={readable || step.passage.show === 'text' || !!feedback} at={feedback ? undefined : step.passage.at} />}
          {ex.type === 'passage' ? (
            step.passage?.show === 'text' || readable ? (
              <PassageText text={ex} onRead={read} />
            ) : (
              <PassageIntro text={ex} onHeard={read} onSkip={() => setReadable(true)} />
            )
          ) : step.answers && ex.type === 'fill' ? (
            <>
              <ChatLine speaker={step.answers.speaker} text={step.answers.line} translation={step.answers.translation} />
              <FillEx ex={ex} {...props} />
            </>
          ) : step.meet && ex.type === 'match' ? <MeetEx ex={ex} {...props} /> : step.practice && ex.type === 'type' ? <TypeEx ex={ex} {...props} cue={step.practice} /> : renderExercise(ex, props, () => {
            const found = ex.grammar ? course.grammar.get(ex.grammar) : undefined;
            if (found) setCard(found.card);
          })}
        </main>

        <footer className={`lesson-footer ${tone}`}>
          {feedback && scored(step) && (
            <div className="feedback">
              <span className="feedback-badge">
                <Icon name={feedback.unsure ? 'flag' : feedback.correct ? 'check' : 'close'} size={26} />
              </span>
              <div>
                <h2>{feedback.unsure ? 'Maybe right' : feedback.correct ? praise : hasSingleAnswer(ex) ? 'Not quite' : 'Done, with some mistakes'}</h2>
                {feedback.unsure && (
                  <p>
                    {step.practice && isOpen(step.practice)
                      ? 'There are many ways to say this and I can’t judge yours, so it doesn’t count either way.'
                      : 'The words are right, but I can’t vouch for the sentence, so it doesn’t count either way.'}
                  </p>
                )}
                {feedback.order &&
                  (LITTLE.test(answer ?? '') ? (
                    <p>The right words. Little ones like <em lang="sr-Latn">sam, se, je</em> go second in the sentence.</p>
                  ) : (
                    <p>The right words, in the wrong order.</p>
                  ))}
                {!feedback.correct && feedback.expected && feedback.expected !== step.cyrillic?.reading && (
                  <p>
                    {feedback.unsure ? 'A sure way to say it' : 'Correct answer'}:{' '}
                    <strong lang={answersInEnglish(ex) ? 'en' : 'sr-Latn'}>{why?.shown.length ? why.shown.map((p, i) => (p.off ? <mark key={i}>{p.text}</mark> : p.text)) : feedback.expected}</strong>
                  </p>
                )}
                {feedback.another && (
                  <p>
                    Another way: <strong lang={answersInEnglish(ex) ? 'en' : 'sr-Latn'}>{feedback.expected}</strong>
                  </p>
                )}
                {feedback.accentsOff && !feedback.another && (
                  <p>
                    Watch the accents: <strong lang="sr-Latn">{feedback.expected}</strong>
                  </p>
                )}
                {feedback.accentsOff && feedback.another && <p>Watch the accents: č, ć, š, ž, đ.</p>}
                {step.cyrillic?.reading && (
                  <p className="reading">
                    <SpeakButton text={step.cyrillic.reading} small />
                    <strong lang="sr-Latn">{step.cyrillic.reading}</strong>
                  </p>
                )}
                {/* A reason that only quotes the text is the proof itself, below with its sound. */}
                {extra && !(step.passage?.at && /^“[^”]+”$/.test(extra)) && (
                  <p className="feedback-note">
                    <RichText text={extra} />
                  </p>
                )}
                {step.passage?.at && <PassageProof text={step.passage.text} at={step.passage.at} />}
                {why && <Mistakes notes={why.notes} onCard={(id) => setCard(course.grammar.get(id)?.card ?? null)} titleOf={(id) => course.grammar.get(id)?.card.title ?? ''} />}
                {looked && <p className="feedback-note">What you looked up comes back soon.</p>}
                {!feedback.correct && !feedback.unsure && isWritten(ex) && answer && <DisputeButton key={step.key + pos} step={step} answer={answer} />}
              </div>
            </div>
          )}
          {(hasSingleAnswer(ex) || feedback) && (
            <Button
              block
              variant={!feedback || feedback.correct || !scored(step) ? 'success' : feedback.unsure ? 'primary' : 'danger'}
              disabled={!feedback && answer === null}
              onClick={feedback ? next : check}
            >
              {feedback ? 'Continue' : 'Check'}
            </Button>
          )}
        </footer>

        {quitAsk && (
          <Sheet label="Wait, don’t go!" onClose={() => setQuitAsk(false)}>
            <h2>Wait, don’t go!</h2>
            <p className="muted">You’ll lose your progress in this {isLesson || session.cyrillicId ? 'lesson' : session.textId ? 'story' : 'session'}.</p>
            <Button block onClick={() => setQuitAsk(false)}>
              Keep learning
            </Button>
            <Button block variant="ghost" className="danger-text" onClick={onClose}>
              End {isLesson || session.cyrillicId ? 'lesson' : session.textId ? 'story' : 'session'}
            </Button>
          </Sheet>
        )}

        {reporting && <ReportSheet step={step} answer={answer} onClose={() => setReporting(false)} />}

        {card && (
          <Sheet label={card.title} className={`grammar-sheet${step.cyrillic?.handwritten ? ' handwritten' : ''}`} onClose={closeCard}>
            <p className="sheet-kicker">
              <Icon name="book" size={20} /> {session.intro ? 'Ćirilica' : 'Grammar'}
            </p>
            <GrammarCardView card={card} />
            <Button block onClick={closeCard}>
              Got it
            </Button>
          </Sheet>
        )}
      </div>
    </GlossProvider>
  );
}

const reportOn = (step: SessionStep, answer: string | null, note: string) => ({
  at: new Date().toISOString(),
  where: `${step.lessonId ?? step.unitId}/${step.ex.id}`,
  exercise: step.ex,
  answer: answer ?? undefined,
  note,
});

/** Answers the learner writes or builds: there may be more right ones than the course knows. */
const isWritten = (ex: Exercise) => ex.type === 'tiles' || ex.type === 'type' || (ex.type === 'fill' && !ex.options) || (ex.type === 'dialogue' && !!ex.buildWith);
const answersInEnglish = (ex: Exercise) => (ex.type === 'choice' && ex.optionsLang === 'en') || ((ex.type === 'tiles' || ex.type === 'type') && ex.direction === 'to-en');

/** One tap to keep a note of an answer marked wrong. */
function DisputeButton({ step, answer }: { step: SessionStep; answer: string }) {
  const [sent, setSent] = useState(false);
  if (sent) return <p>Noted in Me → Your reports.</p>;
  return (
    <button
      className="link-btn dispute"
      onClick={() => {
        updateProgress((p) => addReport(p, reportOn(step, answer, 'I think my answer is right too.')));
        setSent(true);
      }}
    >
      <Icon name="flag" size={20} /> My answer is right too
    </button>
  );
}

function ReportSheet({ step, answer, onClose }: { step: SessionStep; answer: string | null; onClose: () => void }) {
  const [note, setNote] = useState('');
  const save = () => {
    updateProgress((p) =>
      addReport(p, reportOn(step, answer, note.trim())),
    );
    toast('Saved in Me → Your reports.');
    onClose();
  };
  return (
    <Sheet label="Report a problem" onClose={onClose}>
      <h2>Report a problem</h2>
      <p className="muted">What’s wrong with this exercise? It is saved on this phone.</p>
      <textarea
        className="type-box"
        rows={3}
        value={note}
        placeholder="e.g. “Nobody says this”, or “my answer should be accepted”"
        onChange={(e) => setNote(e.target.value)}
        autoFocus
      />
      <Button block disabled={!note.trim()} onClick={save}>
        Save report
      </Button>
      <Button block variant="ghost" onClick={onClose}>
        Cancel
      </Button>
    </Sheet>
  );
}

/** Does it show Serbian text whose words can be tapped, before answering? */
const canTap = (ex: Exercise) => ['conversation', 'roleplay', 'dialogue', 'aspect', 'fill'].includes(ex.type) || ((ex.type === 'tiles' || ex.type === 'type') && ex.direction === 'to-en');

const speakerOf = (ex: Exercise) => (ex.type === 'dialogue' ? ex.speaker : undefined);

function defaultInstruction(ex: Exercise, speakerName?: string): string {
  switch (ex.type) {
    case 'conversation':
      return 'Listen to the conversation';
    case 'dialogue':
      return speakerName ? `Reply to ${speakerName}` : 'Choose the reply';
    case 'tiles':
      return ex.direction === 'to-sr' ? 'Write this in Serbian' : 'Translate this sentence';
    case 'type':
      return ex.direction === 'to-sr' ? 'Write this in Serbian' : 'Write this in English';
    case 'listen':
      return ex.answer === 'type' ? 'Type what you hear' : 'What do you hear?';
    case 'match':
      return 'Match the pairs';
    case 'fill':
      return 'Fill in the gap';
    case 'aspect':
      return 'Choose the right verb';
    case 'choice':
      return 'Choose the right answer';
    case 'roleplay':
      return 'Your turn: have the conversation';
    case 'passage':
      return 'A longer text';
  }
}

/** Extra explanation under the feedback. */
function feedbackNote(ex: Exercise): string | undefined {
  if (ex.type === 'aspect') return ex.why;
  if (ex.note) return ex.note;
  if (ex.type === 'listen' && ex.translation) return `“${ex.translation}”`;
  return undefined;
}

type RenderProps = {
  checked: boolean;
  onAnswer: (a: string | null) => void;
  onSubmit: () => void;
  onComplete: (correct: boolean, missed?: string[]) => void;
  onHint: () => void;
  /** Similar words: hear both after answering. */
  compare?: boolean;
  /** Options are not read out. */
  quiet?: boolean;
};

function renderExercise(ex: Exercise, p: RenderProps, showGrammar: () => void) {
  switch (ex.type) {
    case 'conversation':
      return <ConversationEx ex={ex} {...p} />;
    case 'dialogue':
      return <DialogueEx ex={ex} {...p} />;
    case 'tiles':
      return <TilesEx ex={ex} {...p} />;
    case 'type':
      return <TypeEx ex={ex} {...p} />;
    case 'listen':
      return <ListenEx ex={ex} {...p} />;
    case 'match':
      return <MatchEx ex={ex} {...p} />;
    case 'fill':
      return <FillEx ex={ex} {...p} onShowGrammar={ex.grammar ? showGrammar : undefined} />;
    case 'aspect':
      return <AspectEx ex={ex} {...p} />;
    case 'choice':
      return <ChoiceEx ex={ex} {...p} />;
    case 'roleplay':
      return <RoleplayEx ex={ex} {...p} />;
    case 'passage':
      return null; // shown by the session, which knows how far the text may be seen
  }
}
