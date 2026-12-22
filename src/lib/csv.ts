export type CsvMode = "vehicles" | "expenses";
export type CsvMapping = Record<string, string>;
export const csvFields = {
    vehicles: { name: "Vehicle name *", type: "Vehicle type", manufacturer: "Manufacturer", model: "Model", year: "Manufacturing year", registration: "Registration number", registrationDate: "Registration date", purchaseDate: "Purchase date", purchasePrice: "Purchase price", fuelType: "Fuel / powertrain", engineCc: "Engine capacity (cc)", odometer: "Current odometer *", baselineDate: "Tracking baseline date *", notes: "Notes" },
    expenses: { vehicle: "Vehicle name, registration or ID *", title: "Expense title *", category: "Category name *", group: "Category group", amount: "Amount", date: "Date *", odometer: "Odometer", paymentMethod: "Payment method", description: "Description", fuelType: "Fuel type", quantity: "Fuel / energy quantity", unit: "Quantity unit", unitPrice: "Price per unit", full: "Full tank (yes/no)", valid: "History complete (yes/no)", station: "Fuel station", workshop: "Workshop", parts: "Parts replaced" },
} as const;
export function parseCsv(source: string, delimiter = ",") {
    if (![",", ";", "\t"].includes(delimiter))
        throw new Error("Choose comma, semicolon or tab delimiters.");
    if (source.length > 1048576 || source.includes("\0"))
        throw new Error("Use a UTF-8 CSV file under 1 MiB.");
    const text = source.replace(/^\uFEFF/, "");
    const rows: string[][] = [];
    let row: string[] = [];
    let field = "";
    let quoted = false;
    let closed = false;
    const cell = () => { row.push(field); field = ""; closed = false; };
    const record = () => { cell(); if (row.some(v => v.trim() !== ""))
        rows.push(row); row = []; if (rows.length > 1001)
        throw new Error("Import at most 1,000 data rows at a time."); };
    for (let i = 0; i < text.length; i++) {
        const ch = text[i]!;
        if (quoted) {
            if (ch === '"') {
                if (text[i + 1] === '"') {
                    field += '"';
                    i++;
                }
                else {
                    quoted = false;
                    closed = true;
                }
            }
            else
                field += ch;
            continue;
        }
        if (ch === delimiter) {
            cell();
            continue;
        }
        if (ch === "\n" || ch === "\r") {
            if (ch === "\r" && text[i + 1] === "\n")
                i++;
            record();
            continue;
        }
        if (closed) {
            if (ch === " " || ch === "\t")
                continue;
            throw new Error("Unexpected text after a closing CSV quote.");
        }
        if (ch === '"') {
            if (field)
                throw new Error("Quote fields containing quotes, commas or newlines.");
            quoted = true;
            continue;
        }
        field += ch;
    }
    if (quoted)
        throw new Error("A quoted CSV field was not closed.");
    if (field || row.length || closed)
        record();
    const headers = rows.shift()?.map(s => s.trim()) ?? [];
    if (!headers.length || headers.some(h => !h) || new Set(headers.map(h => h.toLowerCase())).size !== headers.length)
        throw new Error("CSV headers must be non-empty and unique.");
    if (headers.length > 50)
        throw new Error("Use no more than 50 columns.");
    if (rows.some(r => r.length !== headers.length))
        throw new Error("Every CSV row must have the same number of columns as the header.");
    if (!rows.length)
        throw new Error("The file has no data rows.");
    return { headers, rows };
}
const aliases: Record<string, string[]> = { paymentMethod: ["paymentmethod", "payment"], year: ["year", "manufacturingyear"], engineCc: ["enginecc", "enginecapacitycc"], name: ["name", "vehiclename", "vehicle"], type: ["type", "vehicletype"], registration: ["registration", "registrationnumber", "registrationno"], odometer: ["odometer", "odometerm", "currentodometer", "currentodometerkm"], baselineDate: ["baselinedate", "trackingbaselinedate", "trackingstartedon"], title: ["title", "expense", "expensetitle"], vehicle: ["vehicle", "vehiclename", "vehicleid", "registration"], date: ["date", "occurredon", "expensedate"], category: ["category", "categoryname"], group: ["group", "categorygroup"], unit: ["unit", "quantityunit"], quantity: ["quantity", "fuelquantity"], unitPrice: ["unitprice", "priceperunit"], full: ["fulltank", "full"], valid: ["historycomplete", "valid"], station: ["station", "fuelstation"], parts: ["parts", "partsreplaced"], fuelType: ["fueltype", "fuelenergy", "fuelpowertrain"] };
export function autoMapping(headers: string[], mode: CsvMode): CsvMapping {
    const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/(?:bdt|usd|eur|gbp|inr|jpy|kwd)$/, "");
    return Object.fromEntries(Object.keys(csvFields[mode]).map(field => [field, headers.find(header => (aliases[field] ?? [field.toLowerCase()]).includes(key(header))) ?? ""]));
}
