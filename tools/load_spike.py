#!/usr/bin/env python3
"""A-003 load spike — N concurrent HTTP writers against a live endpoint.

HTTP-only by design: this tool never opens a database connection, so it can
never touch a remote database (test-safety rule). It measures what the free
tier actually does under a writer burst: status mix, latency percentiles,
failures.

Usage:
  python3 tools/load_spike.py --count 200 --concurrency 200
  python3 tools/load_spike.py --count 10 --concurrency 5 --warmup 2   # smoke
"""
import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

DEFAULT_BASE = "https://namets-web.muhammad-iliyasu2348.workers.dev"
# Cloudflare blocks urllib's default UA with error 1010 — send a browser UA.
BROWSER_UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
)
# GET that is guaranteed to render {% csrf_token %} → sets csrftoken cookie.
CSRF_PATH = "/admin/login/"
# Public write endpoint: creates a Subscriber row, sends NO e-mail (verified
# communications/views.py:95-141). Rate limiting is NOT wired here (S-10).
WRITE_PATH = "/communications/subscribe/"


def fetch_csrf(base, timeout):
    """One GET to obtain the csrftoken cookie (+ any session cookie)."""
    req = urllib.request.Request(base + CSRF_PATH, method="GET")
    req.add_header("User-Agent", BROWSER_UA)
    cookies = []
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            for c in resp.headers.get_all("Set-Cookie") or []:
                cookies.append(c.split(";", 1)[0])
    except urllib.error.HTTPError as e:  # 4xx/5xx still carry Set-Cookie
        for c in e.headers.get_all("Set-Cookie") or []:
            cookies.append(c.split(";", 1)[0])
    if not any(c.startswith("csrftoken=") for c in cookies):
        sys.exit("FATAL: no csrftoken cookie returned by %s%s" % (base, CSRF_PATH))
    return "; ".join(cookies)


def one_write(base, cookie_header, idx, timeout, prefix):
    url = base + WRITE_PATH
    body = urllib.parse.urlencode({"email": "%s-%d@load.test" % (prefix, idx)})
    req = urllib.request.Request(url, data=body.encode(), method="POST")
    req.add_header("User-Agent", BROWSER_UA)
    req.add_header("Content-Type", "application/x-www-form-urlencoded")
    req.add_header("Cookie", cookie_header)
    csrf = dict(
        p.split("=", 1) for p in cookie_header.split("; ") if "=" in p
    ).get("csrftoken", "")
    req.add_header("X-CSRFToken", csrf)
    req.add_header("Origin", base)
    req.add_header("Referer", base + "/")
    t0 = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status, detail = resp.status, ""
            resp.read()
    except urllib.error.HTTPError as e:
        status = e.code
        try:
            detail = e.read()[:300].decode("utf-8", "replace")
        except Exception:  # chunked/timeout while reading the error body
            detail = "<error body unreadable>"
    except Exception as e:  # timeout, reset, connection error
        status, detail = 0, repr(e)[:300]
    return status, (time.perf_counter() - t0) * 1000.0, detail


def pct(sorted_vals, p):
    if not sorted_vals:
        return 0.0
    k = min(len(sorted_vals) - 1, int(round(p / 100.0 * (len(sorted_vals) - 1))))
    return sorted_vals[k]


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--base", default=DEFAULT_BASE)
    ap.add_argument("--count", type=int, default=200)
    ap.add_argument("--concurrency", type=int, default=200)
    ap.add_argument("--warmup", type=int, default=3)
    ap.add_argument("--timeout", type=float, default=30.0)
    ap.add_argument("--prefix", default="spike")
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    print("target : %s%s" % (args.base, WRITE_PATH))
    print("plan   : %d requests, %d concurrent, %d warmup" % (
        args.count, args.concurrency, args.warmup))

    cookie = fetch_csrf(args.base, args.timeout)
    print("csrf   : %s" % ", ".join(p.split("=")[0] for p in cookie.split("; ")))

    for i in range(args.warmup):
        st, ms, det = one_write(args.base, cookie, 900000 + i, args.timeout, args.prefix)
        print("warmup : %d  %.0fms %s" % (st, ms, det[:120]))
        if st not in (302, 200):
            sys.exit("FATAL: warmup failed (CSRF/proxy problem?) — aborting burst")

    t_start = time.perf_counter()
    with ThreadPoolExecutor(max_workers=args.concurrency) as pool:
        results = list(pool.map(
            lambda i: one_write(args.base, cookie, i, args.timeout, args.prefix),
            range(args.count),
        ))
    wall = time.perf_counter() - t_start

    statuses = {}
    lats = []
    failures = []
    for st, ms, det in results:
        statuses[st] = statuses.get(st, 0) + 1
        lats.append(ms)
        if st not in (302, 200):
            failures.append({"status": st, "detail": det})
    lats.sort()

    summary = {
        "target": args.base + WRITE_PATH,
        "requests": args.count,
        "concurrency": args.concurrency,
        "wall_seconds": round(wall, 3),
        "requests_per_second": round(args.count / wall, 1) if wall else None,
        "status_counts": {str(k): v for k, v in sorted(statuses.items())},
        "latency_ms": {
            "min": round(lats[0], 1) if lats else None,
            "p50": round(pct(lats, 50), 1),
            "p95": round(pct(lats, 95), 1),
            "p99": round(pct(lats, 99), 1),
            "max": round(lats[-1], 1) if lats else None,
        },
        "failures": failures[:10],
        "failure_count": len(failures),
    }
    print(json.dumps(summary, indent=2))
    if args.out:
        with open(args.out, "w") as f:
            json.dump(summary, f, indent=2)
        print("wrote %s" % args.out)
    # Exit non-zero if any request failed — CI-friendly.
    sys.exit(1 if failures else 0)


if __name__ == "__main__":
    main()
