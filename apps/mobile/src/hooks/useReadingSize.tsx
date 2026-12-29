import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { readReadingSize, writeReadingSize } from "../lib/reading-size-storage";
import type { ReadingSize } from "../theme/ThemeProvider";

type Ctx = {
  readingSize: ReadingSize;
  setReadingSize: (next: ReadingSize) => void;
};

const ReadingSizeContext = createContext<Ctx | null>(null);

export function ReadingSizeProvider({ children }: { children: ReactNode }) {
  const [readingSize, setReadingSizeState] = useState<ReadingSize>("normal");

  useEffect(() => {
    let alive = true;
    void readReadingSize().then((value) => {
      if (alive) setReadingSizeState(value);
    });
    return () => {
      alive = false;
    };
  }, []);

  const setReadingSize = useCallback((next: ReadingSize) => {
    setReadingSizeState(next);
    void writeReadingSize(next);
  }, []);

  return (
    <ReadingSizeContext.Provider value={{ readingSize, setReadingSize }}>
      {children}
    </ReadingSizeContext.Provider>
  );
}

export function useReadingSize(): Ctx {
  const ctx = useContext(ReadingSizeContext);
  if (!ctx) throw new Error("useReadingSize requires ReadingSizeProvider");
  return ctx;
}
