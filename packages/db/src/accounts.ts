/**
 * One database per person. The owner lives in the main database; everybody else gets a fresh copy of an
 * empty, fully migrated template. Separate databases mean a forgotten filter in some query can never
 * show one person another person's data, and deleting an account is deleting its database.
 */
export function databaseNameOf(connectionString: string): string {
  return decodeURIComponent(new URL(connectionString).pathname.replace(/^\//, ""));
}

export function templateDatabaseName(connectionString: string): string {
  return `${databaseNameOf(connectionString)}_template`;
}

/** `<main>_u_<32 hex>`: always generated here, never from anything a person typed. */
export function accountDatabaseName(connectionString: string, accountId: string): string {
  return `${databaseNameOf(connectionString)}_u_${accountId.replace(/-/g, "").toLowerCase()}`;
}

/** Is this one of ours to create or drop? Guards every statement that takes a database name. */
export function isAccountDatabase(connectionString: string, name: string): boolean {
  const prefix = `${databaseNameOf(connectionString)}_u_`;
  return name.startsWith(prefix) && /^[0-9a-f]{32}$/.test(name.slice(prefix.length));
}

export function urlForDatabase(connectionString: string, name: string): string {
  const url = new URL(connectionString);
  url.pathname = `/${encodeURIComponent(name)}`;
  return url.toString();
}
