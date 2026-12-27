/**
 * Opens each file in the repos of the author that a finished build links to, and finds the links whose file or heading is gone.
 * It needs the network, so it is not a part of `npm test`. GitHub allows 60 reads in an hour without a sign-in.
 * Usage: npm run check:repos -- [folder of the build], `dist` without a folder
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OWNER = 'dean0x';
const LINK = new RegExp(`<a\\s[^>]*?href="(https://github\\.com/${OWNER}/([\\w.-]+)(?:/blob/([^/"#?]+)/([^"#?]+))?/?(?:\\?[^"#]*)?(?:#([^"]*))?)"`, 'g');

interface Answer {
  readonly status: number;
  /** The file as GitHub shows it, with an id on each heading. */
  readonly html: string;
}

/** Reads one file from the GitHub API: `/repos/<owner>/<repo>/readme` or `/repos/<owner>/<repo>/contents/<path>?ref=<version>`. */
export type Read = (address: string) => Promise<Answer>;

interface Link {
  readonly page: string;
  readonly href: string;
  readonly address: string;
  readonly heading: string;
}

/** The links to a file or to a heading. A link to the front page of a repo names neither, so it is not in the list. */
const linksIn = (page: string, html: string): readonly Link[] =>
  [...html.matchAll(LINK)].flatMap(([, href = '', repo = '', version, path, part = '']) => {
    if (!path && !part) return [];
    const address = `/repos/${OWNER}/${repo}/${path ? `contents/${path}?ref=${version}` : 'readme'}`;
    // `#L12` is a line of a code file, not a heading.
    return [{ page, href, address, heading: /^L\d+/.test(part) ? '' : decodeURIComponent(part) }];
  });

export const checkRepos = async (dist: string, read: Read): Promise<{ readonly links: number; readonly files: number; readonly problems: readonly string[] }> => {
  const pages = existsSync(dist) ? readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html')).sort() : [];
  const links = pages.flatMap((page) => linksIn(page, readFileSync(join(dist, page), 'utf8')));
  const answers = new Map<string, Answer>();
  for (const { address } of links) {
    if (!answers.has(address)) answers.set(address, await read(address));
  }
  const problems = links.flatMap(({ page, href, address, heading }) => {
    const { status, html } = answers.get(address) ?? { status: 0, html: '' };
    if (status === 404) return [`${page} links to "${href}", but that file does not exist`];
    if (status !== 200) return [`${page} links to "${href}", which was not checked: GitHub answers ${status}`];
    return heading && !html.includes(`id="user-content-${heading}"`) ? [`${page} links to "${href}", but that heading does not exist`] : [];
  });
  return { links: links.length, files: answers.size, problems: pages.length > 0 ? problems : [`${dist} has no pages. Run "npm run build" first.`] };
};

const readFromGitHub: Read = async (address) => {
  const response = await fetch(`https://api.github.com${address}`, {
    headers: { accept: 'application/vnd.github.html', 'user-agent': 'check-repos' },
    signal: AbortSignal.timeout(20_000),
  });
  return { status: response.status, html: await response.text() };
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { links, files, problems } = await checkRepos(process.argv[2] ?? 'dist', readFromGitHub);
  problems.forEach((line) => console.error(line));
  if (problems.some((line) => /GitHub answers (403|429)$/.test(line))) console.error('GitHub allows 60 reads in an hour. Try again later.');
  console.log(`${links} links to ${files} files in our repos, ${problems.length} problems.`);
  process.exitCode = problems.length === 0 ? 0 : 1;
}
