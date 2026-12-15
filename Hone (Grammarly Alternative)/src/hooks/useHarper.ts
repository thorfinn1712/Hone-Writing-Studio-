import { useCallback, useEffect, useRef, useState } from "react";
import {
  Dialect,
  LocalLinter,
  WorkerLinter,
  createBinaryModuleFromUrl,
  type Lint,
  type Linter,
} from "harper.js";
import { harperLintsToIssues, type HarperConversion } from "../lib/harper";
import type { DialectName } from "../lib/types";

const DIALECTS: Record<DialectName, Dialect> = {
  American: Dialect.American,
  British: Dialect.British,
  Australian: Dialect.Australian,
  Canadian: Dialect.Canadian,
  Indian: Dialect.Indian,
};

export type EngineState = "loading" | "ready" | "error";

function wasmUrl(): string {
  const base = import.meta.env.BASE_URL || "/";
  return new URL(`${base}vendor/harper_wasm_slim_bg.wasm`, window.location.href).href;
}

export interface HarperEngine {
  engineState: EngineState;
  engineError: string | null;
  retry: () => void;
  lint: (text: string) => Promise<HarperConversion>;
  ignore: (text: string, rawLint: Lint) => Promise<void>;
  addWords: (words: string[]) => Promise<void>;
  clearWords: () => Promise<void>;
}

export function useHarper(dialect: DialectName, dictionary: string[]): HarperEngine {
  const [engineState, setEngineState] = useState<EngineState>("loading");
  const [engineError, setEngineError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const linterRef = useRef<Linter | null>(null);
  const dictionaryRef = useRef(dictionary);
  dictionaryRef.current = dictionary;

  useEffect(() => {
    let cancelled = false;
    let activeLinter: Linter | null = null;

    setEngineState("loading");
    setEngineError(null);

    const start = async () => {
      try {
        const binary = createBinaryModuleFromUrl(wasmUrl(), "slim");
        let linter: Linter;
        try {
          const workerLinter = new WorkerLinter({ binary, dialect: DIALECTS[dialect] });
          await workerLinter.setup();
          linter = workerLinter;
        } catch (workerError) {
          console.warn("Hone: worker proofreader unavailable, falling back to the main thread.", workerError);
          if (cancelled) return;
          const localLinter = new LocalLinter({
            binary: createBinaryModuleFromUrl(wasmUrl(), "slim"),
            dialect: DIALECTS[dialect],
          });
          await localLinter.setup();
          linter = localLinter;
        }

        if (dictionaryRef.current.length > 0) {
          await linter.importWords(dictionaryRef.current);
        }
        if (cancelled) {
          void linter.dispose().catch(() => undefined);
          return;
        }
        activeLinter = linter;
        linterRef.current = linter;
        setEngineState("ready");
      } catch (error) {
        if (cancelled) return;
        console.error("Hone: proofreader failed to load.", error);
        setEngineError(error instanceof Error ? error.message : "The proofreading engine could not start.");
        setEngineState("error");
      }
    };

    void start();

    return () => {
      cancelled = true;
      linterRef.current = null;
      if (activeLinter) void activeLinter.dispose().catch(() => undefined);
    };
  }, [dialect, retryToken]);

  const lint = useCallback(async (text: string): Promise<HarperConversion> => {
    const linter = linterRef.current;
    if (!linter) throw new Error("The proofreader is not ready yet.");
    const lints = await linter.lint(text, { language: "plaintext" });
    return harperLintsToIssues(lints);
  }, []);

  const ignore = useCallback(async (text: string, rawLint: Lint): Promise<void> => {
    const linter = linterRef.current;
    if (!linter) return;
    await linter.ignoreLint(text, rawLint);
  }, []);

  const addWords = useCallback(async (words: string[]): Promise<void> => {
    const linter = linterRef.current;
    if (!linter) return;
    await linter.importWords(words);
  }, []);

  const clearWords = useCallback(async (): Promise<void> => {
    const linter = linterRef.current;
    if (!linter) return;
    await linter.clearWords();
  }, []);

  const retry = useCallback(() => setRetryToken((token) => token + 1), []);

  return { engineState, engineError, retry, lint, ignore, addWords, clearWords };
}
