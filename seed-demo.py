#!/usr/bin/env python3
"""Seed DEMO project issues on the Forge demo site. Token read from stdin."""
import base64, json, sys, urllib.request, urllib.error

SITE = "https://one-atlas-d4x8c.atlassian.net"
EMAIL = "jomelinkulife@gmail.com"
token = sys.stdin.readline().strip()
auth = base64.b64encode(f"{EMAIL}:{token}".encode()).decode()

def call(method, path, body=None):
    req = urllib.request.Request(SITE + path, method=method,
        data=json.dumps(body).encode() if body else None,
        headers={"Authorization": f"Basic {auth}", "Content-Type": "application/json", "Accept": "application/json"})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")

def adf(text):
    return {"type": "doc", "version": 1, "content": [
        {"type": "paragraph", "content": [{"type": "text", "text": t}]} for t in text.split("\n")]}

# Who am I / existing projects
st, me = call("GET", "/rest/api/3/myself")
print("myself", st, me.get("displayName"))
st, projects = call("GET", "/rest/api/3/project/search?maxResults=50")
print("projects", st, [p["key"] for p in projects.get("values", [])])

# Create DEMO project if missing
keys = [p["key"] for p in projects.get("values", [])]
if "DEMO" not in keys:
    st, res = call("POST", "/rest/api/3/project", {
        "key": "DEMO", "name": "ReadyCheck Demo",
        "projectTypeKey": "software", "leadAccountId": me.get("accountId"),
        "assigneeType": "PROJECT_LEAD"})
    print("create project", st, res.get("key") or res)

issues = [
    ("Add CSV export to reports page",
     "Users need to download report data for finance.\nAcceptance criteria:\n- Given a report, when user clicks Export, then a CSV downloads\n- CSV contains all visible columns\n- Export of 10k rows completes under 5s",
     {"labels": ["reports", "export"], "priority": {"name": "High"}, "duedate": "2026-12-30"}),
    ("Fix login redirect loop on Safari",
     "Steps to reproduce attached in comments.\n驗收標準：Safari 登入後正確導向首頁，不再循環；Chrome 行為不變。",
     {"labels": ["bug", "auth"], "priority": {"name": "Highest"}, "duedate": "2026-12-22"}),
    ("Improve onboarding", "", {}),
    ("Update pricing page copy", "Marketing wants new copy.", {}),
    ("Migrate database to new cluster",
     "Move primary DB before vendor EOL.\nAcceptance criteria: zero downtime cutover, rollback plan tested.",
     {"priority": {"name": "Highest"}}),
    ("Add dark mode", "Users keep asking.", {"labels": ["ui"]}),
    ("Payment webhook retries",
     "Retry failed webhooks with backoff.\nAcceptance criteria:\n- Retries at 1m/5m/30m\n- Dead-letter after 3 failures with alert",
     {"labels": ["payments"], "priority": {"name": "High"}, "duedate": "2026-12-10"}),
    ("Refactor notification service", "", {"priority": {"name": "Low"}}),
]
created = []
for summary, desc, extra in issues:
    fields = {"project": {"key": "DEMO"}, "summary": summary, "issuetype": {"name": "Task"}}
    if desc:
        fields["description"] = adf(desc)
    fields.update(extra)
    st, res = call("POST", "/rest/api/3/issue", {"fields": fields})
    print("issue", st, res.get("key") or res.get("errorMessages") or res.get("errors"))
    if res.get("key"):
        created.append(res["key"])
print("created", created)
