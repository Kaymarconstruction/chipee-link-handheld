#!/usr/bin/env python3
# PB-51: offscreen render of the Core UI with a sequence of JS steps (separate WebKit view; live window untouched)
import sys
import gi
gi.require_version("Gtk", "3.0")
gi.require_version("WebKit2", "4.1")
from gi.repository import Gtk, WebKit2, GLib

url, out, steps_file = sys.argv[1], sys.argv[2], sys.argv[3]
steps = [l.rstrip("\n").split("|", 1) for l in open(steps_file) if l.strip()]
steps = [(int(a), b) for a, b in steps]
win = Gtk.OffscreenWindow()
view = WebKit2.WebView()
view.set_size_request(1920, 1080)
win.add(view)
win.show_all()
state = {"i": 0}

def snap_then_next(name):
    def done(v, res):
        try:
            s = v.get_snapshot_finish(res)
            path = out + "_" + name + ".png"
            s.write_to_png(path)
            print("saved", path)
        except Exception as e:
            print("snap error", e)
        run_next()
    view.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, done)

def run_next():
    i = state["i"]
    if i >= len(steps):
        Gtk.main_quit(); return False
    state["i"] = i + 1
    wait, rest = steps[i]
    name, js = rest.split("|", 1)
    def after(*a):
        GLib.timeout_add(wait, lambda: (snap_then_next(name), False)[1])
    if js.strip():
        view.run_javascript(js, None, after, None)
    else:
        after()
    return False

def loaded(v, ev):
    if ev == WebKit2.LoadEvent.FINISHED:
        GLib.timeout_add(2500, run_next)
        view.disconnect_by_func(loaded)

view.connect("load-changed", loaded)
view.load_uri(url)
GLib.timeout_add(120000, lambda: (print("timeout"), Gtk.main_quit()))
Gtk.main()
