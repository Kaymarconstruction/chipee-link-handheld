#!/usr/bin/env python3
import sys
import gi
gi.require_version("Gtk", "3.0")
gi.require_version("WebKit2", "4.1")
from gi.repository import Gtk, WebKit2, GLib
url, out, js = sys.argv[1], sys.argv[2], sys.argv[3]
win = Gtk.OffscreenWindow(); view = WebKit2.WebView(); view.set_size_request(1920, 1080)
win.add(view); win.show_all()
def snap():
    def done(v, res):
        try:
            v.get_snapshot_finish(res).write_to_png(out); print("saved", out)
        except Exception as e: print("snap error", e)
        Gtk.main_quit()
    view.get_snapshot(WebKit2.SnapshotRegion.VISIBLE, WebKit2.SnapshotOptions.NONE, None, done)
    return False
def js_done(v, res, data=None):
    try:
        r = v.run_javascript_finish(res)
        val = r.get_js_value()
        print("js result:", val.to_string())
    except Exception as e:
        print("js error:", e)
    GLib.timeout_add(int(sys.argv[4]) if len(sys.argv) > 4 else 3000, snap)
def loaded(v, ev):
    if ev == WebKit2.LoadEvent.FINISHED:
        GLib.timeout_add(2500, lambda: (v.run_javascript(js, None, js_done, None), False)[1])
        v.disconnect_by_func(loaded)
view.connect("load-changed", loaded)
view.load_uri(url)
GLib.timeout_add(90000, lambda: (print("timeout"), Gtk.main_quit()))
Gtk.main()
