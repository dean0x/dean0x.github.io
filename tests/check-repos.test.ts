import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { checkRepos, type Read } from '../tools/check-repos.ts';

const dist = mkdtempSync(join(tmpdir(), 'blog-check-repos-'));
after(() => rmSync(dist, { recursive: true, force: true }));

const github = 'https://github.com/dean0x';
const setup = '/repos/dean0x/tokenmeter/contents/docs/setup.md?ref=main';
const page = (...links: string[]) => writeFileSync(join(dist, 'index.html'), links.map((href) => `<p><a class="out" href="${href}">Text</a></p>`).join('\n'));

const reader = (files: Readonly<Record<string, string>>, missing = 404) => {
  const opened: string[] = [];
  const read: Read = async (address) => {
    opened.push(address);
    const html = files[address];
    return html === undefined ? { status: missing, html: '' } : { status: 200, html };
  };
  return { opened, read };
};

test('names a heading that is gone, and a file that is gone', async () => {
  const [good, noHeading, noReadmeHeading, noFile] = [`${github}/tokenmeter/blob/main/docs/setup.md#install`, `${github}/tokenmeter/blob/main/docs/setup.md#old`, `${github}/skim#old`, `${github}/skim/blob/v1.0.0/GONE.md`];
  page(good, noHeading, noReadmeHeading, noFile);
  const { opened, read } = reader({ [setup]: '<a id="user-content-install" class="anchor">', '/repos/dean0x/skim/readme': '<a id="user-content-new" class="anchor">' });
  assert.deepEqual(await checkRepos(dist, read), {
    links: 4,
    files: 3,
    problems: [
      `index.html links to "${noHeading}", but that heading does not exist`,
      `index.html links to "${noReadmeHeading}", but that heading does not exist`,
      `index.html links to "${noFile}", but that file does not exist`,
    ],
  });
  assert.deepEqual(opened, [setup, '/repos/dean0x/skim/readme', '/repos/dean0x/skim/contents/GONE.md?ref=v1.0.0'], 'each file is read one time');
});

test('opens only files and headings of our repos', async () => {
  page(`${github}/skim`, `${github}/skim/`, `${github}/skim/releases/tag/v1.0.0`, `${github}/skim/pull/7`, 'https://github.com/other/skim#old', '/posts/a/#part');
  const { opened, read } = reader({});
  assert.deepEqual(await checkRepos(dist, read), { links: 0, files: 0, problems: [] });
  assert.deepEqual(opened, []);
});

test('a line of a code file is not a heading', async () => {
  page(`${github}/tokenmeter/blob/main/docs/setup.md#L10-L12`);
  assert.deepEqual((await checkRepos(dist, reader({ [setup]: 'Text' }).read)).problems, []);
});

test('a file that GitHub did not give is a problem, not a pass', async () => {
  const href = `${github}/tokenmeter/blob/main/docs/setup.md#install`;
  page(href);
  assert.deepEqual((await checkRepos(dist, reader({}, 403).read)).problems, [`index.html links to "${href}", which was not checked: GitHub answers 403`]);
});

test('a folder without a build is a problem', async () => {
  const empty = join(dist, 'empty');
  mkdirSync(empty);
  assert.equal((await checkRepos(empty, reader({}).read)).problems.length, 1);
});
