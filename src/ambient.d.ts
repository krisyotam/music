declare module "lucida-src" {
  const Lucida: new (options: {
    modules: Record<string, unknown>;
    logins?: Record<string, { username: string; password: string }>;
  }) => {
    login(ignoreFailures?: boolean): Promise<void>;
    search(query: string, limit: number): Promise<Record<string, unknown>>;
    getByUrl(url: string, limit?: number): Promise<unknown>;
  };

  export default Lucida;
}

declare module "lucida-streamers/*";
declare module "lucida-streamers/*.ts" {
  const Streamer: new (options?: Record<string, unknown>) => unknown;
  export default Streamer;
}
