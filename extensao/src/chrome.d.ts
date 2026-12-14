declare const chrome: {
  runtime: { getURL(path: string): string };
  tabs: {
    create(p: { url: string }): void;
    query(p: { active: boolean; currentWindow: boolean }): Promise<{ id?: number }[]>;
  };
  windows: { create(p: { url: string; type: string; width: number; height: number }): void };
  scripting: {
    executeScript(p: { target: { tabId: number }; func: () => string }): Promise<{ result?: string }[]>;
  };
  storage?: {
    local?: {
      get(k: string[]): Promise<Record<string, unknown>>;
    };
    onChanged?: { addListener(f: (c: Record<string, unknown>, area: string) => void): void };
    session?: {
      get(k: string[]): Promise<Record<string, string | undefined>>;
      remove(k: string[]): Promise<void>;
    };
  };
};
