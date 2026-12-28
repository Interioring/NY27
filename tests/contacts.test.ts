import { describe, expect, it } from "vitest";
import { contactsCsv, NO_NAME_COLUMN, NO_NUMBER, normalizePhone, parseContacts } from "../shared/contacts.ts";

const added = (text: string, cc?: string) => parseContacts(text, cc).filter((c) => c.phone).map((c) => `${c.name} ${c.phone}`);
const problems = (text: string) => parseContacts(text).map((c) => c.problem);

describe("parseContacts", () => {
  it("reads typed lines in either order", () => {
    expect(added("Amma, 98765 43210\n+65 9123 4567, Ravi")).toEqual(["Amma 919876543210", "Ravi 6591234567"]);
  });

  it("uses the name and phone columns of a CSV with a header", () => {
    expect(added("internal,Phone Number,Name\nx,9876543210,Amma")).toEqual(["Amma 919876543210"]);
  });

  it("says why a row is left out, and which row it was", () => {
    const rows = parseContacts("Amma,9876543210\nMum,+91 98765 43210\n\n,9000000001\nRavi,12\nLata,\nSita,9.87E+11");
    expect(rows.map((r) => r.problem)).toEqual([
      "",
      "listed twice",
      "no name",
      `"12" doesn't look like a WhatsApp number`,
      NO_NUMBER,
      `"9.87E+11" was mangled by the spreadsheet (format the column as text)`,
    ]);
    // Row numbers are the spreadsheet's: the blank third row counts.
    expect(rows.map((r) => r.row)).toEqual([1, 2, 4, 5, 6, 7]);
    expect(rows[2]).toMatchObject({ name: "", written: "9000000001" });
    expect(parseContacts("Name,Phone\nAmma,9876543210")[0]!.row).toBe(2);
  });

  it.each(["Customer Name", "customer_name", "CustomerName", "Client", "Guest name", "Contact Person", "Name of the client", "Party Name", "Full Name", "FirstName", "Names", "Homeowners"])(
    "knows %s as the name, past a serial number and a city",
    (title) => {
      expect(added(`S.No,City,${title},Phone\n1,Hyderabad,Ravi,9876543210\n2,Pune,,9123456789`)).toEqual(["Ravi 919876543210"]);
    },
  );

  it.each(["Mobile No.", "Mob No", "WhatsApp No", "whatsapp_number", "WhatsAppNumber", "Contact Number", "Ph. No", "Cell", "Customer Mobile", "Phone 1 - Value", "Contact"])("knows %s as the number", (title) => {
    expect(added(`S.No,Customer Name,Order ID,${title}\n1,Ravi,4000000001,9876543210`)).toEqual(["Ravi 919876543210"]);
  });

  it("takes the person before their company, and the company when that's all there is", () => {
    expect(added("Company Name,Contact Person,Phone\nApex Studio,Ravi,9876543210")).toEqual(["Ravi 919876543210"]);
    expect(added("Company Name,City,Phone\nApex Studio,Pune,9876543210")).toEqual(["Apex Studio 919876543210"]);
  });

  it("reads names under Contact when the numbers are elsewhere", () => {
    expect(added("Contact,Phone\nRavi,9876543210")).toEqual(["Ravi 919876543210"]);
  });

  it("reads Google's contacts export", () => {
    const text = "First Name,Middle Name,Last Name,Phonetic First Name,Organization Name,Phone 1 - Label,Phone 1 - Value\nRavi,,Kumar,,Apex,Mobile,+91 98765 43210";
    expect(added(text)).toEqual(["Ravi 919876543210"]);
  });

  it("never makes a name of a serial number, a city or a phone number", () => {
    expect(added("Name,City,Phone\n,Hyderabad,9876543210\n12,Pune,9123456789\n9000000001,Delhi,9000000001")).toEqual([]);
    expect(added("1,Ravi,9876543210\n2,,9123456789")).toEqual(["Ravi 919876543210"]);
  });

  it("asks which column holds the names instead of guessing", () => {
    expect(problems("S.No,City,Phone\n1,Hyderabad,9876543210")).toEqual([NO_NAME_COLUMN]);
    expect(problems("Hyderabad,Ravi,9876543210\nPune,Sita,9123456789")).toEqual([NO_NAME_COLUMN, NO_NAME_COLUMN]);
    // A note beside one person is not a second column.
    expect(added("Ravi,9876543210\nSita,9123456789,call later\nLata,9000000001")).toHaveLength(3);
  });

  it("never takes another number for a phone", () => {
    expect(problems("Name,Order ID,Phone\nRavi,4000000001,")).toEqual([NO_NUMBER]);
    expect(problems("Name,Order ID,Reach\nRavi,4000000001,9876543210")).toEqual([NO_NUMBER]);
    expect(added("Name,Reach\nRavi,9876543210")).toEqual(["Ravi 919876543210"]);
    expect(added("Ravi,28-12-2026,9876543210")).toEqual(["Ravi 919876543210"]);
  });
});

describe("normalizePhone", () => {
  // All but the first few of these used to get 91 in front: somebody else's number, in India.
  it.each([
    "+65 9123 4567",
    "0065 9123 4567",
    "+65-9123-4567",
    "\u202A+65 9123 4567\u202C",
    "\u200E+65 9123 4567",
    "\u200B+65 9123 4567",
    "\uFF0B65 9123 4567",
    "'+65 9123 4567",
    "’+65 9123 4567",
    "(+65) 9123 4567",
    "(0065) 9123 4567",
    "tel:+6591234567",
    "WhatsApp: +65 9123 4567",
  ])("keeps a foreign number's own code: %j", (written) => {
    expect(normalizePhone(written)).toEqual({ phone: "6591234567", problem: "" });
  });

  it.each(["98765 43210", "098765 43210", "91 98765 43210", "+91 98765 43210", "0091 98765 43210", "(+91) 98765-43210", "'98765 43210", "\u202A98765 43210\u202C"])("still reads an Indian number: %j", (written) => {
    expect(normalizePhone(written)).toEqual({ phone: "919876543210", problem: "" });
  });

  it("gives a number without a code of its own the one that was chosen", () => {
    expect(normalizePhone("07911 123456", "44").phone).toBe("447911123456");
    expect(normalizePhone("\u202A+65 9123 4567", "44").phone).toBe("6591234567");
  });

  it.each(["1. +65 9123 4567", "Phone 2: +65 9123 4567", "98765 43210 / +65 9123 4567", "12345\n+65 9123 4567"])("refuses a cell that could be read two ways: %j", (written) => {
    const { phone, problem } = normalizePhone(written);
    expect(phone).toBe("");
    expect(problem).toContain("doesn't look like a WhatsApp number");
  });

  it("reads them the same in a list, with headings or without", () => {
    const lines = "Lim,\u202A+65 9123 4567\u202C\nTan,(+65) 9876 5432\nAmma,'98765 43210";
    const right = ["Lim 6591234567", "Tan 6598765432", "Amma 919876543210"];
    expect(added(lines)).toEqual(right);
    expect(added(`Name,Phone\n${lines}`)).toEqual(right);
  });
});

describe("contactsCsv", () => {
  it("is read back as the same people, whatever their names and countries", () => {
    const people = [
      { name: "Amma", phone: "919876543210" },
      { name: 'Ravi, "Bunny"', phone: "6591234567" },
      { name: "అమ్మ", phone: "14155550123" },
      { name: "Phone", phone: "4512345678" },
    ];
    const csv = contactsCsv(people);
    expect(parseContacts(csv, "1").map(({ name, phone }) => ({ name, phone }))).toEqual(people);
    expect(csv).toContain("Amma,+91 9876543210");
  });
});
