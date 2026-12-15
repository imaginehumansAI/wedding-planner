// Local stand-in for the Supabase Data API, used only by the end-to-end check (npm run e2e).
import http from "node:http";
const db = {
  settings: [{ id: 1, title: "Malithi & Timal", bride: "Malithi", groom: "Timal", wedding_date: "2027-11-20", venue: "Yarra Valley Estate", currency: "A$", budget: 45000, categories: ["Venue","Catering","Photography","Flowers & Decoration","Dress and Attire - Bride","Suit - Groom","Others"], meals: ["Fish","Chicken","Beef","Vegetarian"], diets: ["None","Gluten Free","Nuts Free","Vegetarian","No Dairy"] }],
  seating_tables: [1,2,3,4].map((i) => ({ id: "t" + i, name: i === 1 ? "Family table" : "Table " + i, capacity: 8, sort_order: i, notes: "", created_at: "2026-12-01" })),
  guests: [
    ["Priya Perera","Bride","Yes",0,"t1","Fish","None","Malithi's aunt"],["Sunil and Kamala Perera","Bride","Yes",2,"t1","Chicken","Gluten Free","Malithi's parents"],
    ["Sam and Jo Lee","Groom","Yes",1,"t2","Beef","None","Uni friends"],["Alex Brown","Both","No",0,"t2","","",""],["Nimal Silva","Bride","",0,null,"Vegetarian","Vegetarian",""],
    ["Ruwan Fernando","Groom","Yes",0,null,"Fish","Nuts Free","Work friend"],["Emma Wilson","Both","",0,null,"","",""],
  ].map(([name, side, rsvp, children, table_id, meal, diet, notes], i) => ({ id: "g" + i, name, group_name: notes, side, rsvp, children, table_id, meal, diet, notes, email: "", phone: "", address: "", state: "", country: "Australia", zip: "", save_the_date: i < 4, invite_sent: i < 3, created_at: "2026-12-01" })),
  expenses: [
    { id: "x1", description: "Venue hire", category: "Venue", planned: 15000, actual: 16200, paid: 5000, vendor: "Yarra Valley Estate", due: "2027-06-01", phone: "", address: "", notes: "", created_at: "2026-12-01" },
    { id: "x2", description: "Photographer", category: "Photography", planned: 4500, actual: 4200, paid: 1000, vendor: "Lens & Light", due: null, phone: "", address: "", notes: "", created_at: "2026-12-02" },
    { id: "x3", description: "Flowers", category: "Flowers & Decoration", planned: 3000, actual: null, paid: null, vendor: "", due: null, phone: "", address: "", notes: "", created_at: "2026-12-03" },
  ],
  tasks: [
    { id: "k1", text: "Book the venue", phase: "p24", due: null, done: true, owner: "", created_at: "2026-12-01" },
    { id: "k2", text: "Book the photographer", phase: "p10", due: "2027-01-10", done: false, owner: "Both", created_at: "2026-12-01" },
    { id: "k3", text: "Send save-the-dates", phase: "p8", due: "2027-03-20", done: false, owner: "Bride", created_at: "2026-12-01" },
  ],
  events: [{ id: "e1", section: "cer", time: "15:00", event: "Ceremony begins", notes: "Garden lawn", created_at: "2026-12-01" }],
};
let n = 100;
http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  const table = u.pathname.replace("/rest/v1/", "");
  const rows = db[table] ?? (db[table] = []);
  const one = (req.headers.accept || "").includes("vnd.pgrst.object");
  const send = (code, body) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    if (req.method === "GET") {
      let r = rows;
      const id = u.searchParams.get("id");
      if (id?.startsWith("eq.")) r = r.filter((x) => String(x.id) === id.slice(3));
      if (table === "activity") r = [...r].reverse().slice(0, 20);
      return one ? (r[0] ? send(200, r[0]) : send(406, { message: "none" })) : send(200, r);
    }
    if (req.method === "POST") {
      const input = JSON.parse(body || "[]");
      const list = Array.isArray(input) ? input : [input];
      const out = list.map((x) => {
        const row = { ...x, id: x.id ?? String(n++) };
        const i = rows.findIndex((y) => String(y.id) === String(row.id));
        if (i >= 0) rows[i] = { ...rows[i], ...row }; else rows.push({ created_at: new Date().toISOString(), ...row });
        return rows.find((y) => String(y.id) === String(row.id));
      });
      if (table === "settings") Object.assign(db.settings[0], out[0]);
      return send(201, one ? out[0] : out);
    }
    if (req.method === "DELETE") {
      const id = u.searchParams.get("id");
      if (id?.startsWith("eq.")) { const k = id.slice(3); db[table] = rows.filter((x) => String(x.id) !== k); if (table === "seating_tables") db.guests.forEach((g) => { if (g.table_id === k) g.table_id = null; }); }
      return send(204, []);
    }
    send(404, {});
  });
}).listen(54321, () => console.log("mock on 54321"));
