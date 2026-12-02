declare const chrome: {
  runtime: { getURL(path: string): string };
  tabs: { create(p: { url: string }): void };
  storage?: {
    session?: {
      get(k: string[]): Promise<Record<string, string | undefined>>;
      remove(k: string[]): Promise<void>;
    };
  };
};
