#!/usr/bin/env python3
"""usage: sqlq.py <sqlite-file>  (SQL on stdin) -> JSON array of row objects. Read-only."""
import sqlite3, sys, json
con = sqlite3.connect("file:%s?mode=ro" % sys.argv[1], uri=True)
con.row_factory = sqlite3.Row
rows = con.execute(sys.stdin.read()).fetchall()
print(json.dumps([dict(r) for r in rows], default=str))
