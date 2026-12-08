const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

// Next.js applies the base path to Link automatically. Use this for browser and asset URLs.
export function sitePath(path: string) {
  return basePath + path;
}
