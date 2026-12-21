import { useState } from 'react';
import { Icon } from '../ui/Icon.tsx';
import { speak } from '../audio/voices.ts';
import { toast } from '../ui/toast.tsx';

const TOPICS = [
  { id: 'biti', title: 'Biti: to be', sub: 'ja sam, ti si, on je…', open: true },
  { id: 'gender', title: 'Noun gender', sub: 'grad, kuća, selo', open: false },
  { id: 'present', title: 'Present tense', sub: 'The -am, -im, -em verbs', open: false },
  { id: 'questions', title: 'Questions and “ne”', sub: 'Da li…? Ne znam.', open: false },
  { id: 'accusative', title: 'Accusative case', sub: 'Vidim kuću', open: false },
];

const BITI: [string, string, string][] = [
  ['ja', 'sam', 'nisam'],
  ['ti', 'si', 'nisi'],
  ['on / ona / ono', 'je', 'nije'],
  ['mi', 'smo', 'nismo'],
  ['vi', 'ste', 'niste'],
  ['oni / one / ona', 'su', 'nisu'],
];

async function say(text: string) {
  if (!(await speak(text))) toast('No Serbian voice on this device. See Me → Device check.');
}

export function GrammarScreen() {
  const [topic, setTopic] = useState<string | null>(null);

  if (topic === 'biti') {
    return (
      <div className="screen">
        <button className="back-link" onClick={() => setTopic(null)}>
          ‹ Grammar
        </button>
        <h1 className="screen-title">Biti: to be</h1>
        <p className="muted">
          The most used verb in Serbian. The short forms below are what you hear in everyday talk.
        </p>

        <div className="table-card">
          <table className="conj">
            <thead>
              <tr>
                <th></th>
                <th>is / am / are</th>
                <th>is not</th>
              </tr>
            </thead>
            <tbody>
              {BITI.map(([who, yes, no]) => (
                <tr key={who}>
                  <td className="faint">{who}</td>
                  <td>
                    <button className="say" onClick={() => say(`${who.split(' ')[0]} ${yes}`)}>
                      {yes}
                    </button>
                  </td>
                  <td>
                    <button className="say neg" onClick={() => say(`${who.split(' ')[0]} ${no}`)}>
                      {no}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="tip">
          <strong>Tip</strong>
          <p>
            Pronouns are usually dropped: <em>Dobro sam</em> (I’m fine), <em>Umorna si?</em> (Are you
            tired?). The ending of <em>biti</em> already tells you who.
          </p>
        </div>
        <div className="tip">
          <strong>Word order</strong>
          <p>
            The short forms never start a sentence: <em>Ja sam Ana</em> or <em>Dobro sam</em>, but
            never “Sam dobro”.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <h1 className="screen-title">Grammar</h1>
      <p className="muted">Short, clear notes. Open them any time.</p>
      <h3 className="section-label">A1 · Beginner</h3>
      {TOPICS.map((t, i) => (
        <button
          key={t.id}
          className={`card row-card${t.open ? ' card-pressable' : ' locked'}`}
          onClick={() => (t.open ? setTopic(t.id) : toast('Unlocks as you progress.'))}
        >
          <span className={`row-icon ${t.open ? 'c-purple' : 'c-gray'}`}>
            {t.open ? <span className="row-num">{i + 1}</span> : <Icon name="lock" size={22} />}
          </span>
          <span className="row-text">
            <h3>{t.title}</h3>
            <span className="muted">{t.sub}</span>
          </span>
          {t.open && <Icon name="chevron" size={20} className="faint" />}
        </button>
      ))}
    </div>
  );
}
