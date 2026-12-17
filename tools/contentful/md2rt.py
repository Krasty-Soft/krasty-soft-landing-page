"""Markdown article body -> Contentful rich-text document (JSON on stdout).

Usage: python3 tools/contentful/md2rt.py article.md > content.json

The input is the article body only: the H1 goes to the post's `title` field,
because the post template renders the title as the page H1.

Supported: ## / ### / #### headings, paragraphs, - and 1. lists, > quotes
(callouts), | tables | (first row = header), ``` fences (become a paragraph
set entirely in the code mark with line breaks, which lib/render.ts shows as
<pre>), --- rules, and inline [links](url), `code`, **bold**, *italic*.
Lines of the form ![[asset:ID]] / ![[entry:ID]] embed an asset (image) or an
entry (e.g. a lead magnet) by its Contentful id.
"""
import json
import re
import sys

INLINE = re.compile(
    r"(\[([^\]]+)\]\(([^)]+)\))|(`([^`]+)`)|(\*\*([^*]+)\*\*)|(\*([^*]+)\*)"
)
BLOCK_START = re.compile(r"(#|```|\||> |- |\d+\. |---$|!\[\[)")


def text(value, marks=()):
    return {
        "nodeType": "text",
        "value": value,
        "marks": [{"type": m} for m in marks],
        "data": {},
    }


def inline(s, marks=()):
    out, pos = [], 0
    for m in INLINE.finditer(s):
        if m.start() > pos:
            out.append(text(s[pos : m.start()], marks))
        if m.group(1):
            out.append(
                {
                    "nodeType": "hyperlink",
                    "data": {"uri": m.group(3)},
                    "content": inline(m.group(2), marks),
                }
            )
        elif m.group(4):
            out.append(text(m.group(5), tuple(marks) + ("code",)))
        elif m.group(6):
            out.extend(inline(m.group(7), tuple(marks) + ("bold",)))
        else:
            out.extend(inline(m.group(9), tuple(marks) + ("italic",)))
        pos = m.end()
    if pos < len(s):
        out.append(text(s[pos:], marks))
    # Contentful wants text nodes on both sides of a hyperlink.
    res = []
    for n in out:
        if n["nodeType"] == "hyperlink" and (not res or res[-1]["nodeType"] != "text"):
            res.append(text(""))
        res.append(n)
    if res and res[-1]["nodeType"] != "text":
        res.append(text(""))
    return res or [text("")]


def para(s):
    return {"nodeType": "paragraph", "data": {}, "content": inline(s)}


def embed(kind, id_):
    node = "embedded-asset-block" if kind == "asset" else "embedded-entry-block"
    link = "Asset" if kind == "asset" else "Entry"
    return {
        "nodeType": node,
        "data": {"target": {"sys": {"type": "Link", "linkType": link, "id": id_}}},
        "content": [],
    }


def convert(md):
    lines, i, doc = md.split("\n"), 0, []
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            continue
        if line.startswith("```"):
            j, buf = i + 1, []
            while not lines[j].startswith("```"):
                buf.append(lines[j])
                j += 1
            doc.append(
                {"nodeType": "paragraph", "data": {}, "content": [text("\n".join(buf), ("code",))]}
            )
            i = j + 1
            continue
        m = re.match(r"!\[\[(asset|entry):(\w+)\]\]$", line.strip())
        if m:
            doc.append(embed(m.group(1), m.group(2)))
            i += 1
            continue
        m = re.match(r"(#{2,4}) (.*)", line)
        if m:
            doc.append(
                {"nodeType": f"heading-{len(m.group(1))}", "data": {}, "content": inline(m.group(2))}
            )
            i += 1
            continue
        if line.strip() == "---":
            doc.append({"nodeType": "hr", "data": {}, "content": []})
            i += 1
            continue
        if line.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                if not re.match(r"^\|[\s|:-]+\|$", lines[i].strip()):
                    rows.append([c.strip() for c in lines[i].strip().strip("|").split("|")])
                i += 1
            doc.append(
                {
                    "nodeType": "table",
                    "data": {},
                    "content": [
                        {
                            "nodeType": "table-row",
                            "data": {},
                            "content": [
                                {
                                    "nodeType": "table-header-cell" if r == 0 else "table-cell",
                                    "data": {},
                                    "content": [para(c)],
                                }
                                for c in row
                            ],
                        }
                        for r, row in enumerate(rows)
                    ],
                }
            )
            continue
        if line.startswith("> "):
            buf = []
            while i < len(lines) and lines[i].startswith(">"):
                buf.append(lines[i][1:].strip())
                i += 1
            doc.append({"nodeType": "blockquote", "data": {}, "content": [para(" ".join(buf))]})
            continue
        m = re.match(r"(- |\d+\. )", line)
        if m:
            ordered, items = m.group(1)[0].isdigit(), []
            while (
                i < len(lines)
                and re.match(r"(- |\d+\. )", lines[i])
                and lines[i][0].isdigit() == ordered
            ):
                items.append(
                    {
                        "nodeType": "list-item",
                        "data": {},
                        "content": [para(re.sub(r"^(- |\d+\. )", "", lines[i]))],
                    }
                )
                i += 1
            doc.append(
                {
                    "nodeType": "ordered-list" if ordered else "unordered-list",
                    "data": {},
                    "content": items,
                }
            )
            continue
        buf = []
        while i < len(lines) and lines[i].strip() and not BLOCK_START.match(lines[i]):
            buf.append(lines[i].strip())
            i += 1
        doc.append(para(" ".join(buf)))
    return {"nodeType": "document", "data": {}, "content": doc}


if __name__ == "__main__":
    with open(sys.argv[1]) as f:
        print(json.dumps(convert(f.read())))
