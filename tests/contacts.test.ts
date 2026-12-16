import { describe, expect, it } from "vitest";
import { parseContacts } from "../shared/contacts.ts";

describe("parseContacts", () => {
  it("reads typed lines in either order", () => {
    expect(parseContacts("Amma, 98765 43210\n+65 9123 4567, Ravi")).toEqual([
      { name: "Amma", phone: "919876543210", problem: "" },
      { name: "Ravi", phone: "6591234567", problem: "" },
    ]);
  });

  it("uses the name and phone columns of a CSV with a header", () => {
    expect(parseContacts("internal,Phone Number,Name\nx,9876543210,Amma")).toEqual([{ name: "Amma", phone: "919876543210", problem: "" }]);
  });

  it("says why a row is left out", () => {
    const rows = parseContacts("Amma,9876543210\nMum,+91 98765 43210\n,9000000001\nRavi,12\nSita,9.87E+11");
    expect(rows.map((r) => r.problem.split(" ")[0])).toEqual(["", "listed", "no", "no", '"9.87E+11"']);
    expect(rows.filter((r) => r.phone)).toHaveLength(1);
  });
});
