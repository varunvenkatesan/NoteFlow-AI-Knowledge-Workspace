"""Run Supabase migration v2 using credentials from backend/.env."""
import os

import requests
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

migration_path = os.path.join(os.path.dirname(__file__), "..", "supabase_migration_v2.sql")

if not SUPABASE_URL or not SUPABASE_KEY:
    print("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in backend/.env")
    print("Please run the SQL in supabase_migration_v2.sql manually in the Supabase SQL Editor:")
    print()
    with open(migration_path, "r") as f:
        print(f.read())
else:
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal",
    }

    with open(migration_path, "r") as f:
        sql = f.read()

    response = requests.post(
        f"{SUPABASE_URL}/rest/v1/rpc/exec_sql",
        json={"query": sql},
        headers=headers,
    )

    if response.status_code < 300:
        print("Migration applied successfully.")
    else:
        print(f"Migration via API failed ({response.status_code}). Run manually in SQL Editor.")
