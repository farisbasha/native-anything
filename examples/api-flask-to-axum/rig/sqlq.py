#!/usr/bin/env python3
"""usage: sqlq.py <sqlite-file>  (SQL on stdin) -> JSON array of row objects. Read-only.
BLOB values that are UTF-8 text (the bcrypt hashes in users.password) are written as text, so the `bcrypt-cost`
treatment of the config can read them; other bytes keep Python's repr."""
import sqlite3, sys, json


def cell(v):
    if isinstance(v, bytes):
        try:
            return v.decode("utf-8")
        except UnicodeDecodeError:
            return repr(v)
    return v


con = sqlite3.connect("file:%s?mode=ro" % sys.argv[1], uri=True)
con.row_factory = sqlite3.Row
rows = con.execute(sys.stdin.read()).fetchall()
print(json.dumps([{k: cell(r[k]) for k in r.keys()} for r in rows], default=str))
