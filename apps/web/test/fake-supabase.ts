import { vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { VAULT_AAD, encodeSealed } from '../src/vault/codec';
import { encrypt } from '../src/vault/crypto';
import { deviceKey } from '../src/vault/idb';
import type { Vault } from '../src/vault/vault';

/**
 * PostgREST, in as much detail as the sync layer can tell apart.
 *
 * The one behaviour that matters is compare-and-set: an `update` whose
 * `.eq('version', n)` does not match the stored row returns an empty array
 * rather than an error, which is what the database does and what the merge
 * path hangs from. `scripts/rls_check.py` proves the same thing against real
 * Postgres with the policies on; this fake is here so the client half can be
 * tested without one.
 */

export interface Row {
  user_id: string;
  ciphertext: string;
  iv: string;
  version: number;
  wrapped_dek: string;
  kdf_salt: string;
}

export interface FakeServer {
  client: SupabaseClient;
  row: Row | null;
  consents: Record<string, unknown>[];
  calls: string[];
  rpcCalls: string[];
  otpCalls: string[];
  /** Every request errors: the offline path. */
  fail: boolean;
  /** `updateUser({email})` answers "that address is taken", so the upgrade becomes a sign-in. */
  emailExists: boolean;
  signIn(user: { anonymous: boolean; email?: string }): void;
  seedRow(row: Partial<Row>): void;
  seedEncrypted(vault: Vault, version: number): Promise<void>;
}

const USER_ID = '00000000-0000-0000-0000-0000000000a1';

export function fakeSupabase(): FakeServer {
  const server = {
    row: null,
    consents: [],
    calls: [],
    rpcCalls: [],
    otpCalls: [],
    fail: false,
    emailExists: false,
  } as unknown as FakeServer;

  let session: { user: { id: string; is_anonymous: boolean; email: string | null }; access_token: string } | null = null;

  server.signIn = ({ anonymous, email }) => {
    session = { user: { id: USER_ID, is_anonymous: anonymous, email: email ?? null }, access_token: 'test-token' };
  };
  server.seedRow = (row) => {
    server.row = { user_id: USER_ID, ciphertext: '', iv: '', version: 1, wrapped_dek: '', kdf_salt: '', ...row };
  };
  server.seedEncrypted = async (vault, version) => {
    const sealed = encodeSealed(await encrypt(await deviceKey(), VAULT_AAD, vault));
    server.seedRow({ ...sealed, version });
  };

  // Signed in as an upgraded user unless a test says otherwise.
  server.signIn({ anonymous: false, email: 'him@lei.test' });

  const fail = () => ({ data: null, error: { message: 'offline' } });

  const from = (table: string) => {
    server.calls.push(table);
    if (table === 'consents') {
      return {
        upsert: (rows: Record<string, unknown>[]) => {
          if (server.fail) return Promise.resolve({ error: { message: 'offline' } });
          for (const row of rows) {
            const seen = server.consents.some((c) => c['kind'] === row['kind'] && c['text_version'] === row['text_version']);
            if (!seen) server.consents.push(row);
          }
          return Promise.resolve({ error: null });
        },
      };
    }
    // vault
    return {
      select: () => ({
        maybeSingle: () => Promise.resolve(server.fail ? fail() : { data: server.row, error: null }),
      }),
      insert: (values: Partial<Row>) => ({
        select: () => ({
          single: () => {
            if (server.fail) return Promise.resolve(fail());
            server.seedRow({ ...values, version: 1 });
            return Promise.resolve({ data: { version: 1 }, error: null });
          },
        }),
      }),
      update: (values: Partial<Row> & { version: number }) => {
        const eqs: Record<string, unknown> = {};
        const chain = {
          eq: (column: string, value: unknown) => {
            eqs[column] = value;
            return chain;
          },
          // The compare-and-set: a stale `version` matches no row, so the
          // update writes nothing and reports it as zero rows, not an error.
          select: () => {
            if (server.fail) return Promise.resolve({ data: null, error: { message: 'offline' } });
            const current = server.row;
            if (!current || current.version !== eqs['version'] || current.user_id !== eqs['user_id']) {
              return Promise.resolve({ data: [], error: null });
            }
            server.row = { ...current, ...values };
            return Promise.resolve({ data: [{ version: values.version }], error: null });
          },
        };
        return chain;
      },
    };
  };

  const auth = {
    getSession: () => Promise.resolve({ data: { session }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    signInAnonymously: () => {
      server.signIn({ anonymous: true });
      return Promise.resolve({ data: { session }, error: null });
    },
    updateUser: ({ email }: { email: string }) => {
      if (server.emailExists) return Promise.resolve({ data: { user: null }, error: { code: 'email_exists', message: 'email exists' } });
      return Promise.resolve({ data: { user: { id: USER_ID, is_anonymous: true, email: null } }, error: null });
    },
    signInWithOtp: ({ email }: { email: string }) => {
      server.otpCalls.push(email);
      return Promise.resolve({ data: {}, error: null });
    },
    verifyOtp: ({ email }: { email: string }) => {
      server.signIn({ anonymous: false, email });
      return Promise.resolve({ data: { session }, error: null });
    },
    linkIdentity: () => Promise.resolve({ data: {}, error: null }),
    signOut: () => {
      session = null;
      return Promise.resolve({ error: null });
    },
  };

  server.client = {
    from: vi.fn(from),
    auth,
    rpc: vi.fn((name: string) => {
      server.rpcCalls.push(name);
      return Promise.resolve({ data: null, error: null });
    }),
  } as unknown as SupabaseClient;

  return server;
}
