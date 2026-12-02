// The Changelog: the big changes to the library, newest first, each in its own pixel window.
import Panel from '../components/Panel'
import { changeDate, CHANGES } from '../lib/changelog'

const TONES = ['pink', 'mint', 'lilac', 'yellow', 'sky'] as const

export default function Changelog() {
  return (
    <>
      <section className="hero" aria-labelledby="changelog-title">
        <h1 id="changelog-title">Changelog</h1>
        <p className="hero-sub">What’s new in the library, newest first.</p>
      </section>
      <ol className="changelog">
        {CHANGES.map((change, i) => (
          <li key={`${change.date}-${change.title}`}>
            <Panel title={`update_${change.date}.log`} tone={TONES[i % TONES.length]}>
              <p className="change-date">{changeDate(change.date)}</p>
              <h2 className="panel-heading">{change.title}</h2>
              <p>{change.body}</p>
            </Panel>
          </li>
        ))}
      </ol>
    </>
  )
}
