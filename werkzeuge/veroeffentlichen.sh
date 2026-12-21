#!/usr/bin/env bash
# Testet und baut die App und stellt den Inhalt von dist online (Zweig gh-pages).
# Aufruf im Projektordner: bash werkzeuge/veroeffentlichen.sh
set -euo pipefail
[ -f package.json ] || { echo "Bitte im Projektordner aufrufen."; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Erst alle Änderungen speichern (git commit)."; exit 1; }

npm run check
npm run build

stand=$(git rev-parse --short HEAD)
name=$(git config user.name)
mail=$(git config user.email)
url=$(git remote get-url origin)
helfer=$(git config --local --get-all credential.https://github.com.helper | tail -1)

git push origin main

# Eigenes, frisches Git-Verzeichnis nur für die fertige App.
ziel=$(mktemp -d)
trap 'rm -rf "$ziel"' EXIT
cp -r dist "$ziel/app"
cd "$ziel/app"
touch .nojekyll
git init -q -b gh-pages
git config user.name "$name"
git config user.email "$mail"
git config core.autocrlf false
git config --add credential.https://github.com.helper ''
git config --add credential.https://github.com.helper "$helfer"
git add -A
git commit -q -m "App-Stand $stand"
git push -q --force "$url" gh-pages
cd - > /dev/null
echo "Online gestellt: Stand $stand"
