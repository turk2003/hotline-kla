#!/usr/bin/env python3
"""Builds fixtures/nov-2569.json from the user's real November 2569 files.
Contains real names and IDs: output stays in the git-ignored fixtures/ folder.
Usage: PYTHONPATH=<dir with xlrd> python3 scripts/build-golden-fixture.py <folder with the 6 files>
"""
import sys, json, zipfile, glob, os, xml.etree.ElementTree as ET
import xlrd

folder = sys.argv[1]
xls = glob.glob(os.path.join(folder, "4)*.xls"))[0]
docx5 = glob.glob(os.path.join(folder, "5)*.docx"))[0]
docx3 = glob.glob(os.path.join(folder, "3)*.docx"))[0]
b = xlrd.open_workbook(xls)

CURRENT = ["พี่ต้อง", "อัศวิน1", "พี", "ภัทร", "ชีเติ๊ก", "เติ้ล", "กันน"]  # the other sheets are stale copies
days = {}      # iso date -> {place, text, workers[]}
people = []
for name in CURRENT:
    s = b.sheet_by_name(name)
    p = {"name": s.cell_value(5, 6).strip(), "position": s.cell_value(5, 18).strip(),
         "employee_no": str(int(s.cell_value(5, 27))), "claimed_days": s.cell_value(40, 24),
         "claimed_amount": s.cell_value(41, 24)}
    people.append(p)
    for r in range(9, 40):
        serial, flag = s.cell_value(r, 0), str(s.cell_value(r, 24)).strip()
        if not isinstance(serial, float) or flag not in ("/", "-"):
            continue
        y, m, d = xlrd.xldate_as_tuple(serial, 0)[:3]
        iso = f"{y - 543:04d}-{m:02d}-{d:02d}"          # year is stored as พ.ศ. in a Gregorian field
        day = days.setdefault(iso, {"date": iso, "place": "", "text": "", "workers": []})
        if flag == "/":
            day["workers"].append(p["name"])
            day["place"] = s.cell_value(r, 3).strip()
            if len(s.cell_value(r, 7).strip()) > len(day["text"]):
                day["text"] = s.cell_value(r, 7).strip()

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
def table_rows(path):
    root = ET.fromstring(zipfile.ZipFile(path).read("word/document.xml"))
    for tr in root.iter(W + "tr"):
        yield ["".join(x.text or "" for x in tc.iter(W + "t")).strip() for tc in tr.findall(W + "tc")]
expected_counts = {}
for row in table_rows(docx5):
    if row and row[0].isdigit() and len(row) >= 4:
        digits = "".join(ch for ch in row[3] if ch.isdigit())
        if digits:
            expected_counts[int(row[0])] = int(digits)

root = ET.fromstring(zipfile.ZipFile(docx3).read("word/document.xml"))
tr = list(root.iter(W + "tr"))[1]
def paras(tc):
    return [v for v in ("".join(x.text or "" for x in p.iter(W + "t")).strip() for p in tc.iter(W + "p")) if v != ""]
cells = tr.findall(W + "tc")
leave_names = paras(cells[1])     # file 3 lists people in a different order than file 4
leave = {}
for key, tc in zip(["sick", "personal", "vacation", "official"], cells[3:7]):
    vals = [0 if v == "-" else int(v) for v in paras(tc)]
    for nm, v in zip(leave_names, vals):
        leave.setdefault(nm, {})[key] = v
for p in people:
    p["leave"] = leave[p["name"]]

out = {"year": 2026, "month": 11, "rate": 150, "people": people,
       "days": [days[k] for k in sorted(days)], "expected_day_counts": expected_counts}
os.makedirs("fixtures", exist_ok=True)
json.dump(out, open("fixtures/nov-2569.json", "w"), ensure_ascii=False, indent=1)
print("days:", len(days), "people:", len(people))
for p in people:
    n = sum(p["name"] in d["workers"] for d in days.values())
    print(p["name"], "worked", n, "claimed", p["claimed_days"], "leave", p["leave"])
bad = [(i + 1, len(d["workers"]), expected_counts.get(i + 1)) for i, d in enumerate(out["days"])
       if d["workers"] and len(d["workers"]) != expected_counts.get(i + 1)]
print("day-count mismatches vs file 5 (day#, mine, file5):", bad)
