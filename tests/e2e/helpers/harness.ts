import { test as base, expect, type BrowserContext, type Page } from '@playwright/test';
import type { NaizoDatabase } from '../../../src/index';
import { findNaizoDbSpan, parseDbFromHtml, replaceDbInHtml, reverseSortJsonKeys } from './html-db';
import { startStaticServer, type StaticTestServer } from './static-server';

export const SAVE_SHORTCUT = process.platform === 'darwin' ? 'Meta+s' : 'Control+s';

export interface OpfsPickerCall {
  suggestedName: string | null;
  pickedFileName: string;
}

export interface OpfsHarnessOptions {
  targetFileName?: string;
  permSim?: boolean;
  initialPerm?: PermissionState;
  requestPermResult?: PermissionState;
  delayBootQueryPermMs?: number;
}

export interface PageErrorMonitor {
  readonly pageErrors: string[];
  readonly consoleErrors: string[];
  readonly consoleWarnings: string[];
  assertClean(): void;
}

interface WindowWithE2E extends Window {
  __naizoE2E?: {
    targetFileName: string | null;
    pickerCalls: OpfsPickerCall[];
    permSim: boolean;
    permState: PermissionState;
    requestPermResult: PermissionState;
    delayBootQueryPermMs: number;
    getFileCount: number;
    holdGetFile: boolean;
    getFileWaiters: Array<() => void>;
    holdClose: boolean;
    closeWaiters: Array<() => void>;
    inFlightCloseCount: number;
  };
}

export function attachErrorMonitor(page: Page): PageErrorMonitor {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const consoleWarnings: string[] = [];

  page.on('pageerror', (err) => {
    pageErrors.push(`${err.name}: ${err.message}`);
  });
  page.on('console', (msg) => {
    const type = msg.type();
    if (type === 'error') {
      consoleErrors.push(msg.text());
    } else if (type === 'warning') {
      consoleWarnings.push(msg.text());
    }
  });

  return {
    pageErrors,
    consoleErrors,
    consoleWarnings,
    assertClean() {
      expect(pageErrors, 'Expected zero uncaught pageerror exceptions').toEqual([]);
      expect(consoleErrors, 'Expected zero console.error messages').toEqual([]);
      expect(consoleWarnings, 'Expected zero console.warn messages').toEqual([]);
    },
  };
}

export async function waitForNaizoReady(page: Page): Promise<void> {
  await page.waitForFunction(() => Boolean(window.Naizo));
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        window.Naizo.ready(() => resolve());
      }),
  );
}

export async function installOpfsPicker(
  target: Page | BrowserContext,
  options: OpfsHarnessOptions = {},
): Promise<void> {
  await target.addInitScript((opts: OpfsHarnessOptions) => {
    const win = window as unknown as WindowWithE2E;
    const state = {
      targetFileName: opts.targetFileName ?? null,
      pickerCalls: [] as OpfsPickerCall[],
      permSim: Boolean(opts.permSim),
      permState: (opts.initialPerm ?? 'granted') as PermissionState,
      requestPermResult: (opts.requestPermResult ?? 'granted') as PermissionState,
      delayBootQueryPermMs: opts.delayBootQueryPermMs ?? 0,
      getFileCount: 0,
      holdGetFile: false,
      getFileWaiters: [] as Array<() => void>,
      holdClose: false,
      closeWaiters: [] as Array<() => void>,
      inFlightCloseCount: 0,
    };
    win.__naizoE2E = state;

    const proxyToRaw = new WeakMap<object, FileSystemFileHandle>();

    if (typeof IDBObjectStore !== 'undefined') {
      const origPut = Reflect.get(IDBObjectStore.prototype, 'put') as (
        this: IDBObjectStore,
        value: unknown,
        key?: IDBValidKey,
      ) => IDBRequest<IDBValidKey>;
      IDBObjectStore.prototype.put = function patchedPut(
        this: IDBObjectStore,
        value: unknown,
        key?: IDBValidKey,
      ): IDBRequest<IDBValidKey> {
        const unwrapped =
          value !== null && typeof value === 'object' && proxyToRaw.has(value)
            ? proxyToRaw.get(value)
            : value;
        return key !== undefined
          ? origPut.call(this, unwrapped, key)
          : origPut.call(this, unwrapped);
      };
    }

    const HandleProto =
      typeof FileSystemFileHandle !== 'undefined'
        ? (FileSystemFileHandle.prototype as FileSystemFileHandle & {
            queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<PermissionState>;
            requestPermission?: (desc?: {
              mode?: 'read' | 'readwrite';
            }) => Promise<PermissionState>;
          })
        : null;

    if (HandleProto) {
      const origGetFile = Reflect.get(HandleProto, 'getFile') as (
        this: FileSystemFileHandle,
      ) => Promise<File>;
      HandleProto.getFile = async function patchedGetFile(
        this: FileSystemFileHandle,
      ): Promise<File> {
        state.getFileCount += 1;
        if (state.holdGetFile) {
          await new Promise<void>((r) => {
            state.getFileWaiters.push(r);
          });
        }
        return origGetFile.call(this);
      };

      const origCreateWritable = Reflect.get(HandleProto, 'createWritable') as (
        this: FileSystemFileHandle,
        writableOpts?: FileSystemCreateWritableOptions,
      ) => Promise<FileSystemWritableFileStream>;
      HandleProto.createWritable = async function patchedCreateWritable(
        this: FileSystemFileHandle,
        writableOpts?: FileSystemCreateWritableOptions,
      ): Promise<FileSystemWritableFileStream> {
        const stream = await origCreateWritable.call(this, writableOpts);
        const origClose = stream.close.bind(stream);
        stream.close = async (): Promise<void> => {
          state.inFlightCloseCount += 1;
          try {
            if (state.holdClose) {
              await new Promise<void>((r) => {
                state.closeWaiters.push(r);
              });
            }
            await origClose();
          } finally {
            state.inFlightCloseCount = Math.max(0, state.inFlightCloseCount - 1);
          }
        };
        return stream;
      };

      const origQueryPerm = HandleProto.queryPermission;
      if (typeof origQueryPerm === 'function') {
        HandleProto.queryPermission = async function patchedQueryPerm(
          this: FileSystemFileHandle,
          desc?: { mode?: 'read' | 'readwrite' },
        ): Promise<PermissionState> {
          if (state.delayBootQueryPermMs > 0) {
            const delay = state.delayBootQueryPermMs;
            state.delayBootQueryPermMs = 0;
            await new Promise<void>((r) => setTimeout(r, delay));
          }
          if (state.permSim) {
            return state.permState;
          }
          return origQueryPerm.call(this, desc);
        };
      }

      const origRequestPerm = HandleProto.requestPermission;
      if (typeof origRequestPerm === 'function') {
        HandleProto.requestPermission = async function patchedRequestPerm(
          this: FileSystemFileHandle,
          desc?: { mode?: 'read' | 'readwrite' },
        ): Promise<PermissionState> {
          if (state.permSim) {
            state.permState = state.requestPermResult;
            return state.permState;
          }
          return origRequestPerm.call(this, desc);
        };
      }
    }

    const wrapWithPermProxy = (realHandle: FileSystemFileHandle): FileSystemFileHandle => {
      const proxy = new Proxy(realHandle, {
        get(targetObj, prop) {
          if (prop === 'queryPermission') {
            return async () => state.permState;
          }
          if (prop === 'requestPermission') {
            return async () => {
              state.permState = state.requestPermResult;
              return state.permState;
            };
          }
          const val = Reflect.get(targetObj, prop, targetObj) as unknown;
          return typeof val === 'function'
            ? (val as (...args: unknown[]) => unknown).bind(targetObj)
            : val;
        },
      });
      proxyToRaw.set(proxy, realHandle);
      return proxy;
    };

    const pickerFn = async (pickerOpts?: Record<string, unknown>) => {
      const suggestedName =
        typeof pickerOpts?.suggestedName === 'string' ? pickerOpts.suggestedName : null;
      const pickedFileName = state.targetFileName ?? suggestedName ?? 'index.html';
      state.pickerCalls.push({ suggestedName, pickedFileName });
      const opfsRoot = await navigator.storage.getDirectory();
      const realHandle = await opfsRoot.getFileHandle(pickedFileName, { create: true });
      return state.permSim ? wrapWithPermProxy(realHandle) : realHandle;
    };

    Object.defineProperty(window, 'showSaveFilePicker', {
      value: pickerFn,
      configurable: true,
      writable: true,
    });
  }, options);
}

export async function setPickerTargetFile(page: Page, fileName: string | null): Promise<void> {
  await page.evaluate((nextName: string | null) => {
    const win = window as unknown as WindowWithE2E;
    if (win.__naizoE2E) {
      win.__naizoE2E.targetFileName = nextName;
    }
  }, fileName);
}

export async function getPickerCalls(page: Page): Promise<OpfsPickerCall[]> {
  return page.evaluate(() => {
    const win = window as unknown as WindowWithE2E;
    return win.__naizoE2E?.pickerCalls ?? [];
  });
}

export async function setPermSimState(
  page: Page,
  updates: { permSim?: boolean; permState?: PermissionState; requestPermResult?: PermissionState },
): Promise<void> {
  await page.evaluate((u) => {
    const win = window as unknown as WindowWithE2E;
    if (!win.__naizoE2E) return;
    if (u.permSim !== undefined) win.__naizoE2E.permSim = u.permSim;
    if (u.permState !== undefined) win.__naizoE2E.permState = u.permState;
    if (u.requestPermResult !== undefined) win.__naizoE2E.requestPermResult = u.requestPermResult;
  }, updates);
}

export async function holdOpfsReads(page: Page): Promise<void> {
  await page.evaluate(() => {
    const win = window as unknown as WindowWithE2E;
    if (win.__naizoE2E) {
      win.__naizoE2E.holdGetFile = true;
    }
  });
}

export async function waitForHeldOpfsRead(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const win = window as unknown as WindowWithE2E;
    return (win.__naizoE2E?.getFileWaiters.length ?? 0) > 0;
  });
}

export async function releaseOpfsReads(page: Page): Promise<void> {
  await page.evaluate(() => {
    const win = window as unknown as WindowWithE2E;
    if (!win.__naizoE2E) return;
    win.__naizoE2E.holdGetFile = false;
    const waiters = win.__naizoE2E.getFileWaiters.splice(0);
    waiters.forEach((fn) => fn());
  });
}

export async function holdOpfsWriteClose(page: Page): Promise<void> {
  await page.evaluate(() => {
    const win = window as unknown as WindowWithE2E;
    if (win.__naizoE2E) {
      win.__naizoE2E.holdClose = true;
    }
  });
}

export async function waitForHeldOpfsWriteClose(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const win = window as unknown as WindowWithE2E;
    return (win.__naizoE2E?.closeWaiters.length ?? 0) > 0;
  });
}

export async function releaseOpfsWriteClose(page: Page): Promise<void> {
  await page.evaluate(() => {
    const win = window as unknown as WindowWithE2E;
    if (!win.__naizoE2E) return;
    win.__naizoE2E.holdClose = false;
    const waiters = win.__naizoE2E.closeWaiters.splice(0);
    waiters.forEach((fn) => fn());
  });
}

export async function getOpfsGetFileCount(page: Page): Promise<number> {
  return page.evaluate(() => {
    const win = window as unknown as WindowWithE2E;
    return win.__naizoE2E?.getFileCount ?? 0;
  });
}

export interface OpfsAgent {
  readonly page: Page;
  seedFile(fileName: string, content: string | Uint8Array | Buffer): Promise<void>;
  readRaw(fileName: string): Promise<string>;
  readBytes(fileName: string): Promise<number[]>;
  stat(fileName: string): Promise<{ lastModified: number; size: number }>;
  readDb(fileName: string): Promise<NaizoDatabase>;
  patchDb(
    fileName: string,
    mutator: (db: NaizoDatabase) => void | NaizoDatabase,
  ): Promise<NaizoDatabase>;
  patchDbReformatted(
    fileName: string,
    mutator: (db: NaizoDatabase) => void | NaizoDatabase,
  ): Promise<NaizoDatabase>;
  writeRaw(fileName: string, content: string | Uint8Array | Buffer): Promise<void>;
}

export async function createOpfsAgent(
  context: BrowserContext,
  serverOrigin: string,
): Promise<OpfsAgent> {
  const agentPage = await context.newPage();
  await agentPage.goto(`${serverOrigin}/tests/e2e/fixtures/agent.html`);

  async function writeBytesEnsuringMtimeTick(fileName: string, bytes: number[]): Promise<void> {
    await agentPage.evaluate(
      async ({ name, byteArr }) => {
        const root = await navigator.storage.getDirectory();
        const fh = await root.getFileHandle(name, { create: true });
        let prevMtime = 0;
        try {
          prevMtime = (await fh.getFile()).lastModified;
        } catch {
          prevMtime = 0;
        }
        while (Date.now() <= prevMtime) {
          await new Promise<void>((r) => setTimeout(r, 2));
        }
        const writable = await fh.createWritable();
        await writable.write(new Uint8Array(byteArr));
        await writable.close();
      },
      { name: fileName, byteArr: bytes },
    );
  }

  async function seedFile(fileName: string, content: string | Uint8Array | Buffer): Promise<void> {
    const buf = typeof content === 'string' ? Buffer.from(content, 'utf8') : Buffer.from(content);
    await writeBytesEnsuringMtimeTick(fileName, Array.from(buf));
  }

  async function readBytes(fileName: string): Promise<number[]> {
    return agentPage.evaluate(async (name) => {
      const root = await navigator.storage.getDirectory();
      const fh = await root.getFileHandle(name);
      const ab = await (await fh.getFile()).arrayBuffer();
      return Array.from(new Uint8Array(ab));
    }, fileName);
  }

  async function readRaw(fileName: string): Promise<string> {
    const bytes = await readBytes(fileName);
    return new TextDecoder('utf-8', { ignoreBOM: true }).decode(new Uint8Array(bytes));
  }

  async function stat(fileName: string): Promise<{ lastModified: number; size: number }> {
    return agentPage.evaluate(async (name) => {
      const root = await navigator.storage.getDirectory();
      const fh = await root.getFileHandle(name);
      const file = await fh.getFile();
      return { lastModified: file.lastModified, size: file.size };
    }, fileName);
  }

  async function readDb(fileName: string): Promise<NaizoDatabase> {
    const raw = await readRaw(fileName);
    return parseDbFromHtml(raw);
  }

  async function patchDb(
    fileName: string,
    mutator: (db: NaizoDatabase) => void | NaizoDatabase,
  ): Promise<NaizoDatabase> {
    const raw = await readRaw(fileName);
    const current = parseDbFromHtml(raw);
    const maybeReplaced = mutator(current);
    const nextDb = maybeReplaced ?? current;
    const formatted = JSON.stringify(nextDb, null, 2);
    const updatedHtml = replaceDbInHtml(raw, formatted);
    await writeBytesEnsuringMtimeTick(fileName, Array.from(Buffer.from(updatedHtml, 'utf8')));
    return nextDb;
  }

  async function patchDbReformatted(
    fileName: string,
    mutator: (db: NaizoDatabase) => void | NaizoDatabase,
  ): Promise<NaizoDatabase> {
    const raw = await readRaw(fileName);
    const current = parseDbFromHtml(raw);
    const maybeReplaced = mutator(current);
    const nextDb = maybeReplaced ?? current;
    const reordered = reverseSortJsonKeys(nextDb);
    const span = findNaizoDbSpan(raw);
    if (!span) {
      throw new Error(`Missing #naizodb in ${fileName}`);
    }
    const formatted4Space = JSON.stringify(reordered, null, 4).replace(/</g, '\\u003c');
    const updatedHtml = `${raw.slice(0, span.index)}${span.openTag}\n${formatted4Space}\n${span.closeTag}${raw.slice(span.index + span.fullLength)}`;
    await writeBytesEnsuringMtimeTick(fileName, Array.from(Buffer.from(updatedHtml, 'utf8')));
    return nextDb;
  }

  async function writeRaw(fileName: string, content: string | Uint8Array | Buffer): Promise<void> {
    await seedFile(fileName, content);
  }

  return {
    page: agentPage,
    seedFile,
    readRaw,
    readBytes,
    stat,
    readDb,
    patchDb,
    patchDbReformatted,
    writeRaw,
  };
}

interface E2EFixtures {
  server: StaticTestServer;
  agent: OpfsAgent;
}

export const test = base.extend<E2EFixtures>({
  server: async ({ baseURL: _baseURL }, use) => {
    const srv = await startStaticServer();
    try {
      await use(srv);
    } finally {
      await srv.close();
    }
  },
  agent: async ({ context, server }, use) => {
    const ag = await createOpfsAgent(context, server.origin);
    try {
      await use(ag);
    } finally {
      if (!ag.page.isClosed()) {
        await ag.page.close();
      }
    }
  },
});

export { expect };
