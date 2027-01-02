import { getCollection, type CollectionEntry } from 'astro:content';
import { isEarly, projects, type ProjectKey } from '@/lib/projects';

export type Showcase = CollectionEntry<'showcases'>['data'];

const isProject = (id: string): id is ProjectKey => Object.hasOwn(projects, id);

/** A file for an unknown project, or an early project with something to install, stops the build. */
const check = ({ id, data }: CollectionEntry<'showcases'>): void => {
  const file = `src/content/projects/${id}.yml`;
  if (!isProject(id)) throw new Error(`${file}: there is no project "${id}" in src/lib/projects.ts`);
  if (isEarly(id) && (data.install || data.features || data.use)) throw new Error(`${file}: ${id} is early in src/lib/projects.ts, so it has only a lead`);
};

/** What the page of a project shows above its articles and releases. A project without a file has only its summary there. */
export const showcaseOf = async (key: ProjectKey): Promise<Showcase | undefined> => {
  const showcases = await getCollection('showcases');
  showcases.forEach(check);
  return showcases.find(({ id }) => id === key)?.data;
};
