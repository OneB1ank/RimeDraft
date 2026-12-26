"""Compare only the two desktop shells. All page content comes from the same offline smoke."""
import functools
import http.server
import json
import os
from pathlib import Path
import secrets
import statistics
import subprocess
import threading
import time

import psutil

root = Path.cwd()
renderer = root / '.plus-build/out/renderer'
token = '/' + secrets.token_hex(16) + '/'
out = root / 'lab-results'
out.mkdir(exist_ok=True)


class Replay(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_GET(self):
        if not self.path.startswith(token):
            return self.send_error(404)
        self.path = '/' + self.path[len(token):]
        super().do_GET()

    def do_HEAD(self):
        self.send_error(405)

    def end_headers(self):
        self.send_header('Content-Security-Policy',
                         "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
                         "img-src data: blob:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'")
        super().end_headers()


def snapshot(parent):
    tree = {}
    for proc in [parent, *parent.children(recursive=True)]:
        try:
            with proc.oneshot():
                info = proc.memory_info()
                cpu = proc.cpu_times()
                tree[proc.pid] = [proc.name(), info.private / 1048576, info.rss / 1048576, cpu.user + cpu.system]
        except psutil.NoSuchProcess:
            pass
    return tree


def sample(name, parent, start):
    # Ignore launch, lazy loading and teardown. Repeat one sample per 400 ms.
    time.sleep(4 if name == 'background' else 2)
    rows = []
    for _ in range(12):
        rows.append([time.perf_counter()-start, snapshot(parent)])
        time.sleep(.4)
    if name != 'background':
        assert min(len(t) for _, t in rows) >= 3, 'Missing renderer processes'
    # CPU is calculated only over stable process sets.
    elapsed = cpu = 0
    for (t0, a), (t1, b) in zip(rows, rows[1:]):
        if a.keys() == b.keys():
            elapsed += t1 - t0
            cpu += sum(b[k][3] - a[k][3] for k in a)
    assert elapsed >= 2
    return dict(private=statistics.median(sum(p[1] for p in t.values()) for _, t in rows),
                rss=statistics.median(sum(p[2] for p in t.values()) for _, t in rows),
                cpuMsSec=1000 * cpu / elapsed, seconds=elapsed, processes=len(rows[-1][1]), rows=rows)


def run(kind, cmd, iteration):
    name = kind + str(iteration)
    trace = out / (name+'.log')
    profile = Path(os.environ['RUNNER_TEMP']) / ('lab-'+name)
    profile.mkdir()
    env = dict(os.environ, LAB_ORIGIN=origin, LAB_TRACE=str(trace), LAB_DATA=str(profile),
               WEBVIEW2_USER_DATA_FOLDER=str(profile))
    start = time.perf_counter()
    child = subprocess.Popen(cmd, env=env)
    parent = psutil.Process(child.pid)
    record = {}
    seen = 0
    done = False
    while not done:
        if time.perf_counter() - start > 115:
            raise TimeoutError((name, record.keys()))
        lines = trace.read_text('utf-8').splitlines() if trace.exists() else []
        if seen == len(lines):
            if child.poll() is not None and (not trace.exists() or len(trace.read_text('utf-8').splitlines()) == seen):
                raise RuntimeError((name, child.returncode, lines))
            time.sleep(.01)
            continue
        phase = lines[seen]
        seen += 1
        now = time.perf_counter()
        print(name, phase, round(now-start, 3), flush=True)
        if phase.startswith('error'):
            raise RuntimeError(phase)
        if phase == 'overview':
            record['startMs'] = (now-start)*1000
        if phase in ('overview','rank','both','hud','background'):
            r = sample(phase,parent,start)
            record[phase] = r
            (out/(name+'.json')).write_text(json.dumps(record,indent=2),'utf8')
            print({k:round(v,2) for k,v in r.items() if k!='rows'},flush=True)
        elif phase.startswith('rows '):
            record['dom'] = json.loads(phase[5:])
        elif phase == 'hover':
            before = snapshot(parent)
        elif phase == 'endHover':
            after = snapshot(parent)
            if after.keys()==before.keys():
                record['hoverCPU'] = 1000*sum(after[k][3]-before[k][3] for k in before)/4
        elif phase == 'restore':
            restore = now
        elif phase == 'done':
            record['restoreMs'] = (now-restore)*1000
            done = True
    assert child.wait(timeout=10)==0
    print(name,{k:v for k,v in record.items() if not isinstance(v,dict)},flush=True)
    (out/(name+'.json')).write_text(json.dumps(record,indent=2),'utf8')
    return record


with http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Replay, directory=renderer)) as server:
    origin = 'http://127.0.0.1:' + str(server.server_port) + token
    threading.Thread(target=server.serve_forever, daemon=True).start()
    commands = {'webview':[root/'lab/target/release/rimedraft-host-lab.exe'],
                'electron':[root/'.plus-build/node_modules/electron/dist/electron.exe',root/'lab/electron.cjs']}
    baseline = None
    for i, order in enumerate([['webview','electron'],['electron','webview']]):
        for k in order:
            data = run(k,commands[k],i)
            if baseline is None:
                baseline = data['dom']
            assert data['dom'][:4] == baseline[:4], (baseline,data['dom'])
    server.shutdown()
