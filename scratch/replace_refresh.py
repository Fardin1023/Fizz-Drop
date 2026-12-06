import os
import re
import sys

ROOT = r"d:\Projects\Fizz-Drop\fizzdrop-client\src\pages"
DRY_RUN = "--apply" not in sys.argv

BUTTON_RE = re.compile(r"<button\b(?:(?!</button>).)*?<RefreshCw\b(?:(?!</button>).)*?</button>", re.DOTALL)
SPIN_VAR_RE = re.compile(r"\$\{([a-zA-Z0-9_?.]+)\s*\?\s*['\"][^'\"]*animate-spin")
ICON_SIZE_RE = re.compile(r"\b(w-\d+(?:\.\d+)?\s+h-\d+(?:\.\d+)?|h-\d+(?:\.\d+)?\s+w-\d+(?:\.\d+)?)\b")

NON_REFRESH_KEYWORDS = [
    "auto", "regenerate", "sync", "type=\"submit\"", "type='submit'",
    "export", "save", "pay", "purge", "reset", "submit", "re-verify",
    "deactivate", "approve", "reject", "create", "add "
]

def detect_loading_var(content: str, btn_text: str) -> str:
    m = SPIN_VAR_RE.search(btn_text)
    if m:
        return m.group(1)
    # fallback: look for common loading state declarations in the file
    for candidate in ["isRefreshing", "loading", "isLoading", "fetching"]:
        if re.search(rf"\bconst\s*\[\s*{candidate}\s*,", content):
            return candidate
    return "false"

def get_import_path(file_path: str) -> str:
    rel = os.path.relpath(r"d:\Projects\Fizz-Drop\fizzdrop-client\src\components\common\LoadingIndicator", os.path.dirname(file_path))
    return rel.replace("\\", "/")

total_files = 0
total_replacements = 0

for dirpath, _, filenames in os.walk(ROOT):
    for fn in sorted(filenames):
        if not fn.endswith(".tsx"):
            continue
        fp = os.path.join(dirpath, fn)
        with open(fp, "r", encoding="utf-8") as f:
            content = f.read()

        if "<RefreshCw" not in content:
            continue

        matches = list(BUTTON_RE.finditer(content))
        if not matches:
            continue

        file_repls = []
        new_content = content
        offset = 0

        for m in matches:
            btn = m.group(0)
            lower_btn = btn.lower()
            # Must look like a refresh button
            is_refresh = ("refresh" in lower_btn) or (SPIN_VAR_RE.search(btn) is not None and not any(k in lower_btn for k in NON_REFRESH_KEYWORDS))
            if not is_refresh:
                print(f"[SKIP] {fn}: {btn.splitlines()[0][:80]}...")
                continue

            loading_var = detect_loading_var(content, btn)
            size_m = ICON_SIZE_RE.search(btn)
            icon_size = size_m.group(1) if size_m else "w-4 h-4"
            replacement = f'<LoadingIndicator loading={{Boolean({loading_var})}} iconClassName="{icon_size}" />'

            start = m.start() + offset
            end = m.end() + offset
            new_content = new_content[:start] + replacement + new_content[end:]
            offset += len(replacement) - len(btn)
            file_repls.append((loading_var, icon_size, btn.strip()[:90].replace("\n", " ")))

        if not file_repls:
            continue

        total_files += 1
        total_replacements += len(file_repls)
        print(f"[PATCH] {os.path.relpath(fp, ROOT)} ({len(file_repls)}):")
        for lv, sz, preview in file_repls:
            print(f"   -> loading={lv} size={sz} | {preview}")

        if not DRY_RUN:
            if "LoadingIndicator" not in new_content:
                imp_path = get_import_path(fp)
                imp_stmt = f"import {{ LoadingIndicator }} from '{imp_path}';\n"
                # insert after last import line
                imp_matches = list(re.finditer(r"^import\s+.*?;?\s*$", new_content, re.MULTILINE))
                if imp_matches:
                    ins_pos = imp_matches[-1].end()
                    new_content = new_content[:ins_pos] + "\n" + imp_stmt.rstrip("\n") + new_content[ins_pos:]
                else:
                    new_content = imp_stmt + new_content
            with open(fp, "w", encoding="utf-8") as f:
                f.write(new_content)

print(f"\nSummary: {total_replacements} refresh buttons in {total_files} files ({'DRY RUN' if DRY_RUN else 'APPLIED'}).")
