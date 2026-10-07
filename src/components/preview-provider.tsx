"use client";
import {
  createContext,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { Data } from "@/lib/domain";

export const PreviewContext = createContext<{
  data: Data;
  setData: Dispatch<SetStateAction<Data>>;
} | null>(null);

export default function PreviewProvider({
  initial,
  children,
}: {
  initial: Data;
  children: React.ReactNode;
}) {
  const [data, setData] = useState(initial);
  return (
    <PreviewContext.Provider value={{ data, setData }}>
      {children}
    </PreviewContext.Provider>
  );
}
