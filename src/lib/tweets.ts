/**
 * Posts from X that an article quotes. The words belong to the person who wrote them.
 * Copy the text character for character from X, or from its embed service: https://publish.x.com/oembed?url=<address of the post>
 */
import { longDate } from './dates.ts';

export interface Tweet {
  readonly name: string;
  readonly handle: string;
  /** The UTC time of the post. */
  readonly date: Date;
  readonly text: string;
  /** The embed service gives only the start of a long post. */
  readonly cut: boolean;
}

/** The key is the number at the end of the address. */
const tweets: Readonly<Record<string, Tweet>> = {
  '2135547173458911373': {
    name: 'ashton kutcher',
    handle: 'aplusk',
    date: new Date('2026-12-23T01:24:57Z'),
    text: 'A random argument as to Why saas doesn’t die: Yes you can build an app, yes you can build a self serve version of (x) No you will not continue to iterate on this product with care focus and collective resources. No your version will not benefit from the collective intelligence of…',
    cut: true,
  },
};

/** An id that is not in the list stops the build. */
export const findTweet = (id: string): Tweet & { readonly url: string } => {
  const tweet = Object.hasOwn(tweets, id) ? tweets[id] : undefined;
  if (!tweet) throw new Error(`Tweet: src/lib/tweets.ts has no post with the id "${id}".`);
  return { ...tweet, url: `https://x.com/${tweet.handle}/status/${id}` };
};

/** The quote for readers of plain text. */
export const tweetMarkdown = (id: string): string => {
  const { name, handle, date, text, cut, url } = findTweet(id);
  const quote = text.split('\n').map((line) => `> ${line}`.trimEnd()).join('\n');
  return `${quote}\n>\n> ${name} (@${handle}), ${longDate(date)}: [${cut ? 'the whole post on X' : 'the post on X'}](${url})`;
};
