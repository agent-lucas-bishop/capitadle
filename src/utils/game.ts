import { capitals } from '../data/capitals';
import type { Capital } from '../data/capitals';

// Deterministic daily capital from date seed
export function getDailyCapital(date: Date = new Date()): Capital {
  const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = ((hash << 5) - hash) + dateStr.charCodeAt(i);
    hash |= 0;
  }
  return capitals[Math.abs(hash) % capitals.length];
}

// Haversine distance in km
export function getDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Bearing from point 1 to point 2
export function getBearing(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const y = Math.sin(dLon) * Math.cos(lat2 * Math.PI / 180);
  const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) - Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos(dLon);
  return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
}

// Direction arrow from bearing
export function getDirectionEmoji(bearing: number): string {
  const arrows = ['⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️'];
  return arrows[Math.round(bearing / 45) % 8];
}

// Proximity percentage (0-100)
export function getProximity(distance: number): number {
  const maxDist = 20000; // half earth circumference
  return Math.max(0, Math.round((1 - distance / maxDist) * 100));
}

// Proximity square emoji for share
export function getProximitySquare(distance: number): string {
  const p = getProximity(distance);
  if (p >= 99) return '🟩';
  if (p >= 90) return '🟩';
  if (p >= 70) return '🟨';
  if (p >= 40) return '🟧';
  return '🟥';
}

// Clue levels
export type ClueLevel = 0 | 1 | 2 | 3 | 4 | 5;

export interface Clue {
  label: string;
  value: string;
  icon: string;
}

export function getCluesForLevel(capital: Capital, level: ClueLevel): Clue[] {
  const clues: Clue[] = [];
  
  if (level >= 0) clues.push({ label: 'CONTINENT', value: capital.continent, icon: '🌍' });
  if (level >= 1) clues.push({ label: 'TIMEZONE', value: capital.timezone, icon: '🕐' });
  if (level >= 2) clues.push({ label: 'LANGUAGE', value: capital.language, icon: '🗣️' });
  if (level >= 3) clues.push({ label: 'POPULATION', value: capital.population, icon: '👥' });
  if (level >= 4) clues.push({ label: 'LANDMARK', value: capital.landmark, icon: '🏛️' });
  if (level >= 5) clues.push({ label: 'FIRST LETTER', value: capital.city[0].toUpperCase(), icon: '🔤' });
  
  return clues;
}

// Generate share text
export function generateShareText(guesses: { city: string; distance: number }[], won: boolean, dayNumber: number): string {
  const score = won ? `${guesses.length}/6` : 'X/6';
  return `✈️ Capitadle #${dayNumber} ${score}\n\n${guesses.map(g => `${getProximitySquare(g.distance)}`).join('')}\n\nhttps://capitadle.vercel.app`;
}

// Get day number (days since epoch date)
export function getDayNumber(date: Date = new Date()): number {
  const epoch = new Date('2025-01-01');
  return Math.floor((date.getTime() - epoch.getTime()) / (1000 * 60 * 60 * 24));
}

// Storage
export interface GameState {
  date: string;
  guesses: { city: string; country: string; distance: number; bearing: number }[];
  won: boolean;
  finished: boolean;
}

export interface Stats {
  played: number;
  won: number;
  currentStreak: number;
  maxStreak: number;
  distribution: number[];
}

export function loadGameState(): GameState | null {
  const raw = localStorage.getItem('capitadle-state');
  if (!raw) return null;
  const state = JSON.parse(raw);
  const today = new Date().toISOString().slice(0, 10);
  if (state.date !== today) return null;
  return state;
}

export function saveGameState(state: GameState) {
  localStorage.setItem('capitadle-state', JSON.stringify(state));
}

export function loadStats(): Stats {
  const raw = localStorage.getItem('capitadle-stats');
  if (!raw) return { played: 0, won: 0, currentStreak: 0, maxStreak: 0, distribution: [0, 0, 0, 0, 0, 0] };
  return JSON.parse(raw);
}

export function saveStats(stats: Stats) {
  localStorage.setItem('capitadle-stats', JSON.stringify(stats));
}

export function updateStats(won: boolean, numGuesses: number) {
  const stats = loadStats();
  stats.played++;
  if (won) {
    stats.won++;
    stats.currentStreak++;
    stats.maxStreak = Math.max(stats.maxStreak, stats.currentStreak);
    stats.distribution[numGuesses - 1]++;
  } else {
    stats.currentStreak = 0;
  }
  saveStats(stats);
}
