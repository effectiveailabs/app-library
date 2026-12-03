#!/usr/bin/env python3
"""Convert the Claude Design mockup (Main.dc.html) into React source.

Writes:
  ui/src/generated/View.tsx   the template as JSX (props: v = renderVals())
  ui/src/generated/logic.js   the mockup's Component class body (methods only)
  ui/src/generated/global.css the mockup's <style> block

Usage: dc2react.py <Main.dc.html> <app ui/src dir>
"""
import json
import os
import re
import sys
from html.parser import HTMLParser

SRC, OUT = sys.argv[1], sys.argv[2]
html = open(SRC, encoding='utf-8').read()

ATTR = {
    'class': 'className', 'for': 'htmlFor', 'viewbox': 'viewBox', 'tabindex': 'tabIndex',
    'colspan': 'colSpan', 'rowspan': 'rowSpan', 'stroke-width': 'strokeWidth',
    'stroke-linecap': 'strokeLinecap', 'stroke-linejoin': 'strokeLinejoin',
    'stroke-dasharray': 'strokeDasharray', 'pointer-events': 'pointerEvents',
    'fill-rule': 'fillRule', 'clip-rule': 'clipRule', 'onclick': 'onClick',
    'onchange': 'onChange', 'onmouseenter': 'onMouseEnter', 'onmouseleave': 'onMouseLeave',
    'onmousemove': 'onMouseMove', 'autocomplete': 'autoComplete',
}
VOID = {'br', 'input', 'img', 'hr', 'meta', 'link'}
HOLE = re.compile(r'\{\{\s*([^}]*?)\s*\}\}')


class Conv(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out = []
        self.scopes = []  # loop variable names
        self.stack = []
        self.depth = 0
        self.skip = 0  # inside <helmet>

    def ref(self, expr):
        head = re.split(r'[.\[]', expr, 1)[0]
        if head in self.scopes or head in ('true', 'false', 'null') or re.match(r'^[\d\'"]', head):
            return expr
        return 'v.' + expr

    def emit(self, s):
        self.out.append('  ' * (self.depth + 2) + s)

    def attrs(self, tag, attrs):
        parts = []
        for k, val in attrs:
            if k.startswith('hint-'):
                continue
            name = ATTR.get(k, k)
            if val is None:
                parts.append(name)
                continue
            holes = HOLE.findall(val)
            full = HOLE.fullmatch(val.strip())
            if name == 'style':
                if full:
                    parts.append('style={css(%s)}' % self.ref(full.group(1)))
                elif holes:
                    pieces = []
                    for i, chunk in enumerate(HOLE.split(val)):
                        if i % 2:
                            pieces.append('(%s || "")' % self.ref(chunk))
                        elif chunk:
                            pieces.append(json.dumps(chunk))
                    parts.append('style={css(%s)}' % ' + '.join(pieces))
                else:
                    parts.append('style={css(%s)}' % json.dumps(val))
            elif full:
                parts.append('%s={%s}' % (name, self.ref(full.group(1))))
            elif holes:
                pieces = []
                for i, chunk in enumerate(HOLE.split(val)):
                    if i % 2:
                        pieces.append('String(%s ?? "")' % self.ref(chunk))
                    elif chunk:
                        pieces.append(json.dumps(chunk))
                parts.append('%s={%s}' % (name, ' + '.join(pieces)))
            else:
                parts.append('%s=%s' % (name, json.dumps(val)))
        return (' ' + ' '.join(parts)) if parts else ''

    def handle_starttag(self, tag, attrs):
        if tag == 'helmet':
            self.skip += 1
            return
        if self.skip or tag == 'x-dc':
            return
        a = dict(attrs)
        if tag == 'sc-for':
            lst = HOLE.fullmatch(a['list'].strip()).group(1)
            var = a.get('as', 'item')
            self.emit('{(%s || []).map((%s: any, %s_i: number) => (<Fragment key={%s_i}>' % (self.ref(lst), var, var, var))
            self.scopes.append(var)
            self.stack.append('sc-for')
            self.depth += 1
            return
        if tag == 'sc-if':
            val = HOLE.fullmatch(a['value'].strip()).group(1)
            self.emit('{truthy(%s) ? (<>' % self.ref(val))
            self.stack.append('sc-if')
            self.depth += 1
            return
        if tag in VOID:
            self.emit('<%s%s />' % (tag, self.attrs(tag, attrs)))
            return
        self.emit('<%s%s>' % (tag, self.attrs(tag, attrs)))
        self.stack.append(tag)
        self.depth += 1

    def handle_startendtag(self, tag, attrs):
        if self.skip:
            return
        self.emit('<%s%s />' % (tag, self.attrs(tag, attrs)))

    def handle_endtag(self, tag):
        if tag == 'helmet':
            self.skip -= 1
            return
        if self.skip or tag == 'x-dc' or tag in VOID:
            return
        top = self.stack.pop()
        assert top == tag, (top, tag, self.getpos())
        self.depth -= 1
        if tag == 'sc-for':
            self.scopes.pop()
            self.emit('</Fragment>))}')
        elif tag == 'sc-if':
            self.emit('</>) : null}')
        else:
            self.emit('</%s>' % tag)

    def handle_data(self, data):
        if self.skip or not self.stack:
            return
        if not data.strip():
            if '\n' not in data and data:
                self.emit('{" "}')
            return
        # keep single leading/trailing spaces that HTML would render
        text = re.sub(r'\s+', ' ', data)
        pieces = []
        for i, chunk in enumerate(HOLE.split(text)):
            if i % 2:
                pieces.append('{%s}' % self.ref(chunk))
            elif chunk:
                pieces.append('{%s}' % json.dumps(chunk))
        self.emit(''.join(pieces))


start = html.index('<x-dc>')
end = html.index('<script type="text/x-dc"')
tpl = html[start:end]
conv = Conv()
conv.feed(tpl)
conv.close()
assert not conv.stack, conv.stack

view = '''// @ts-nocheck
// Generated by tools/dc2react.py from design/Main.dc.html. Do not edit by hand.
import { Fragment } from 'react';
import { css, truthy } from '../lib/css';

export function View({ v }: { v: any }) {
  return (
    <>
%s
    </>
  );
}
''' % '\n'.join(conv.out)

style = re.search(r'<helmet>.*?<style>(.*?)</style>', html, re.S).group(1)
script = html[html.index('class Component extends DCLogic {'):html.rindex('</script>')]
body = script[script.index('{') + 1:script.rindex('}')]
body = re.sub(r'(\n  filingsRaw\(\) \{\n).*?(\n  \})', lambda m: m.group(1) + '    return this.props.data;' + m.group(2), body, count=1, flags=re.S)

os.makedirs(os.path.join(OUT, 'generated'), exist_ok=True)
open(os.path.join(OUT, 'generated', 'View.tsx'), 'w').write(view)
open(os.path.join(OUT, 'generated', 'global.css'), 'w').write(style.strip() + '\n')
logic = ('// @ts-nocheck\n// Generated by tools/dc2react.py from design/Main.dc.html. Do not edit by hand.\n'
         '// The mockup Component class body; RateWatch.tsx extends it.\n'
         'export const mockupMethods = (Base) => class extends Base {\n' + body + '\n};\n')
open(os.path.join(OUT, 'generated', 'logic.ts'), 'w').write(logic)
print('View lines', len(conv.out), 'logic chars', len(body))
