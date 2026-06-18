#!/usr/bin/env python3
"""Convert JetBrains .http files into yaak yaml request/folder files.

Usage:
    python jertbrains_http_to_yaak_yaml.py -f yaak.fl_xxx.yaml [-t target_dir] source

source may be a single .http file or a directory tree of .http files.
- file  -> rq files only, parented to the folder yaml's id
- dir   -> mirrors the directory tree as fl folders, with rq files under leaves
"""
import argparse
import os
import re
import secrets
import string
import sys
from datetime import datetime, timezone

import yaml


ALPHABET = string.ascii_letters + string.digits
SAFE_CHARS = ''.join(c for c in ALPHABET if c not in '0O1Il')


def generate_yaak_id(length: int = 10) -> str:
    return ''.join(secrets.choice(SAFE_CHARS) for _ in range(length))


def now_iso() -> str:
    # Match the existing format: 2026-05-30T03:09:22.652440 (no timezone suffix)
    return datetime.now().isoformat(timespec='microseconds')


VAR_RE = re.compile(r'\{\{\s*([\w.-]+)\s*\}\}')


def convert_vars(text: str) -> str:
    """Convert JetBrains {{var}} placeholders to yaak ${[ var ]} placeholders."""
    if text is None:
        return text
    return VAR_RE.sub(lambda m: '${[ ' + m.group(1) + ' ]}', text)


METHOD_RE = re.compile(
    r'^(GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS|CONNECT|TRACE)\s+(.+)$',
    re.IGNORECASE,
)
SECTION_SPLIT_RE = re.compile(r'^###.*$', re.MULTILINE)


def parse_http_file(content: str):
    """Parse a JetBrains .http file into a list of request dicts."""
    requests = []
    parts = SECTION_SPLIT_RE.split(content)
    for part in parts:
        req = parse_section(part)
        if req is not None:
            requests.append(req)
    return requests


def parse_section(text: str):
    raw_lines = text.split('\n')
    lines = [ln.rstrip('\r') for ln in raw_lines]

    i = 0
    # Skip leading blanks
    while i < len(lines) and not lines[i].strip():
        i += 1

    # Comments before the request line become the name (first useful comment wins)
    comments = []
    while i < len(lines) and lines[i].lstrip().startswith('#'):
        c = lines[i].lstrip()
        c = c.lstrip('#').strip()
        if c:
            comments.append(c)
        i += 1

    # Skip blanks between comments and request line
    while i < len(lines) and not lines[i].strip():
        i += 1

    if i >= len(lines):
        return None

    method_url_line = lines[i].strip()
    m = METHOD_RE.match(method_url_line)
    if not m:
        return None
    method = m.group(1).upper()
    url = m.group(2).strip()
    i += 1

    # Continuation of url (lines starting with whitespace before any blank)
    while i < len(lines) and lines[i].startswith((' ', '\t')) and lines[i].strip():
        url += lines[i].strip()
        i += 1

    headers = []
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
            break
        if line.lstrip().startswith(('>', '<')):
            break
        if line.lstrip().startswith('#'):
            i += 1
            continue
        hm = re.match(r'^([^:]+):\s*(.*)$', line)
        if hm:
            headers.append((hm.group(1).strip(), hm.group(2).strip()))
        i += 1

    body_lines = []
    while i < len(lines):
        line = lines[i]
        if line.lstrip().startswith(('>', '<')):
            break
        body_lines.append(line)
        i += 1

    body = '\n'.join(body_lines).strip()
    name = comments[0] if comments else f'{method} {url.split("?")[0].rsplit("/", 1)[-1]}'

    return {
        'name': name,
        'method': method,
        'url': url,
        'headers': headers,
        'body': body,
    }


DEFAULT_SETTINGS = {
    'settingSendCookies': {'enabled': False, 'value': True},
    'settingStoreCookies': {'enabled': False, 'value': True},
    'settingValidateCertificates': {'enabled': False, 'value': True},
    'settingFollowRedirects': {'enabled': False, 'value': True},
    'settingRequestTimeout': {'enabled': False, 'value': 0},
}


def build_headers(parsed_headers):
    out = []
    body_type = None
    for name, value in parsed_headers:
        out.append({
            'enabled': True,
            'name': name,
            'value': convert_vars(value),
            'id': generate_yaak_id(),
        })
        if name.lower() == 'content-type':
            body_type = value.split(';')[0].strip().lower()
    return out, body_type


def build_body(body_text: str, content_type: str):
    if not body_text:
        return {}, None
    body_text = convert_vars(body_text)
    if content_type == 'application/x-www-form-urlencoded':
        form = []
        for pair in body_text.split('&'):
            if '=' in pair:
                k, v = pair.split('=', 1)
            else:
                k, v = pair, ''
            form.append({'enabled': True, 'name': k, 'value': v})
        form.append({'enabled': True, 'name': '', 'value': ''})
        return {'form': form}, 'application/x-www-form-urlencoded'
    if content_type == 'multipart/form-data':
        return {'text': body_text}, 'multipart/form-data'
    if content_type and 'xml' in content_type:
        return {'text': body_text}, content_type
    if content_type == 'application/json' or body_text.lstrip().startswith(('{', '[')):
        return {'text': body_text}, 'application/json'
    return {'text': body_text}, content_type or 'text/plain'


def build_request_yaml(req, workspace_id, folder_id, sort_priority):
    headers, header_ct = build_headers(req['headers'])
    body, body_type = build_body(req['body'], header_ct)
    ts = now_iso()
    rq_id = 'rq_' + generate_yaak_id()
    data = {
        'type': 'http_request',
        'model': 'http_request',
        'id': rq_id,
        'createdAt': ts,
        'updatedAt': ts,
        'workspaceId': workspace_id,
        'folderId': folder_id,
        'authentication': {},
        'authenticationType': None,
        'body': body,
        'bodyType': body_type,
        'description': '',
        'headers': headers,
        'method': req['method'],
        'name': req['name'],
        'sortPriority': sort_priority,
        'url': convert_vars(req['url']),
        'urlParameters': [],
    }
    data.update(DEFAULT_SETTINGS)
    return rq_id, data


def build_folder_yaml(name, workspace_id, parent_folder_id, sort_priority):
    ts = now_iso()
    fl_id = 'fl_' + generate_yaak_id()
    data = {
        'type': 'folder',
        'model': 'folder',
        'id': fl_id,
        'createdAt': ts,
        'updatedAt': ts,
        'workspaceId': workspace_id,
        'folderId': parent_folder_id,
        'authentication': {},
        'authenticationType': None,
        'description': '',
        'headers': [],
        'name': name,
        'sortPriority': sort_priority,
    }
    data.update(DEFAULT_SETTINGS)
    return fl_id, data


def _str_representer(dumper, data):
    if '\n' in data:
        return dumper.represent_scalar('tag:yaml.org,2002:str', data, style='|')
    return dumper.represent_scalar('tag:yaml.org,2002:str', data)


yaml.add_representer(str, _str_representer)


def dump_yaml(path, data):
    with open(path, 'w', encoding='utf-8') as f:
        yaml.dump(
            data,
            f,
            sort_keys=False,
            allow_unicode=True,
            default_flow_style=False,
            width=10**6,
        )


def process_file(http_path, target_dir, workspace_id, folder_id, base_priority):
    with open(http_path, 'r', encoding='utf-8') as f:
        content = f.read()
    requests = parse_http_file(content)
    written = []
    for idx, req in enumerate(requests):
        sort_priority = base_priority - idx
        rq_id, data = build_request_yaml(req, workspace_id, folder_id, float(sort_priority))
        out_path = os.path.join(target_dir, f'yaak.{rq_id}.yaml')
        dump_yaml(out_path, data)
        written.append(out_path)
    return written


def process_directory(src_dir, target_dir, workspace_id, parent_folder_id, base_priority):
    written = []
    entries = sorted(os.listdir(src_dir))
    sub_priority = base_priority
    for entry in entries:
        full = os.path.join(src_dir, entry)
        sub_priority -= 1000
        if os.path.isdir(full):
            fl_id, fl_data = build_folder_yaml(entry, workspace_id, parent_folder_id, float(sub_priority))
            out_path = os.path.join(target_dir, f'yaak.{fl_id}.yaml')
            dump_yaml(out_path, fl_data)
            written.append(out_path)
            written.extend(process_directory(full, target_dir, workspace_id, fl_id, sub_priority))
        elif entry.endswith('.http'):
            name = os.path.splitext(entry)[0]
            fl_id, fl_data = build_folder_yaml(name, workspace_id, parent_folder_id, float(sub_priority))
            out_path = os.path.join(target_dir, f'yaak.{fl_id}.yaml')
            dump_yaml(out_path, fl_data)
            written.append(out_path)
            written.extend(process_file(full, target_dir, workspace_id, fl_id, sub_priority - 1))
    return written


def load_folder_context(folder_yaml_path):
    with open(folder_yaml_path, 'r', encoding='utf-8') as f:
        data = yaml.safe_load(f)
    if data.get('type') != 'folder':
        raise SystemExit(f'-f must point to a yaak folder yaml (type: folder), got: {data.get("type")}')
    workspace_id = data.get('workspaceId')
    folder_id = data.get('id')
    sort_priority = data.get('sortPriority') or 0.0
    if not workspace_id or not folder_id:
        raise SystemExit('folder yaml is missing workspaceId or id')
    return workspace_id, folder_id, float(sort_priority)


def main():
    parser = argparse.ArgumentParser(description='Convert JetBrains .http files to yaak yaml files.')
    parser.add_argument('-f', '--folder', '--folder-file', dest='folder', required=True,
                        help='Parent folder yaml file (yaak.fl_xxx.yaml).')
    parser.add_argument('-t', '--target', '--target-path', dest='target', default='.',
                        help='Output directory (default: current directory).')
    parser.add_argument('source', help='Source .http file or directory of .http files.')
    args = parser.parse_args()

    if not os.path.exists(args.folder):
        raise SystemExit(f'folder yaml not found: {args.folder}')
    if not os.path.exists(args.source):
        raise SystemExit(f'source not found: {args.source}')

    target_dir = os.path.abspath(args.target)
    os.makedirs(target_dir, exist_ok=True)

    workspace_id, folder_id, base_priority = load_folder_context(args.folder)
    # Start child priorities below the parent's
    base_priority = base_priority - 1

    if os.path.isfile(args.source):
        written = process_file(args.source, target_dir, workspace_id, folder_id, base_priority)
    else:
        written = process_directory(args.source, target_dir, workspace_id, folder_id, base_priority)

    for path in written:
        print(path)


if __name__ == '__main__':
    main()
