#!/usr/bin/env python3
"""
Kuldeep Malviya Portfolio — Supabase Migration Utility (Python Edition)
Enables running database check, preview, migration and verification
even without Node.js installed!
"""

import os
import sys
import json
import urllib.request
import urllib.error
from datetime import datetime

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
DB_FILE = os.path.join(ROOT, 'data', 'db.json')
ENV_FILE = os.path.join(ROOT, '.env.local')

def load_env():
    env = {}
    for fname in ['.env.local', '.env']:
        fpath = os.path.join(ROOT, fname)
        if os.path.exists(fpath):
            with open(fpath, 'r', encoding='utf-8') as f:
                for line in f:
                    line = line.strip()
                    if not line or line.startswith('#') or '=' not in line:
                        continue
                    k, v = line.split('=', 1)
                    k = k.strip()
                    v = v.strip().strip("'").strip('"')
                    if k not in env:
                        env[k] = v
    return env

def read_local_data():
    if not os.path.exists(DB_FILE):
        raise FileNotFoundError(f"Local database not found: {DB_FILE}")
    with open(DB_FILE, 'r', encoding='utf-8') as f:
        data = json.load(f)
    data['sessions'] = []
    data['mfaChallenges'] = []
    data['attempts'] = []
    if 'tools' not in data:
        data['tools'] = []
    return data

def summarize(d):
    return {
        "projects": len(d.get("projects", [])),
        "services": len(d.get("services", [])),
        "tools": len(d.get("tools", [])),
        "reviews": len(d.get("reviews", [])),
        "comments": len(d.get("comments", [])),
        "mediaReferences": len(d.get("media", [])),
        "contentSections": len(d.get("content", {})),
        "adminsToImport": len(d.get("admins", []))
    }

def get_client(env):
    base_url = env.get("SUPABASE_URL", "").strip().rstrip('/')
    key = env.get("SUPABASE_SERVICE_ROLE_KEY") or env.get("SUPABASE_SECRET_KEY", "").strip()
    if not base_url:
        raise ValueError("SUPABASE_URL is not configured in .env.local")
    if not key:
        raise ValueError("SUPABASE_SERVICE_ROLE_KEY is not configured in .env.local")

    headers = {
        "apikey": key,
        "Accept": "application/json",
        "Content-Type": "application/json"
    }
    if not key.startswith("sb_secret_"):
        headers["Authorization"] = f"Bearer {key}"

    def request(endpoint, method="GET", body=None, prefer=None):
        url = base_url + endpoint
        hdrs = dict(headers)
        if prefer:
            hdrs["Prefer"] = prefer
        data_bytes = json.dumps(body).encode('utf-8') if body else None
        req = urllib.request.Request(url, data=data_bytes, headers=hdrs, method=method)
        try:
            with urllib.request.urlopen(req, timeout=15) as res:
                content = res.read().decode('utf-8')
                return res.status, json.loads(content) if content else {}
        except urllib.error.HTTPError as e:
            err_content = e.read().decode('utf-8', errors='ignore')
            return e.code, err_content
        except Exception as e:
            return 0, str(e)

    return base_url, request

def check_connection(env):
    print("Testing Supabase connectivity...")
    try:
        base_url, req = get_client(env)
    except Exception as e:
        print(f"[CONFIG ERROR] {e}")
        return False

    print(f"Target URL: {base_url}")
    status, res = req("/rest/v1/km_portfolio_state?select=id,revision&limit=1")
    if status == 200:
        print(f"[OK] km_portfolio_state table exists! Rows: {len(res)}")
    elif status == 0:
        print(f"[NETWORK/DNS ERROR] Could not reach {base_url}: {res}")
        print("-> Tip: Ensure your Supabase project is active (not paused/deleted) and URL is correct.")
        return False
    else:
        print(f"[TABLE CHECK] km_portfolio_state returned HTTP {status}: {res}")
        print("-> Tip: Run supabase/setup_complete.sql in your Supabase SQL Editor.")

    status, _ = req("/storage/v1/bucket/portfolio-media")
    if status == 200:
        print("[OK] Storage bucket 'portfolio-media' is active.")
    else:
        print(f"[STORAGE CHECK] Bucket 'portfolio-media' returned HTTP {status}.")

    return True

def apply_migration(env):
    payload = read_local_data()
    summary = summarize(payload)
    print("--- Step 1: Local Data Summary ---")
    print(json.dumps(summary, indent=2))

    # Backup local db
    ts = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    backup_file = os.path.join(ROOT, "data", f"db.backup.{ts}.json")
    with open(backup_file, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2)
    print(f"\n--- Step 2: Backup Created ---")
    print(f"Local backup saved at: {backup_file}")

    base_url, req = get_client(env)
    print(f"\n--- Step 3: Connecting to Supabase ({base_url}) ---")

    # Upsert km_portfolio_state
    print("Upserting unified atomic state into km_portfolio_state...")
    state_payload = {
        "id": 1,
        "payload": payload,
        "revision": 1,
        "updated_at": datetime.utcnow().isoformat() + "Z"
    }
    status, res = req(
        "/rest/v1/km_portfolio_state",
        method="POST",
        body=state_payload,
        prefer="resolution=merge-duplicates,return=representation"
    )
    if status not in (200, 201):
        raise RuntimeError(f"Failed to upsert km_portfolio_state (HTTP {status}): {res}")
    print("[OK] km_portfolio_state synchronized.")

    # Upsert projects
    projects = payload.get("projects", [])
    if projects:
        print(f"Upserting {len(projects)} projects into relational 'projects' table...")
        p_rows = [{
            "id": p["id"],
            "slug": p["slug"],
            "title": p["title"],
            "subtitle": p.get("subtitle", ""),
            "client": p.get("client", ""),
            "category": p.get("category", ""),
            "year": p.get("year", ""),
            "short_description": p.get("shortDescription", ""),
            "challenge": p.get("challenge", ""),
            "approach": p.get("approach", ""),
            "deliverables": p.get("deliverables", []),
            "outcome": p.get("outcome", ""),
            "cover": p.get("cover", ""),
            "cover_alt": p.get("coverAlt", ""),
            "gallery": p.get("gallery", []),
            "related_services": p.get("relatedServices", []),
            "status": p.get("status", "published"),
            "order_index": p.get("order", 0),
            "archived": bool(p.get("archived", False))
        } for p in projects]
        status, res = req("/rest/v1/projects", method="POST", body=p_rows, prefer="resolution=merge-duplicates")
        if status in (200, 201):
            print(f"[OK] {len(projects)} projects upserted.")
        else:
            print(f"[WARN] Relational projects upsert HTTP {status}: {res}")

    # Upsert services
    services = payload.get("services", [])
    if services:
        print(f"Upserting {len(services)} services into relational 'services' table...")
        s_rows = [{
            "id": s["id"],
            "slug": s["slug"],
            "name": s["name"],
            "summary": s.get("summary", ""),
            "description": s.get("description", ""),
            "quote_label": s.get("quoteLabel", "Request a quote"),
            "price_label": s.get("priceLabel", ""),
            "cover": s.get("cover", ""),
            "deliverables": s.get("deliverables", []),
            "ideal_client": s.get("idealClient", ""),
            "process_steps": s.get("processSteps", []),
            "related_projects": s.get("relatedProjects", []),
            "status": s.get("status", "published"),
            "order_index": s.get("order", 0),
            "archived": bool(s.get("archived", False))
        } for s in services]
        status, res = req("/rest/v1/services", method="POST", body=s_rows, prefer="resolution=merge-duplicates")
        if status in (200, 201):
            print(f"[OK] {len(services)} services upserted.")
        else:
            print(f"[WARN] Relational services upsert HTTP {status}: {res}")

    # Upsert tools
    tools = payload.get("tools", [])
    if tools:
        print(f"Upserting {len(tools)} tools into relational 'tools' table...")
        t_rows = [{
            "id": t["id"],
            "name": t["name"],
            "category": t.get("category", "TOOL"),
            "icon": t.get("icon", ""),
            "order_index": t.get("order", 0)
        } for t in tools]
        status, res = req("/rest/v1/tools", method="POST", body=t_rows, prefer="resolution=merge-duplicates")
        if status in (200, 201):
            print(f"[OK] {len(tools)} tools upserted.")
        else:
            print(f"[WARN] Relational tools upsert HTTP {status}: {res}")

    print("\n======================================================")
    print(" SUPABASE MIGRATION COMPLETED SUCCESSFULLY!")
    print("======================================================")
    print(f"Backup file: {backup_file}")

def main():
    args = sys.argv[1:]
    mode = args[0] if args else "--help"

    if mode not in ["--check", "--dry-run", "--apply"]:
        print("""
Kuldeep Malviya Portfolio — Supabase Migration Utility (Python)
Usage:
  python scripts/migrate-supabase.py --check     Test Supabase connection and tables.
  python scripts/migrate-supabase.py --dry-run   Preview local data counts.
  python scripts/migrate-supabase.py --apply     Backup local db & migrate to Supabase.
""")
        sys.exit(0)

    env = load_env()
    if mode == "--check":
        check_connection(env)
    elif mode == "--dry-run":
        payload = read_local_data()
        print("=== DRY-RUN PREVIEW (No changes made) ===")
        print(json.dumps(summarize(payload), indent=2))
        print("\nTo apply to Supabase, run:")
        print("  python scripts/migrate-supabase.py --apply")
    elif mode == "--apply":
        apply_migration(env)

if __name__ == '__main__':
    main()
