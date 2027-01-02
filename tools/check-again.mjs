import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { parseFrontmatter } from 'astro/markdown';

const posts = new URL('../src/content/posts/', import.meta.url);
const showcases = new URL('../src/content/projects/', import.meta.url);
const releases = new URL('../src/content/releases/', import.meta.url);
const dayInMs = 86_400_000;
const isoDay = (date) => date.toISOString().slice(0, 10);

const today = (args) => {
  if (args.length === 0) return new Date(isoDay(new Date()));
  const value = /^--today=(\d{4}-\d{2}-\d{2})$/.exec(args[0])?.[1];
  if (args.length !== 1 || !value) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && isoDay(date) === value ? date : undefined;
};

const { compare } = new Intl.Collator('en', { numeric: true });

/** The project pages that were checked with an older release than the newest release note. */
const oldShowcases = () => {
  if (!existsSync(showcases)) return [];
  return readdirSync(showcases).filter((name) => name.endsWith('.yml')).flatMap((name) => {
    const checked = /^checked: (\S+)$/m.exec(readFileSync(new URL(name, showcases), 'utf8'))?.[1];
    const notes = new URL(`${name.replace(/\.yml$/, '')}/`, releases);
    const newest = existsSync(notes) ? readdirSync(notes).filter((note) => note.endsWith('.md')).map((note) => note.slice(0, -3)).toSorted(compare).at(-1) : undefined;
    return checked && newest && compare(checked, newest) < 0 ? [`src/content/projects/${name}\tchecked with ${checked}\tnewest release ${newest}`] : [];
  });
};

const run = (args) => {
  const day = today(args);
  if (!day) {
    console.error('Use --today=YYYY-MM-DD with a valid date.');
    return 1;
  }
  const due = [];
  for (const entry of readdirSync(posts, { withFileTypes: true })) {
    if (!entry.isFile() || !/\.mdx?$/.test(entry.name)) continue;
    const file = `src/content/posts/${entry.name}`;
    const { frontmatter } = parseFrontmatter(readFileSync(new URL(encodeURIComponent(entry.name), posts), 'utf8'));
    const date = frontmatter.checkAgain;
    if (date === undefined) continue;
    if (!(date instanceof Date) || !Number.isFinite(date.getTime())) {
      console.error(`${file}: checkAgain must be a date, not ${JSON.stringify(date)}.`);
      return 1;
    }
    const days = (day - new Date(isoDay(date))) / dayInMs;
    if (days > 0) due.push({ file, date, days });
  }
  for (const { file, date, days } of due.toSorted((a, b) => b.days - a.days || a.file.localeCompare(b.file))) {
    console.log(`${file}\t${isoDay(date)}\t${days} ${days === 1 ? 'day' : 'days'} late`);
  }
  oldShowcases().forEach((entry) => console.log(entry));
  return 0;
};

try {
  process.exitCode = run(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
