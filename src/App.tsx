import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { capitals } from './data/capitals';
import {
  getDailyCapital, getDistance, getBearing, getDirectionEmoji,
  getProximity, getCluesForLevel, generateShareText, getDayNumber,
  loadGameState, saveGameState, loadStats, updateStats,
  type GameState, type ClueLevel,
} from './utils/game';
import './index.css';

function App() {
  const today = new Date().toISOString().slice(0, 10);
  const target = useMemo(() => getDailyCapital(), []);
  const dayNumber = useMemo(() => getDayNumber(), []);

  const [guesses, setGuesses] = useState<GameState['guesses']>([]);
  const [won, setWon] = useState(false);
  const [finished, setFinished] = useState(false);
  const [input, setInput] = useState('');
  const [suggestions, setSuggestions] = useState<typeof capitals>([]);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [showStats, setShowStats] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const sugRef = useRef<HTMLDivElement>(null);

  // Load saved state
  useEffect(() => {
    const saved = loadGameState();
    if (saved) {
      setGuesses(saved.guesses);
      setWon(saved.won);
      setFinished(saved.finished);
    } else {
      // Check if first visit ever
      if (!localStorage.getItem('capitadle-visited')) {
        setShowHelp(true);
        localStorage.setItem('capitadle-visited', 'true');
      }
    }
  }, []);

  // Save state on changes
  useEffect(() => {
    if (guesses.length > 0) {
      saveGameState({ date: today, guesses, won, finished });
    }
  }, [guesses, won, finished, today]);

  const clueLevel = Math.min(guesses.length, 5) as ClueLevel;
  const allClueLabels = ['CONTINENT', 'TIMEZONE', 'LANGUAGE', 'POPULATION', 'LANDMARK', 'FIRST LETTER'];
  const allClueIcons = ['🌍', '🕐', '🗣️', '👥', '🏛️', '🔤'];

  const handleInput = useCallback((val: string) => {
    setInput(val);
    setActiveIdx(-1);
    if (val.length < 2) { setSuggestions([]); return; }
    const lower = val.toLowerCase();
    const guessedCities = new Set(guesses.map(g => g.city.toLowerCase()));
    const matches = capitals
      .filter(c => !guessedCities.has(c.city.toLowerCase()))
      .filter(c => c.city.toLowerCase().includes(lower) || c.country.toLowerCase().includes(lower))
      .slice(0, 8);
    setSuggestions(matches);
  }, [guesses]);

  const submitGuess = useCallback((cityName: string) => {
    const capital = capitals.find(c => c.city.toLowerCase() === cityName.toLowerCase());
    if (!capital || finished) return;
    if (guesses.some(g => g.city.toLowerCase() === cityName.toLowerCase())) return;

    const distance = getDistance(capital.lat, capital.lng, target.lat, target.lng);
    const bearing = getBearing(capital.lat, capital.lng, target.lat, target.lng);
    const newGuess = { city: capital.city, country: capital.country, distance, bearing };
    const newGuesses = [...guesses, newGuess];
    setGuesses(newGuesses);
    setInput('');
    setSuggestions([]);

    const isCorrect = capital.city === target.city;
    if (isCorrect) {
      setWon(true);
      setFinished(true);
      updateStats(true, newGuesses.length);
      setTimeout(() => setShowStats(true), 1500);
    } else if (newGuesses.length >= 6) {
      setFinished(true);
      updateStats(false, 6);
      setTimeout(() => setShowStats(true), 1500);
    }
  }, [guesses, finished, target]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx(i => Math.min(i + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx(i => Math.max(i - 1, -1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIdx >= 0 && suggestions[activeIdx]) {
        submitGuess(suggestions[activeIdx].city);
      } else if (suggestions.length === 1) {
        submitGuess(suggestions[0].city);
      }
    } else if (e.key === 'Escape') {
      setSuggestions([]);
    }
  };

  const share = async () => {
    const text = generateShareText(
      guesses.map(g => ({ city: g.city, distance: g.distance })),
      won, dayNumber
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
    }
  };

  const stats = loadStats();
  const winPct = stats.played > 0 ? Math.round((stats.won / stats.played) * 100) : 0;

  return (
    <>
      {/* Header */}
      <header className="header">
        <div>
          <div className="header-title">✈️ Capitadle</div>
          <div className="header-subtitle">Daily Capital Challenge</div>
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button className="header-icon" onClick={() => setShowHelp(true)} title="How to play">❓</button>
          <button className="header-icon" onClick={() => setShowStats(true)} title="Stats">📊</button>
        </div>
      </header>

      <main style={{ flex: 1, maxWidth: 520, margin: '0 auto', width: '100%', padding: '20px 16px 40px' }}>
        {/* Boarding pass clue card */}
        <div className="boarding-pass" style={{ marginBottom: 20 }}>
          <div style={{ background: 'var(--airline-blue)', padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono" style={{ color: 'var(--gold)', fontSize: '0.7rem', letterSpacing: 3 }}>BOARDING PASS</span>
            <span className="mono" style={{ color: 'rgba(255,255,255,0.5)', fontSize: '0.65rem' }}>FLIGHT #{dayNumber}</span>
          </div>

          <div style={{ padding: '16px 20px' }}>
            {/* Destination */}
            <div style={{ marginBottom: 16, textAlign: 'center' }}>
              <div className="mono" style={{ fontSize: '0.6rem', color: 'var(--text-muted)', letterSpacing: 3, marginBottom: 4 }}>DESTINATION</div>
              {finished ? (
                <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="display" style={{ fontSize: '1.8rem', fontWeight: 900, color: 'var(--airline-blue)' }}>
                  {target.city}
                  <div style={{ fontSize: '0.9rem', fontWeight: 400, color: 'var(--text-muted)' }}>{target.country}</div>
                </motion.div>
              ) : (
                <div className="split-flap" style={{ fontSize: '1.2rem', padding: '8px 16px' }}>
                  {'? '.repeat(Math.max(target.city.length, 6)).trim()}
                </div>
              )}
            </div>

            <div className="perforated-line" style={{ margin: '0 0 16px 0' }} />

            {/* Clues grid */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {allClueLabels.map((label, i) => {
                const unlocked = i <= clueLevel - 1 || (finished);
                const clue = getCluesForLevel(target, 5).find(c => c.label === label);
                return (
                  <motion.div
                    key={label}
                    className={`clue-card ${unlocked ? '' : 'locked'}`}
                    initial={false}
                    animate={unlocked ? { opacity: 1 } : { opacity: 0.35 }}
                  >
                    <span className="clue-icon">{allClueIcons[i]}</span>
                    <div>
                      <div className="clue-label">{label}</div>
                      <div className="clue-value">{unlocked && clue ? clue.value : '???'}</div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {finished && (
              <div style={{ textAlign: 'center', marginTop: 16 }}>
                <a
                  href={`https://www.google.com/search?q=${encodeURIComponent(target.city + ' ' + target.country + ' travel')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--sky-blue)', fontFamily: "'Space Mono', monospace", fontSize: '0.8rem' }}
                >
                  🔍 Explore {target.city} →
                </a>
              </div>
            )}
          </div>

          {finished && (
            <div style={{ position: 'absolute', top: 80, right: 24 }}>
              <motion.div
                className={`stamp ${won ? 'success' : ''}`}
                initial={{ scale: 3, opacity: 0 }}
                animate={{ scale: 1, opacity: 0.7, rotate: -12 }}
                transition={{ type: 'spring', damping: 12, delay: 0.3 }}
              >
                {won ? 'ARRIVED ✓' : 'DIVERTED ✗'}
              </motion.div>
            </div>
          )}
        </div>

        {/* Guesses */}
        {guesses.length > 0 && (
          <div className="boarding-pass" style={{ marginBottom: 20 }}>
            <div style={{ padding: '12px 20px', borderBottom: '1px solid rgba(0,0,0,0.06)' }}>
              <span className="mono" style={{ fontSize: '0.65rem', color: 'var(--text-muted)', letterSpacing: 2 }}>FLIGHT LOG</span>
            </div>
            {guesses.map((g, i) => {
              const prox = getProximity(g.distance);
              const proxColor = prox >= 90 ? 'var(--success)' : prox >= 60 ? 'var(--warning)' : 'var(--danger)';
              return (
                <motion.div
                  key={i}
                  className="guess-row"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <div>
                    <div className="mono" style={{ fontWeight: 700, fontSize: '0.9rem' }}>{g.city}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{g.country}</div>
                  </div>
                  <div className="direction-badge">
                    <span style={{ fontSize: '1.2rem' }}>{g.distance < 50 ? '🎯' : getDirectionEmoji(g.bearing)}</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.8rem' }}>{Math.round(g.distance).toLocaleString()} km</div>
                      <div className="proximity-bar">
                        <div className="proximity-fill" style={{ width: `${prox}%`, background: proxColor }} />
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}

        {/* Input */}
        {!finished && (
          <div style={{ position: 'relative' }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                ref={inputRef}
                className="guess-input"
                value={input}
                onChange={e => handleInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={`Guess ${guesses.length + 1} of 6 — enter a capital city`}
                autoComplete="off"
                autoFocus
              />
              <button
                className="btn btn-primary"
                disabled={!suggestions.length && !capitals.find(c => c.city.toLowerCase() === input.toLowerCase())}
                onClick={() => {
                  if (activeIdx >= 0 && suggestions[activeIdx]) submitGuess(suggestions[activeIdx].city);
                  else if (suggestions.length === 1) submitGuess(suggestions[0].city);
                  else {
                    const match = capitals.find(c => c.city.toLowerCase() === input.toLowerCase());
                    if (match) submitGuess(match.city);
                  }
                }}
              >
                ✈️
              </button>
            </div>
            <AnimatePresence>
              {suggestions.length > 0 && (
                <motion.div
                  ref={sugRef}
                  className="autocomplete-list"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                >
                  {suggestions.map((s, i) => (
                    <div
                      key={s.city}
                      className={`autocomplete-item ${i === activeIdx ? 'active' : ''}`}
                      onMouseDown={() => submitGuess(s.city)}
                    >
                      <span>{s.city}</span>
                      <span className="country">{s.country}</span>
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        {/* Share button */}
        {finished && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 16 }}
          >
            <button className="btn btn-share" onClick={share}>
              {copied ? '✓ Copied!' : '📋 Share Result'}
            </button>
            <button className="btn btn-primary" onClick={() => setShowStats(true)}>📊 Stats</button>
          </motion.div>
        )}

        {/* Fun fact after reveal */}
        {finished && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
            style={{
              marginTop: 20,
              padding: '16px 20px',
              background: 'var(--white)',
              borderRadius: 12,
              border: '1px solid rgba(0,0,0,0.06)',
              textAlign: 'center',
            }}
          >
            <div className="mono" style={{ fontSize: '0.6rem', color: 'var(--text-muted)', letterSpacing: 2, marginBottom: 8 }}>DID YOU KNOW?</div>
            <div style={{ fontSize: '0.9rem', lineHeight: 1.5 }}>{target.funFact}</div>
          </motion.div>
        )}
      </main>

      {/* Footer */}
      <footer style={{ textAlign: 'center', padding: '16px', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
        <span className="mono">Capitadle #{dayNumber}</span> · A new capital every day
      </footer>

      {/* Stats Modal */}
      <AnimatePresence>
        {showStats && (
          <motion.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowStats(false)}
          >
            <motion.div
              className="modal-content"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
            >
              <h2 className="display" style={{ fontSize: '1.5rem', marginBottom: 20, textAlign: 'center' }}>Your Statistics</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginBottom: 24, textAlign: 'center' }}>
                {[
                  [stats.played, 'Played'],
                  [winPct + '%', 'Win %'],
                  [stats.currentStreak, 'Streak'],
                  [stats.maxStreak, 'Max'],
                ].map(([val, label]) => (
                  <div key={String(label)}>
                    <div className="mono" style={{ fontSize: '1.5rem', fontWeight: 700 }}>{val}</div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{label}</div>
                  </div>
                ))}
              </div>

              <h3 className="mono" style={{ fontSize: '0.7rem', letterSpacing: 2, color: 'var(--text-muted)', marginBottom: 12 }}>GUESS DISTRIBUTION</h3>
              {stats.distribution.map((count, i) => {
                const maxCount = Math.max(...stats.distribution, 1);
                const isHighlight = finished && won && guesses.length === i + 1;
                return (
                  <div className="dist-bar" key={i}>
                    <span className="bar-label">{i + 1}</span>
                    <div
                      className={`bar-fill ${isHighlight ? 'highlight' : ''}`}
                      style={{ width: `${Math.max((count / maxCount) * 100, 8)}%` }}
                    >
                      {count}
                    </div>
                  </div>
                );
              })}

              {finished && (
                <button className="btn btn-share" style={{ width: '100%', marginTop: 20 }} onClick={share}>
                  {copied ? '✓ Copied!' : '📋 Share Result'}
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Help Modal */}
      <AnimatePresence>
        {showHelp && (
          <motion.div
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowHelp(false)}
          >
            <motion.div
              className="modal-content"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={e => e.stopPropagation()}
            >
              <h2 className="display" style={{ fontSize: '1.5rem', marginBottom: 16, textAlign: 'center' }}>How to Play ✈️</h2>
              <div style={{ fontSize: '0.9rem', lineHeight: 1.7 }}>
                <p style={{ marginBottom: 12 }}>Guess today's <strong>world capital city</strong> in 6 tries.</p>
                <p style={{ marginBottom: 12 }}>After each guess, you'll see:</p>
                <ul style={{ paddingLeft: 20, marginBottom: 16 }}>
                  <li><strong>Distance</strong> — how far your guess is from the target</li>
                  <li><strong>Direction</strong> — which way to look</li>
                  <li><strong>New clue</strong> — each wrong guess reveals more info</li>
                </ul>
                <p style={{ marginBottom: 12 }}><strong>Clues unlock progressively:</strong></p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: '0.8rem', marginBottom: 16 }}>
                  <span>🌍 Continent</span><span className="mono" style={{ color: 'var(--text-muted)' }}>Start</span>
                  <span>🕐 Timezone</span><span className="mono" style={{ color: 'var(--text-muted)' }}>Guess 1</span>
                  <span>🗣️ Language</span><span className="mono" style={{ color: 'var(--text-muted)' }}>Guess 2</span>
                  <span>👥 Population</span><span className="mono" style={{ color: 'var(--text-muted)' }}>Guess 3</span>
                  <span>🏛️ Landmark</span><span className="mono" style={{ color: 'var(--text-muted)' }}>Guess 4</span>
                  <span>🔤 First Letter</span><span className="mono" style={{ color: 'var(--text-muted)' }}>Guess 5</span>
                </div>
                <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.8rem' }}>A new capital every day at midnight!</p>
              </div>
              <button className="btn btn-primary" style={{ width: '100%', marginTop: 16 }} onClick={() => setShowHelp(false)}>
                Let's Fly! ✈️
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export default App;
