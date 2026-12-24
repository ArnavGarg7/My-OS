import { describe, expect, it } from "vitest";
import { accountDatabaseName, isAccountDatabase, urlForDatabase } from "@myos/db";

const url = "postgres://u:p@host:5432/myos";
const name = accountDatabaseName(url, "3F2504E0-4F89-41D3-9A0C-0305E82C3301");

describe("account databases", () => {
  it("are named from the id alone", () => {
    expect(name).toBe("myos_u_3f2504e04f8941d39a0c0305e82c3301");
    expect(urlForDatabase(url, name)).toBe(`postgres://u:p@host:5432/${name}`);
  });

  it("the main database and the template are never treated as an account's", () => {
    expect(isAccountDatabase(url, name)).toBe(true);
    for (const other of ["myos", "myos_template", "postgres", "myos_u_", `${name}x`, `x${name}`]) {
      expect(isAccountDatabase(url, other)).toBe(false);
    }
  });
});
