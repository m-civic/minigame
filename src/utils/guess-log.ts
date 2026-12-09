import type { GuessItem } from '@/types/game';

export type SortOrder = 'recent' | 'hits' | 'alpha';
export type FilterMode = 'all' | 'hits' | 'misses';

// US-17: filter, iskanje in razvrščanje zgodovine poskusov; vhodne tabele ne spreminja.
export const getVisibleGuesses = (
  guesses: GuessItem[],
  filterMode: FilterMode,
  filterText: string,
  sortOrder: SortOrder
): GuessItem[] => {
  const filtered = guesses.filter(g => {
    if (filterMode === 'hits' && g.hits <= 0) return false;
    if (filterMode === 'misses' && g.hits !== 0) return false;
    return g.word.toLowerCase().includes(filterText.toLowerCase().trim());
  });

  return [...filtered].sort((a, b) => {
    if (sortOrder === 'recent') {
      return b.timestamp - a.timestamp;
    }
    if (sortOrder === 'hits') {
      if (b.hits !== a.hits) return b.hits - a.hits;
      return b.timestamp - a.timestamp;
    }
    if (sortOrder === 'alpha') {
      return a.word.localeCompare(b.word);
    }
    return 0;
  });
};
