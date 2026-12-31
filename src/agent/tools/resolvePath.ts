import fs from "node:fs/promises";
import nodePath from "node:path";

const isMissing = (error: unknown) =>
  error instanceof Error && "code" in error && error.code === "ENOENT";

// Case-insensitive because the default macOS and Windows file systems are
const isProtected = (name: string) => /^(\.env(\..*)?|\.git)$/i.test(name);

/** Real path of `path`, whose last parts may not exist yet. */
const realPath = async (path: string): Promise<string> => {
  try {
    return await fs.realpath(path);
  } catch (error) {
    if (!isMissing(error)) throw error;
  }

  const exists = await fs.lstat(path).then(
    () => true,
    (error: unknown) => {
      if (isMissing(error)) return false;
      throw error;
    },
  );
  // Writing here would create the link's target, wherever that is
  if (exists) throw new Error(`${path} is a broken symbolic link`);

  const parent = await realPath(nodePath.dirname(path));
  return nodePath.join(parent, nodePath.basename(path));
};

/**
 * Resolve a path chosen by the model to a real absolute path. Throws if it is
 * outside the working directory, even through a symlink, or is protected:
 * `.env` files hold API keys, and `.git` can run code through hooks.
 *
 * With `followLink: false`, a path that is itself a symlink resolves to the
 * link, not to its target.
 */
export const resolvePath = async (
  path: string,
  { followLink = true } = {},
): Promise<string> => {
  const root = await fs.realpath(process.cwd());
  const absolute = nodePath.resolve(path);
  const name = nodePath.basename(absolute);
  const real = followLink
    ? await realPath(absolute)
    : nodePath.join(await realPath(nodePath.dirname(absolute)), name);

  const relative = nodePath.relative(root, real);
  const parts = relative.split(nodePath.sep);
  if (parts[0] === ".." || nodePath.isAbsolute(relative)) {
    throw new Error(`${path} is outside the working directory`);
  }
  if ([name, ...parts].some(isProtected)) {
    throw new Error(`${path} is protected and cannot be accessed`);
  }
  return real;
};
