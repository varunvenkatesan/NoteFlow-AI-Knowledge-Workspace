"""Check Supabase connectivity before running the migration manually."""
import os
import sys

import requests
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_ANON_KEY = os.getenv("SUPABASE_ANON_KEY")

if not SUPABASE_URL or not SUPABASE_ANON_KEY:
    print("SUPABASE_URL and SUPABASE_ANON_KEY must be set in backend/.env")
    sys.exit(1)

migration_path = os.path.join(os.path.dirname(__file__), "..", "supabase_migration.sql")
with open(migration_path, "r") as f:
    sql = f.read()

headers = {
    "apikey": SUPABASE_ANON_KEY,
    "Authorization": f"Bearer {SUPABASE_ANON_KEY}",
    "Content-Type": "application/json",
}

response = requests.get(f"{SUPABASE_URL}/rest/v1/", headers=headers)
print(f"API Status: {response.status_code}")
print(f"Response: {response.text[:500]}")

print("\n--- Attempting to check existing tables ---")
for table in ("profiles", "sections", "documents", "chat_messages"):
    response = requests.get(
        f"{SUPABASE_URL}/rest/v1/{table}?select=id&limit=1",
        headers=headers,
    )
    print(f"{table}: {response.status_code} - {response.text[:200]}")

print("\nIf tables return 404, run the migration SQL manually.")
print("Copy the contents of supabase_migration.sql into your Supabase SQL Editor.")
