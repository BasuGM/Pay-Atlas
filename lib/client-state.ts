"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import type { ZodType } from "zod";
import { compareSchema, configurationUrl, defaultCompare, defaultExplorer, explorerSchema, restoreConfiguration } from "./configuration";
import { buildCategories, type CategoryIndex } from "./dimensions";
import { sitePath } from "./site-path";
import { columnNames, type DatasetFile, type Posting, type PreparedDataset } from "./source";

export type Dataset = PreparedDataset & { categories: CategoryIndex };
let datasetPromise: Promise<Dataset> | undefined;
let cachedDataset: Dataset | undefined;

function loadDataset() {
  if (!datasetPromise) {
    datasetPromise = fetch(sitePath("/data/postings.json"))
      .then(async (response) => {
        if (!response.ok) throw new Error("The dataset is unavailable.");
        const data: DatasetFile = await response.json();
        const rows = data.rows.map((cells) => Object.fromEntries(columnNames.map((column, index) => [column, cells[index]])) as Posting);
        cachedDataset = { ...data, rows, categories: buildCategories(rows) };
        return cachedDataset;
      })
      .catch((error: unknown) => {
        datasetPromise = undefined;
        throw error;
      });
  }
  return datasetPromise;
}

export function useDataset() {
  const [data, setData] = useState(cachedDataset);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let mounted = true;
    loadDataset().then(
      (result) => { if (mounted) setData(result); },
      () => { if (mounted) setFailed(true); },
    );
    return () => { mounted = false; };
  }, [attempt]);

  return { data, failed, retry: () => { setFailed(false); setAttempt((value) => value + 1); } };
}

function configurationStore<T>(schema: ZodType<T>, fallback: T, path: string, storageKey: string) {
  const useStore = create<{ config: T; invalidUrl: boolean }>(() => ({ config: fallback, invalidUrl: false }));

  function read() {
    let local = null;
    try { local = localStorage.getItem(storageKey); } catch {}
    const { state, invalidUrl } = restoreConfiguration(window.location.search, local, schema, fallback);
    useStore.setState({ config: state, invalidUrl });
  }

  function update(config: T) {
    if (!schema.safeParse(config).success) return;
    useStore.setState({ config, invalidUrl: false });
    try { localStorage.setItem(storageKey, JSON.stringify(config)); } catch {}
    window.history.replaceState(null, "", sitePath(configurationUrl(path, config)));
  }

  return function useConfiguration() {
    const { config, invalidUrl } = useStore();
    const [ready, setReady] = useState(false);
    useEffect(() => {
      read();
      setReady(true);
      window.addEventListener("popstate", read);
      return () => window.removeEventListener("popstate", read);
    }, []);
    return { config, invalidUrl, update, ready };
  };
}

export const useExplorer = configurationStore(explorerSchema, defaultExplorer, "/explore/", "payatlas.explorer.v1");
export const useComparison = configurationStore(compareSchema, defaultCompare, "/compare/", "payatlas.compare.v1");
