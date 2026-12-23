/** Names for boards, as plain functions. */

export const MAX_NAME_LENGTH = 80;

export const DEFAULT_NAMES: readonly string[] = [
  'Untitled But Unstoppable',
  'Big Plans, Small Scissors',
  'Future Me Says Thanks',
  'Main Character Energy',
  'Snack-Sized Dreams',
  'The Someday Situation',
  "Manifest Destiny's Cousin",
  'Plot Twist Pending',
  'Glue Now, Ask Later',
  'Delulu Headquarters',
  'Dream Big, Nap Often',
  'Exhibit A: My Life',
];

/** The typed name, or the first default that no other board has when it is blank. */
export function nameOrDefault(typed: string, taken: readonly string[]): string {
  return typed.trim() || firstFree(DEFAULT_NAMES, taken);
}

/** "Trip" becomes "Trip copy", then "Trip copy 2". Copying a copy counts on. */
export function copyName(name: string, taken: readonly string[]): string {
  const original = name.replace(/ copy( \d+)?$/, '');
  return firstFree([`${original} copy`], taken);
}

/** Goes through the names in order, then again with 2 after each, then 3, and so on. */
function firstFree(names: readonly string[], taken: readonly string[]): string {
  const used = new Set(taken.map((name) => name.toLowerCase()));
  for (let round = 1; ; round++) {
    const free = names
      .map((name) => (round === 1 ? name : `${name} ${round}`))
      .find((name) => !used.has(name.toLowerCase()));
    if (free) {
      return free;
    }
  }
}
