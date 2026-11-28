#!/usr/bin/env python3
"""Build a static pilot catalogue from official GeoNames PT.zip and GB.zip.
Data: https://www.geonames.org/export/ — CC BY 4.0, adapted for gameplay.
No runtime API. England is selected using GB admin1 ENG. Modern reference only.
"""
import argparse
import json
from pathlib import Path
from zipfile import ZipFile

EXCLUDED = {"PPLH", "PPLQ", "PPLW", "PPLX", "PPLCH", "PPLS"}

def read_admin(path):
    if not path:
        return {}
    with open(path, encoding="utf-8") as f:
        return {r[0]:r[1] for line in f if len(r:=line.rstrip("\n").split("\t"))>=2}

def records(path, iso, admin):
    with ZipFile(path) as z, z.open(iso + ".txt") as f:
        for raw in f:
            a = raw.decode("utf-8").rstrip("\r\n").split("\t")
            if len(a)!=19 or a[6]!="P" or a[7] in EXCLUDED or a[8]!=iso:
                continue
            if iso=="GB" and a[10]!="ENG":
                continue
            try:
                lat,lon=float(a[4]),float(a[5])
                pop=int(a[14] or 0)
                if not (-90<=lat<=90 and -180<=lon<=180):
                    continue
            except ValueError:
                continue
            region=admin.get(".".join([iso,a[10],a[11]])) or admin.get(".".join([iso,a[10]])) or a[10]
            role="capital" if a[7]=="PPLC" else "town" if pop>=5000 else "village"
            yield ["gn-"+a[0],a[1],region,round(lat,5),round(lon,5),role,a[2]]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--pt",type=Path,required=True)
    p.add_argument("--gb",type=Path,required=True)
    p.add_argument("--admin1",type=Path)
    p.add_argument("--admin2",type=Path)
    p.add_argument("--out",type=Path,default=Path("world-imported.js"))
    args=p.parse_args()
    admin=read_admin(args.admin1)|read_admin(args.admin2)
    result={k:sorted(records(path,iso,admin),key=lambda r:(r[1].casefold(),r[0])) for k,path,iso in [("PT",args.pt,"PT"),("ENG",args.gb,"GB")]}
    if not all(result.values()):
        raise SystemExit("Empty country dataset; check inputs and England admin1 code.")
    payload=json.dumps(result,ensure_ascii=True,separators=(",",":"))
    args.out.write_text("/* GeoNames, CC BY 4.0 — https://www.geonames.org/export/ ; adapted modern reference data. */\n(function(root){root.HOTW_IMPORTED="+payload+";})(typeof window!=='undefined'?window:globalThis);\n",encoding="utf-8")
    print({k:len(v) for k,v in result.items()})

if __name__=="__main__":
    main()
