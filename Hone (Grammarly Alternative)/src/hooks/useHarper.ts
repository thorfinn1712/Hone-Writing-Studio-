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

interface PreparedEngine {
  url: string;
  revoke: () => void;
}

/**
 * The proofreading engine ships gzip-compressed to keep the static site small.
 * Fetch it, unpack it in the browser, and hand Harper a blob URL for the raw
 * WebAssembly module. Everything happens on this device.
 */
async function prepareEngineUrl(): Promise<PreparedEngine> {
  const base = import.meta.env.BASE_URL || "/";
  const compressedUrl = new URL(`${base}vendor/harper_wasm_slim_bg.wasm.gz`, window.location.href).href;

  const response = await fetch(compressedUrl);
  if (!response.ok) {
    throw new Error(`The proofreading engine file could not be loaded (HTTP ${response.status}).`);
  }

  // Some hosts (Vite's dev server, GitHub Pages for .gz files) send the file
  // with `Content-Encoding: gzip`, so the browser has already decompressed it
  // and the bytes arrive as raw WebAssembly. Others deliver the gzip file
  // untouched, which we unpack here. Sniff the gzip magic number to handle both.
  const received = new Uint8Array(await response.arrayBuffer());
  const isGzip = received.byteLength >= 2 && received[0] === 0x1f && received[1] === 0x8b;

  let bytes: ArrayBuffer;
  if (isGzip) {
    if (typeof DecompressionStream === "undefined") {
      throw new Error(
        "This browser cannot unpack the proofreading engine. Update to a recent version of Chrome, Edge, Firefox, or Safari.",
      );
    }
    const stream = new Blob([received]).stream().pipeThrough(new DecompressionStream("gzip"));
    bytes = await new Response(stream).arrayBuffer();
  } else {
    bytes = received.buffer.slice(received.byteOffset, received.byteOffset + received.byteLength) as ArrayBuffer;
  }

  if (bytes.byteLength < 1_000_000) {
    throw new Error("The proofreading engine file looks incomplete. Reload to try again.");
  }

  const url = URL.createObjectURL(new Blob([bytes], { type: "application/wasm" }));
  return { url, revoke: () => URL.revokeObjectURL(url) };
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
    let prepared: PreparedEngine | null = null;

    const releasePrepared = () => {
      prepared?.revoke();
      prepared = null;
    };

    setEngineState("loading");
    setEngineError(null);

    const start = async () => {
      try {
        prepared = await prepareEngineUrl();
        if (cancelled) {
          releasePrepared();
          return;
        }

        const binary = createBinaryModuleFromUrl(prepared.url, "slim");
        let linter: Linter;
        try {
          const workerLinter = new WorkerLinter({ binary, dialect: DIALECTS[dialect] });
          await workerLinter.setup();
          linter = workerLinter;
        } catch (workerError) {
          console.warn("Hone: worker proofreader unavailable, falling back to the main thread.", workerError);
          if (cancelled) return;
          const localLinter = new LocalLinter({
            binary: createBinaryModuleFromUrl(prepared.url, "slim"),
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
          releasePrepared();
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
      if (activeLinter) {
        const linter = activeLinter;
        const owned = prepared;
        prepared = null;
        void linter
          .dispose()
          .catch(() => undefined)
          .finally(() => owned?.revoke());
      } else {
        releasePrepared();
      }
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
