#!/usr/bin/env python3
"""Bounded copy preflight, not a browser/layout test.
Run before publishing review HTML: python3 <this-file> path/to/page.html [...]
Use '-' to check stdin (for the preserved unwrapped source counterexample).
Visible 40/64-hex pins must inherit an explicit wrap style or have breakpoints.
"""
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

HEX = re.compile(r'(?<![0-9a-fA-F])(?:[0-9a-fA-F]{64}|[0-9a-fA-F]{40})(?![0-9a-fA-F])')
VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr'}

class Check(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.bad = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        style = re.sub(r'\s+', '', attrs.get('style', '').lower())
        wrap = 'overflow-wrap:anywhere' in style or 'word-break:break-all' in style
        hidden = tag in {'head', 'script', 'style', 'template'} or 'hidden' in attrs or 'display:none' in style
        if tag not in VOID:
            self.stack.append((tag, wrap, hidden))

    def handle_startendtag(self, tag, attrs):
        if tag not in VOID:
            self.handle_starttag(tag, attrs)
            self.handle_endtag(tag)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break

    def handle_data(self, data):
        if any(wrap or hidden for _, wrap, hidden in self.stack):
            return
        # Spaces, soft hyphens, zero-width spaces and wbr-separated text already
        # divide tokens; an intact long pin in an unprotected text node does not.
        self.bad.extend(HEX.findall(data))

def main():
    if len(sys.argv) < 2:
        raise SystemExit('usage: check-visible-pins.py HTML_PATH [...] (or - for stdin)')
    failed = False
    for name in sys.argv[1:]:
        text = sys.stdin.read() if name == '-' else Path(name).read_text(encoding='utf-8')
        check = Check()
        check.feed(text)
        if check.bad:
            failed = True
            print(f'FAIL {name}: unwrapped visible pin/hash: {", ".join(check.bad)}')
        else:
            print(f'PASS {name}: no unwrapped visible 40/64-hex pin/hash (source-only)')
    return int(failed)

if __name__ == '__main__':
    sys.exit(main())
