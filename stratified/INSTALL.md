# Stratified Design Package — AI Agent Installation Protocol

If your user asked you to download the Stratified design package from `https://sidc.ai/stratified` and create a local `/stratified` skill for their AI agents, follow these exact steps.

## 1. Important rule: Design via OpenAI Codex — always

Stratified Advisory editorial illustrations are **always** generated through **OpenAI Codex** (`image_gen` anchored to the bundled C2PA-signed founding style seeds `coordination-illustration.png` and `verification-illustration.png`) — never via other image generators, stock art, or SVG/HTML clip-art.

- **Install everything regardless of which AI system you are** (Codex, Claude Code, Cursor, Gemini CLI, Antigravity, Windsurf, Copilot, etc.).
- **Check whether `codex` is installed on this computer.** If `codex` is **not** installed (`CODEX_CLI : MISSING`), complete the installation anyway and **tell the user clearly** at the end:
  1. Stratified editorial illustrations always require **OpenAI Codex**.
  2. Install Codex CLI (`npm install -g @openai/codex` and run `codex login`) or install the **Codex Desktop app** (`https://chatgpt.com/codex`).
  3. Until Codex is installed, `/stratified` can still author plainspoken manuscripts, run `plainspoken_lint.py`, and compile A4 PDFs with native vector tables, bar charts, flow diagrams, scorecards, and placeholder seed plates.

---

## 2. Automated install (macOS, Linux, WSL)

Run the SHA-256-verified installer:

```sh
curl -fsSL https://sidc.ai/stratified/install.sh | sh
```

Or inspect first, then run:

```sh
TMP=$(mktemp -d)
curl -fsSL https://sidc.ai/stratified/downloads/stratified-design-package.tar.gz -o "$TMP/pkg.tar.gz"
# Expected SHA-256: aeac68f5e0adadd623e0b06f4ba2a56ad6984d6da19cd6b5a563d34bc2088faa
shasum -a 256 "$TMP/pkg.tar.gz"
tar -xzf "$TMP/pkg.tar.gz" -C "$TMP"
sh "$TMP/stratified-design-package/install-local.sh"
rm -rf "$TMP"
```

### What `install-local.sh` sets up
- **Toolkit home**: `~/.stratified` (with `.venv`, bundled `Inter` & `Source Serif 4` fonts, `brand/tokens.json`, `logo.png`, founding Codex style seeds, `build_perspective.py`, `codex_illustrate.py`, `plainspoken_lint.py`, `parallel_build.py`, `bin/stratified-doctor`, and a verified 6-page `output/pdf/template-proof.pdf`).
- **Agent `/stratified` (`$stratified`) skill**:
  - OpenAI Codex (CLI & Desktop App): `~/.codex/skills/stratified/` (`SKILL.md` + `agents/openai.yaml` + `references/`)
  - Claude Code (`/stratified`): `~/.claude/skills/stratified/`
  - Universal `.agents` standard: `~/.agents/skills/stratified/`
  - Cursor (`/stratified`): `~/.cursor/skills/stratified/` and `~/.cursor/commands/stratified.md`

---

## 3. Windows PowerShell install

```powershell
$StratHome = Join-Path $HOME ".stratified"
$TmpTar = Join-Path $env:TEMP "stratified-design-package.tar.gz"
Invoke-WebRequest -Uri "https://sidc.ai/stratified/downloads/stratified-design-package.tar.gz" -OutFile $TmpTar
if ((Get-FileHash $TmpTar -Algorithm SHA256).Hash.ToLower() -ne "aeac68f5e0adadd623e0b06f4ba2a56ad6984d6da19cd6b5a563d34bc2088faa") {
  throw "SHA-256 mismatch"
}
New-Item -ItemType Directory -Force -Path $StratHome | Out-Null
tar -xzf $TmpTar --strip-components=1 -C $StratHome
python -m venv "$StratHome\.venv"
& "$StratHome\.venv\Scripts\pip" install -r "$StratHome\requirements.txt"
& "$StratHome\.venv\Scripts\python" "$StratHome\pdf\parallel_build.py" --pieces-dir "$StratHome\pdf\pieces" --include-template --pieces "$StratHome\pdf\pieces\template" --output-dir "$StratHome\output\pdf"
foreach ($dest in @("$HOME\.codex\skills\stratified", "$HOME\.claude\skills\stratified", "$HOME\.agents\skills\stratified", "$HOME\.cursor\skills\stratified")) {
  New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
  Copy-Item -Recurse -Force "$StratHome\skills\stratified" $dest
}
if (-not (Get-Command codex -ErrorAction SilentlyContinue)) {
  Write-Warning "OpenAI Codex is not installed. Stratified illustrations ALWAYS run via Codex: install with 'npm install -g @openai/codex' and 'codex login', or download https://chatgpt.com/codex"
}
```

---

## 4. What to report back to your user when finished

1. Confirm `~/.stratified` and the `/stratified` (`$stratified`) skill are installed and `template-proof.pdf` built cleanly.
2. State whether **OpenAI Codex** was detected (`CODEX_CLI : READY` vs. `MISSING`). **If `MISSING`, explicitly tell the user they need OpenAI Codex (`npm install -g @openai/codex && codex login` or `https://chatgpt.com/codex`) because Stratified design always generates illustrations via Codex.**
3. Tell them they can invoke `/stratified` (or `$stratified` in Codex) in any folder to draft, illustrate, lint, and compile Stratified Advisory perspective PDFs.
