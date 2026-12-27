#!/usr/bin/env python3
"""一键发布：创建 GitHub 公开仓库 -> 推送代码 -> 启用 GitHub Pages -> 返回在线网址。

用法：
    export GITHUB_TOKEN=<带 repo 权限的 PAT>
    python3 scripts/publish_github.py

仅使用 Python 标准库 + 本地 git；token 只从环境变量读取，不写入任何文件。
"""
import base64
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.environ.get("GITHUB_REPO", "power-electronics-learning-lab")
API = "https://api.github.com"
TOKEN = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")

if not TOKEN:
    sys.exit("缺少 GITHUB_TOKEN：请先 export GITHUB_TOKEN=<PAT（勾选 repo 权限）>")


def api(method, path, payload=None):
    data = json.dumps(payload).encode() if payload is not None else None
    req = urllib.request.Request(
        API + path,
        data=data,
        method=method,
        headers={
            "Authorization": "Bearer " + TOKEN,
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
            "User-Agent": "pe-learning-publisher",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            raw = r.read()
            return r.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            body = json.loads(raw)
        except Exception:
            body = {"message": raw.decode(errors="replace")[:300]}
        return e.code, body
    except Exception as e:
        return 0, {"message": str(e)}


def git(*args, header=None):
    cmd = ["git", "-C", ROOT]
    if header:
        cmd += ["-c", "http.extraHeader=" + header]
    cmd += list(args)
    p = subprocess.run(cmd, capture_output=True, text=True)
    if p.returncode:
        print("  git 失败:", p.stderr.strip()[:400])
    return p.returncode == 0, p.stdout.strip()


def main():
    code, me = api("GET", "/user")
    if code != 200:
        sys.exit("无法获取账号信息 (HTTP %s): %s" % (code, me.get("message")))
    owner = me["login"]
    print("账号:", owner)

    code, res = api("POST", "/user/repos", {
        "name": REPO,
        "description": "电力电子技术交互式学习台：教材10章 + 扩展7门 + 华为数字能源岗位知识",
        "private": False,          # 免费账户的 Pages 要求公开仓库
        "has_issues": True,
        "has_wiki": False,
        "auto_init": False,
    })
    if code == 201:
        print("已创建公开仓库:", res["html_url"])
    elif code == 422:
        print("仓库已存在，复用:", owner + "/" + REPO)
    else:
        sys.exit("建仓失败 (HTTP %s): %s" % (code, res.get("message")))

    full = owner + "/" + REPO
    url = "https://github.com/%s.git" % full
    ok, cur = git("remote", "get-url", "origin")
    if ok and cur != url:
        git("remote", "set-url", "origin", url)
    elif not ok:
        git("remote", "add", "origin", url)

    # token 仅作为一次性 extraHeader 传入，不落盘到 .git/config
    basic = base64.b64encode(("x-access-token:" + TOKEN).encode()).decode()
    header = "Authorization: Basic " + basic
    print("推送 main ...")
    ok, _ = git("push", "-u", "origin", "main", header=header)
    if not ok:
        sys.exit("推送失败，请检查 PAT 的 repo 权限与网络。")

    # 启用 Pages：默认从 main 分支根目录发布（纯静态站点最稳，无需 workflow 权限）
    mode = os.environ.get("PAGES_MODE", "branch")
    payload = {"source": {"branch": "main", "path": "/"}}
    if mode == "workflow":
        payload = {"build_type": "workflow", "source": {"branch": "main", "path": "/"}}
    code, res = api("POST", "/repos/%s/pages" % full, payload)
    if code in (201, 204):
        print("Pages 已启用（来源：%s）" % mode)
    elif code == 409 or (isinstance(res, dict) and "already" in str(res.get("message", "")).lower()):
        print("Pages 已启用过，跳过")
    else:
        print("Pages 启用返回 HTTP %s: %s（可稍后在 Settings→Pages 手动选 Deploy from a branch）"
              % (code, res.get("message")))

    site = "https://%s.github.io/%s/" % (owner.lower(), REPO)
    print("轮询部署状态 ...")
    for _ in range(12):
        c, r = api("GET", "/repos/%s/pages" % full)
        if c == 200 and r.get("status") in ("built", "idle"):
            print("Pages 状态:", r.get("status"))
            break
        time.sleep(10)
    c, runs = api("GET", "/repos/%s/actions/runs?per_page=3" % full)
    if c == 200:
        for run in runs.get("workflow_runs", [])[:3]:
            print("  workflow:", run["name"], run["status"], run.get("conclusion") or "-")

    print("\n仓库:  https://github.com/" + full)
    print("网页:  " + site)
    print("若首次部署仍在进行，等 1-2 分钟刷新网页即可（Actions 页可看进度）。")


if __name__ == "__main__":
    main()
